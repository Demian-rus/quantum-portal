'use strict';
// Actual installed v125 -> v126 update at unchanged URL, old paused duel/team
// snapshots remain byte exact. A missing new resource must never promote v126.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../..'),base='7eb089f66ef2e234868d7bd0cd96fe7f89cfe868',prefix='/quantum-portal/party-game/';
const oldCache='kvip-pwa-v125-20261226-content-quality-01',newCache='kvip-pwa-v126-20261227-content-expansion-02',oldFiles=new Map(),types={'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
let generation='old',unavailable='';
function bytes(gen,rel){if(gen==='new')return fs.readFileSync(path.join(root,'party-game',rel));if(!oldFiles.has(rel))oldFiles.set(rel,cp.execFileSync('git',['show',base+':party-game/'+rel],{cwd:root,maxBuffer:40e6}));return oldFiles.get(rel);}
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
(async()=>{
 const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),rel=u.pathname.slice(prefix.length)||'index.html';if(!u.pathname.startsWith(prefix)||!/^([\w-]+\/)*[\w.-]+$/.test(rel)||rel.includes('..'))return res.writeHead(404).end();if(rel===unavailable)return res.writeHead(503).end('maintenance');try{const body=bytes(generation,rel);res.writeHead(200,{'Content-Type':types[path.extname(rel)]||'application/octet-stream','Cache-Control':'no-cache'}).end(body);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox'],headless:true});const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'allow'}),p=await ctx.newPage();p.setDefaultTimeout(25000);const errors=[];p.on('pageerror',e=>errors.push(e.message));const entry='http://127.0.0.1:'+server.address().port+prefix;
  const storage=()=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));
  const manifest=gen=>JSON.parse(bytes(gen,'manifest.webmanifest'));assert.deepEqual(manifest('new'),manifest('old'),'installed launcher unchanged');
  await p.goto(entry);await p.evaluate(()=>QuipTeams.whenReady());await p.waitForFunction(()=>!!navigator.serviceWorker.controller);assert(await p.evaluate(name=>caches.has(name),oldCache));
  const teams=require('./team-game-browser.cjs');await teams.seedDuel(p);await teams.start(p,{mode:'blitz',rounds:4});await teams.select(p);await teams.begin(p);await teams.click(p,'#timer-pause-control');await teams.click(p,'#exit-game');const before=await storage(),oldTeam=await teams.raw(p);assert.equal(JSON.parse(before['iskra-party:v1']).game.contentPack.edition.version,6);
  const update=()=>p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();const w=r.installing||r.waiting;if(!w)throw Error('Fresh worker not observable');return new Promise((resolve,reject)=>{const tm=setTimeout(()=>reject(Error('SW timeout '+w.state)),25000);const done=()=>{if(['redundant','activated'].includes(w.state)){clearTimeout(tm);resolve(w.state);}};w.addEventListener('statechange',done);done();});});
  generation='new';unavailable='catalog-expansion-v7.js';assert.equal(await update(),'redundant');await ctx.setOffline(true);await p.goto(entry+'?incomplete');await p.evaluate(()=>QuipTeams.whenReady());assert.equal(await p.evaluate(()=>document.documentElement.dataset.quipBundle),'125');assert.deepEqual(await storage(),before);
  await ctx.setOffline(false);unavailable='';assert.equal(await update(),'activated');await p.waitForFunction(name=>caches.has(name),newCache);await ctx.setOffline(true);await p.goto(entry+'?installed');await p.evaluate(()=>QuipTeams.whenReady());assert.equal(await p.evaluate(()=>document.documentElement.dataset.quipBundle),'126');assert.deepEqual(await storage(),before);
  await teams.click(p,'#continue-teams');assert.deepEqual(await p.evaluate(()=>[game.current.paused,game.contentPack.edition.version]),[true,6]);assert.equal(await teams.raw(p),oldTeam);await teams.click(p,'#exit-game');await teams.click(p,'#continue-game');assert.equal(await p.evaluate(()=>game.contentPack.edition.version),6);assert.equal(await p.evaluate(()=>game.current.paused),true);await teams.click(p,'#exit-game');
  const cache=await p.evaluate(async(name)=>{const c=await caches.open(name),out=[];for(const req of await c.keys()){const r=await c.match(req);out.push([req.url,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')]);}return out;},newCache);
  for(const [url,digest]of cache){const rel=new URL(url).pathname.slice(prefix.length)||'index.html';assert.equal(digest,sha(bytes('new',rel)),rel);}
  for(const name of ['catalog-expansion-v7.js','editorial-release-v7.js','collections-ui.js','collections.css'])assert(cache.some(([url])=>new URL(url).pathname===prefix+name));
  assert.equal(await p.evaluate(()=>pinEditorialSelection(options.contentPack).edition.version),7);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({success:true,base,release:newCache,exactCachedResponses:cache.length,oldEdition:6,newEdition:7,duelAndTeamsByteExact:true,incompleteUpdate:'old release remains offline',unchangedLauncher:true}));
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(err=>{console.error(err);process.exitCode=1;});
