'use strict';
// Same-origin mobile start_url, real workers and actual published bytes. No live
// deployment, rewrite of checkout files, intercepted responses or mocked SW API.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path');
const fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../..'),base='d50fc928dfdf97049f20751c6426778224236da5';
const prefix='/quantum-portal/party-game/',sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const cached=new Map(),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
let generation='old',unavailable='',otherRelease='';
function bytes(gen,rel){
 if(gen==='new')return fs.readFileSync(path.join(root,'party-game',rel));
 if(!cached.has(rel))cached.set(rel,cp.execFileSync('git',['show',base+':party-game/'+rel],{cwd:root,maxBuffer:40e6}));
 return cached.get(rel);
}
async function run(){
 const server=http.createServer((req,res)=>{
  const uri=new URL(req.url,'http://localhost'),rel=uri.pathname.slice(prefix.length)||'index.html';
  if(!uri.pathname.startsWith(prefix)||!/^([\w-]+\/)*[\w.-]+$/.test(rel)||rel.includes('..'))return res.writeHead(404).end();
  if(rel===unavailable)return res.writeHead(503).end('maintenance');
  if(rel===otherRelease)return res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-cache'}).end('/* Different release, valid HTTP 200 */ window.otherQuipEditionLoaded=true;');
  try{const b=bytes(generation,rel);res.writeHead(200,{'Content-Type':types[path.extname(rel)]||'application/octet-stream','Cache-Control':'no-cache'}).end(b);}
  catch{res.writeHead(404).end();}
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox'],headless:true});
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'allow'}),p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));
  const entry='http://127.0.0.1:'+server.address().port+prefix,sel=gen=>/const CACHE='([^']+)'/.exec(bytes(gen,'sw.js').toString())[1];
  // Existing Android installs retain their identity and open the very same scope/URL.
  const manifests=['old','new'].map(gen=>JSON.parse(bytes(gen,'manifest.webmanifest')));
  const identity=m=>({start:new URL(m.start_url,entry).href,scope:new URL(m.scope,entry).href,id:new URL(m.id||m.start_url,entry).href});
  assert.deepEqual(identity(manifests[1]),identity(manifests[0]));assert.equal(identity(manifests[0]).start,entry);
  const localSnapshot=()=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));
  await p.goto(entry);await p.evaluate(()=>QuipTeams.whenReady());await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
  assert(await p.evaluate(key=>caches.has(key),sel('old')));
  const teams=require('./team-game-browser.cjs');await teams.seedDuel(p);
  // Real in-progress states in both namespaces, from the public v123 UI/engine.
  await teams.start(p,{mode:'blitz',rounds:4});await teams.select(p);await teams.begin(p);
  await teams.click(p,'#timer-pause-control');assert.equal(await p.evaluate(()=>game.current.paused),true);
  await teams.click(p,'#exit-game');const teamRAW=await teams.raw(p);assert(teamRAW);
  const allBefore=await localSnapshot();
  const old=await p.evaluate(()=>({game:localStorage.getItem(STORAGE_KEY),profiles:localStorage.getItem(QUIP_PROFILES_KEY)}));
  assert.equal(JSON.parse(old.game).game.contentPack.edition.version,3);assert(old.profiles);
  // A separate app's cache is never storage owned by this release.
  await p.evaluate(async()=>{await caches.open('other-app-cache')});
  generation='new';unavailable='editorial-release-v4.js';
  const update=()=>p.evaluate(async()=>{
   const r=await navigator.serviceWorker.getRegistration();
   await r.update();const w=r.installing||r.waiting;
   if(!w)throw Error('Fresh installing/waiting worker not observable');
   return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('SW update timeout '+w.state)),20000);
    function done(){if(w.state==='redundant'||w.state==='activated'){clearTimeout(timer);resolve(w.state);}}
    w.addEventListener('statechange',done);done();
   });
  });
  assert.equal(await update(),'redundant','incomplete release must not replace the old worker');
  await ctx.setOffline(true);await p.goto(entry);assert(await p.evaluate(key=>caches.has(key),sel('old')));
  if(!await require('./words-resume.cjs').resumeSlot(p,'#continue-game'))await p.locator('#continue-game').click();assert.equal(await p.evaluate(()=>game.contentPack.edition.version),3);await p.locator('#exit-game').click();
  // A normal tap on the existing shortcut is distinct from an explicit reg.update():
  // v123 serves fresh HTML and overwrites its index entry BEFORE v124 can claim the page.
  for(const missing of ['catalog-delta-v4.js',bytes('new','index.html').includes('timer-controller.js?v=2\"')?'editorial-release-v4.js':'timer-controller.js','catalog-persons-v5.js','editorial-release-v5.js']){
   unavailable=missing;await ctx.setOffline(false);
   for(const online of [true,false]){
    if(!online)await ctx.setOffline(true);
    await p.goto(entry+'?legacy-launch='+encodeURIComponent(missing)+'-'+online);
    await p.waitForFunction(()=>document.documentElement.dataset.quipFallback==='123'&&typeof QuipTeams==='object'&&document.querySelector('#continue-game')&&!document.querySelector('#continue-game').disabled);
    await p.evaluate(()=>QuipTeams.whenReady());
    assert.match(await p.locator('[data-quip-update-notice]').innerText(),/установленная версия/);
    const gen=await p.evaluate(()=>({v4:typeof QUIP_CATALOG_DELTA_V4,v5:typeof QUIP_PERSONS_V5,edition:pinEditorialSelection(options.contentPack).edition.version,scripts:[...document.scripts].filter(n=>n.src).map(n=>n.src.startsWith('blob:')),saved:localStorage.getItem(STORAGE_KEY),profiles:localStorage.getItem(QUIP_PROFILES_KEY)}));
    assert.equal(gen.v4,'undefined');assert.equal(gen.v5,'undefined');assert.equal(gen.edition,3);assert.equal(gen.scripts.length,64);assert(gen.scripts.every(Boolean));
    assert.equal(gen.saved,old.game);assert.equal(gen.profiles,old.profiles);assert.deepEqual(await localSnapshot(),allBefore);
    if(!await require('./words-resume.cjs').resumeSlot(p,'#continue-game'))await p.locator('#continue-game').click();assert.equal(await p.evaluate(()=>game.current.paused),true);await p.locator('#exit-game').click();
    assert.deepEqual(errors,[]);
   }
  }
  // Check genuine fail-closed paths, without allowing the legacy worker's own
  // cache-first fallback to heal the simulated fault on the network.
  await ctx.setOffline(true);unavailable='audio.js';
  const audio=new URL('./audio.js?v=1',entry).href,oldCache=sel('old');
  for(const [key,file,type] of [[entry,'index.html','text/html'],[audio,'audio.js','text/javascript']]){
   const changed=await p.evaluate(async ({oldCache,key,entry})=>{
    const cache=await caches.open(oldCache);
    if(key===entry)return cache.delete(key);
    await cache.put(key,new Response('/* truncated test asset */',{headers:{'Content-Type':'text/javascript'}}));return true;
   },{oldCache,key,entry});
   assert(changed);
   await p.goto(entry+'?legacy-incomplete='+file);
   await p.getByRole('heading',{name:'Обновление КВИП не завершено'}).waitFor();
   assert.equal(await p.getByRole('button',{name:'ПОВТОРИТЬ'}).isVisible(),true);
   assert.deepEqual(await p.evaluate(()=>({game:typeof game,started:typeof boot,quarantine:!!document.querySelector('#quip-release-pending'),raw:localStorage.getItem('iskra-party:v1')})),{game:'undefined',started:'undefined',quarantine:false,raw:old.game});
   await p.evaluate(async ({oldCache,key,source,type})=>(await caches.open(oldCache)).put(key,new Response(source,{headers:{'Content-Type':type}})),{oldCache,key,source:bytes('old',file).toString(),type});
  }
  unavailable='';await ctx.setOffline(false);otherRelease='audio.js';
  assert.equal(await update(),'redundant','an all-200 mixed release must not replace the good installed edition');
  otherRelease='';assert.equal(await update(),'activated');
  let claimed=false;for(let i=0;i<100&&!claimed;i++){claimed=await p.evaluate(async key=>await caches.has(key)&&(await navigator.serviceWorker.getRegistration()).active.state==='activated',sel('new'));if(!claimed)await new Promise(r=>setTimeout(r,50));}
  assert(claimed,'verified release became active');
  await ctx.setOffline(true);await p.goto(entry+'?installed=1');await p.evaluate(()=>QuipTeams.whenReady());
  const state=await p.evaluate(()=>({game:localStorage.getItem(STORAGE_KEY),profiles:localStorage.getItem(QUIP_PROFILES_KEY)}));
  assert.deepEqual(state,old,'update/reopen preserves paused duel and profiles byte for byte');
  assert.deepEqual(await localSnapshot(),allBefore,'cold upgrade preserves every existing storage key verbatim');
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.quipBundle),'138');
  assert.equal(await p.evaluate(()=>Array.isArray(QUIP_PERSONS_V5.rows)&&QUIP_PERSONS_V5.rows.length>0),true);
  await teams.click(p,'#continue-teams');
  assert.deepEqual(await p.evaluate(()=>[game.current.paused,game.current.modeId,game.contentPack.edition.version]),[true,'blitz',3]);
  assert.equal(await teams.raw(p),teamRAW);await teams.click(p,'#exit-game');
  assert.deepEqual(await p.evaluate(()=>caches.keys().then(a=>a.sort())),['other-app-cache',sel('new')].sort());
  const items=await p.evaluate(async name=>{
   const cache=await caches.open(name),rows=[];
   for(const request of await cache.keys()){
    const response=await cache.match(request);rows.push([request.url,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('')]);
   }
   return rows;
  },sel('new'));
  for(const [url,digest]of items){const rel=new URL(url).pathname.slice(prefix.length)||'index.html';assert.equal(digest,sha(bytes('new',rel)),rel);}
  const loaded=await p.evaluate(()=>[...document.querySelectorAll('script[src],link[rel=stylesheet],link[rel=manifest]')].map(e=>e.src||e.href));
  for(const url of loaded)assert(items.some(([u])=>u===url),url);
  for(const rel of ['catalog-persons-v5.js?v=1','editorial-release-v5.js?v=1','quality01-words.js?v=1','catalog-quality-v6.js?v=1','editorial-release-v6.js?v=1','catalog-expansion-v7.js?v=1','editorial-release-v7.js?v=1','collections-v8-ui.js?v=6','collections.css?v=1','collections-v8.css?v=1','legacy-word-members-v8.js?v=1','catalog-expansion-v8.js?v=1','editorial-release-v8.js?v=1','catalog-expansion-v9.js?v=1','editorial-release-v9.js?v=1','words-catalog-v10.js?v=1','words-model.js?v=2','words-runtime.js?v=2','words-view.js?v=2','settings-games-neon.js?v=1'])assert(loaded.includes(new URL(rel,entry).href),rel);
  if(!await require('./words-resume.cjs').resumeSlot(p,'#continue-game'))await p.locator('#continue-game').click();assert.equal(await p.evaluate(()=>game.current.paused),true);
  assert.equal(await p.evaluate(()=>game.contentPack.edition.version),3,'historical party does not advance edition on resume');
  await p.locator('#exit-game').click();await p.locator('#new-game-menu').click();await p.locator('#standard-game').click();
  const pin=await p.evaluate(()=>pinEditorialSelection(options.contentPack).edition.version);assert.equal(pin,10);
  // Ordinary navigation while an already active v124 has lost a named entry.
  // The host ignores ?v (as Pages does), so a successful but different 200 must
  // be rejected before stamping HTML or executing any part of either app.
  await ctx.setOffline(false);const currentCache=sel('new'),assetURL=new URL('./audio.js?v=1',entry).href;
  for(const damage of ['evicted','changed']){
    await p.evaluate(async ({currentCache,assetURL,damage})=>{
      const c=await caches.open(currentCache);
      if(damage==='evicted'){if(!await c.delete(assetURL))throw Error('missing fixture');}
      else await c.put(assetURL,new Response('/* truncated */',{headers:{'Content-Type':'text/javascript'}}));
    },{currentCache,assetURL,damage});
    otherRelease='audio.js';
    const nav=await p.goto(entry+'?installed-damage='+damage);assert.equal(nav.status(),503);
    await p.getByRole('heading',{name:'Не удалось открыть установленную версию КВИП'}).waitFor();
    assert.equal((await p.evaluate(async url=>(await fetch(url)).status,assetURL)),503);
    assert.deepEqual(await p.evaluate(()=>({game:typeof game,probe:typeof window.otherQuipEditionLoaded,raw:localStorage.getItem('iskra-party:v1'),scripts:document.scripts.length})),{game:'undefined',probe:'undefined',raw:old.game,scripts:0});
    await ctx.setOffline(true);assert.equal((await p.goto(entry+'?retry-still-offline=1')).status(),503);await ctx.setOffline(false);
    otherRelease='';const [retry]=await Promise.all([p.waitForNavigation({waitUntil:'load'}),p.getByRole('link',{name:'Повторить'}).click()]);assert.equal(retry.status(),200,await p.locator('body').innerText());await p.waitForFunction(()=>typeof QuipTeams==='object');await p.evaluate(()=>QuipTeams.whenReady());
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.quipBundle),'138');assert.equal(await p.evaluate(()=>localStorage.getItem(STORAGE_KEY)),old.game);
    const repaired=await p.evaluate(async ({currentCache,assetURL})=>{const r=await(await caches.open(currentCache)).match(assetURL);return [r.headers.get('X-Quip-Verified-SHA256'),await r.text()];},{currentCache,assetURL});
    assert.equal(repaired[0],sha(bytes('new','audio.js')));assert.equal(sha(repaired[1]),repaired[0]);
  }
  // Roll back the exact published SW on the same origin; the former v3 duel remains playable.
  generation='old';await ctx.setOffline(false);assert.equal(await update(),'activated');await ctx.setOffline(true);
  await p.goto(entry);if(!await require('./words-resume.cjs').resumeSlot(p,'#continue-game'))await p.locator('#continue-game').click();assert.equal(await p.evaluate(()=>game.current.paused),true);
  assert.equal(await p.evaluate(()=>localStorage.getItem(STORAGE_KEY)),old.game);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({success:true,base,release:sel('new'),exactCachedResponses:items.length,dependencies:loaded.length,oldEdition:3,newEdition:10,onlineAndOfflineMixedLaunches:8,teamSavePreserved:true,launcherIdentityPreserved:true,damagedPriorCache:"fail-closed",mixed200Install:"rejected",damagedActiveCache:"2 rejected then precisely repaired",incompleteUpdate:'old app resumed offline',rollback:true}));
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
