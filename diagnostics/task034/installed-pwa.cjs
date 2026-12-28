'use strict';
// Real Chrome PWA installation in a disposable local browser profile. No media
// query mocking and no installation on a person's device or published origin.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process'),{chromium}=require('playwright-core');
const {serve}=require('./mobile.cjs'),{collect}=require('./geometry.cjs'),{provisionProfiles}=require('../../party-game/tests/profile-fixtures.cjs');
const root=path.resolve(__dirname,'../..'),out=path.join(root,'artifacts/quip-task034/installed-pwa');fs.mkdirSync(out,{recursive:true});
// Read the release's exact stylesheet ref and actual bytes independently of the
// installed document. A stale query, unloaded/duplicate sheet, stale body, or a
// response from HTTP cache/network instead of the native worker must all fail.
async function verifyOfflineStylesheet(page){
 const dir=path.join(root,'party-game'),html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
 const refs=[...html.matchAll(/<link\b[^>]*\bhref="(\.\/responsive-layout\.css\?v=\d+)"[^>]*>/g)].map(m=>m[1]);
 assert.equal(refs.length,1,'Expected one versioned responsive layout stylesheet in the checkout');
 const ref=refs[0],url=new URL(ref,page.url()).href,pathName=new URL(url).pathname;
 const links=await page.locator('link[rel~="stylesheet"]').evaluateAll((nodes,{pathName,ref})=>nodes.filter(n=>new URL(n.href).pathname===pathName).map(n=>({ref:n.getAttribute('href'),loaded:n.getAttribute('href')===ref&&!!n.sheet&&!n.sheet.disabled&&n.sheet.cssRules.length>0})),{pathName,ref});
 assert.deepEqual(links,[{ref,loaded:true}],'Installed offline shell must apply precisely the released stylesheet');
 const [response,body]=await Promise.all([page.waitForResponse(r=>r.url()===url),page.evaluate(async url=>{
  const r=await fetch(url,{cache:'no-store'});return {status:r.status,type:r.headers.get('content-type'),sha256:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')};
 },url)]);
 const expected=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(dir,'responsive-layout.css'))).digest('hex');
 assert.equal(response.fromServiceWorker(),true,'Responsive layout must come from the installed worker offline');
 assert.equal(body.status,200);assert.match(body.type||'',/^text\/css\b/i);assert.equal(body.sha256,expected,'Wrong stylesheet bytes in the offline release');
 return {ref,sha256:expected,fromServiceWorker:true};
}
// Native launch reports the first document while the verified release
// response is still being parsed. Await the actual runtime, not a sleep,
// including cold reload. If it never starts, fail rather than skip.
async function waitForQuip(page,origin){
 await page.waitForURL(u=>u.origin===new URL(origin).origin&&u.pathname===new URL(origin).pathname);
 await page.waitForFunction(()=>typeof QuipTeams!=='undefined'&&typeof QuipTeams.whenReady==='function'&&!document.documentElement.hasAttribute('data-quip-hold'),null,{timeout:30000});
 await page.evaluate(()=>QuipTeams.whenReady());
}
module.exports={verifyOfflineStylesheet};
if(require.main===module)(async()=>{
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'quip034-installed-')),server=await serve(root),report={head:execFileSync('git',['rev-parse','HEAD'],{cwd:root}).toString().trim(),physicalDevice:false,method:'native Chrome PWA.install / standalone / PWA.launch in disposable persistent profile',rows:[],errors:[]};let ctx,cdp,installed=false;
 try{
  ctx=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox'],viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});let p=ctx.pages()[0]||await ctx.newPage();await p.goto(server.url);await waitForQuip(p,server.url);await provisionProfiles(p);await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);cdp=await ctx.newCDPSession(p);report.browser=await cdp.send('Browser.getVersion');report.manifest=await cdp.send('Page.getAppManifest');
  try{await cdp.send('PWA.install',{manifestId:server.url,installUrlOrBundleUrl:server.url});installed=true;}
  catch(e){if(/wasn't found|not supported in headless/i.test(e.message)){report.capability='unsupported';report.reason=e.message;console.log('Native installed PWA unsupported by this browser:',e.message);return;}throw e;}
  await cdp.send('PWA.changeAppUserSettings',{manifestId:server.url,displayMode:'standalone'});const opened=ctx.waitForEvent('page',{timeout:20000});report.launch=await cdp.send('PWA.launch',{manifestId:server.url});p=await opened;await p.waitForLoadState('domcontentloaded');await p.setViewportSize({width:390,height:844});await waitForQuip(p,server.url);p.on('pageerror',e=>report.errors.push(e.message));report.display=await p.evaluate(()=>({standalone:matchMedia('(display-mode:standalone)').matches,fullscreen:matchMedia('(display-mode:fullscreen)').matches,browser:matchMedia('(display-mode:browser)').matches}));assert(report.display.standalone||report.display.fullscreen,'Installed app must expose its real native display mode');
  async function shot(label){const g=await p.evaluate(collect,{sweep:true});assert.equal(g.overlaps.length,0,label+' overlaps');assert.equal(g.small.length,0,label+' small targets');assert.equal(g.reachable.length,0,label+' unreachable');assert(g.document.width<=g.viewport.width+1);await p.screenshot({path:path.join(out,label+'.png'),scale:'css'});report.rows.push({label,...g});}
  await shot('installed-home');await p.locator('#new-game-menu').tap();await p.locator('#standard-game').tap();await p.locator('[data-wizard-step="3"]').tap();await shot('installed-wizard');const raw=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);server.setUnavailable(true);await ctx.setOffline(true);await p.reload();await waitForQuip(p,server.url);assert.deepEqual(await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))),raw);await shot('installed-offline-home');report.stylesheet=await verifyOfflineStylesheet(p);report.capability='installed';report.offline='native standalone cold reload / exact all localStorage RAW';assert.deepEqual(report.errors,[]);console.log('TASK034 native installed PWA PASS',report.display);
 }catch(e){report.failure=e.stack||String(e);throw e;}
 finally{fs.writeFileSync(path.join(out,'evidence.json'),JSON.stringify(report,null,2));if(installed)await cdp.send('PWA.uninstall',{manifestId:server.url}).catch(()=>{});await ctx?.close();await new Promise(r=>server.server.close(r));fs.rmSync(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
