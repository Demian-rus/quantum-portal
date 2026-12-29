'use strict';
// Browser acceptance of the setup format boundary. Fixtures use production
// APIs, and navigation, selection, hidden focus and START use the real DOM.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const {chromium,webkit}=require('playwright-core');
const root=path.resolve(__dirname,'..'),names=['Саша','Ирина','Вера','Лев'];
const {provisionTeamProfiles}=require('./team-profile-fixtures.cjs');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2'};
const modes=['talk','mime','draw','sing','yesno','secret','blitz','approx'];
async function main(){
 const server=http.createServer((req,res)=>{try{
  const pathname=new URL(req.url,'http://localhost').pathname,file=path.resolve(root,'.'+decodeURIComponent(pathname.replace(/^\/party-game(?=\/)/,'')));
  if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(404).end();return;}
  const resolved=fs.statSync(file).isDirectory()?path.join(file,'index.html'):file;
  res.writeHead(200,{'content-type':mime[path.extname(resolved)]||'application/octet-stream','cache-control':'no-store'});res.end(fs.readFileSync(resolved));
 }catch{res.writeHead(404).end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const engine=process.env.QA_BROWSER||'chromium';let browser;
 try{browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']}:{} )});}catch(error){await new Promise(r=>server.close(r));throw error;}
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1});
 const click=async selector=>page.locator(selector+':visible').first().click(),step=async n=>click('[data-wizard-step="'+n+'"]');
 const approx=page.locator('#mode-toggles input[value=approx]'),visibleModes=()=>page.locator('#mode-toggles .mode-choice:not([hidden]) input').evaluateAll(nodes=>nodes.map(n=>n.value));
 const draft=()=>page.evaluate(()=>structuredClone(options)),next=page.locator('#wizard-next');
 const screenshots=process.env.QA_EVIDENCE;
 async function shot(name){if(screenshots){fs.mkdirSync(screenshots,{recursive:true});const fonts=await page.evaluate(async()=>{await document.fonts.ready;return [...document.fonts].filter(f=>f.family==='Quip Manrope').map(f=>f.status);});assert(fonts.length&&fonts.every(v=>v==='loaded'),'Cannot deliver screenshots before local NEON fonts load');if(name.endsWith('rules'))await page.locator('#wizard-mode-count').evaluate(n=>n.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'}));await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.screenshot({path:path.join(screenshots,engine+'-setup-'+name+'.png'),animations:'disabled'});}}
 async function setDuel(modeList){await page.evaluate(m=>{options={...options,awardTo:'guesser',modes:m,complications:false};persist();renderOptions();},modeList);}
 async function assertNoApprox(){
  assert.deepEqual(await visibleModes(),modes.slice(0,-1));
  assert.equal(await approx.isDisabled(),true);
  assert.equal(await approx.evaluate(n=>!!n.closest('[inert]')||!!n.closest('[hidden]')),true);
  assert.equal(await approx.evaluate(n=>{n.focus();return document.activeElement===n}),false);
  assert.equal(await page.evaluate(()=>selectSetupMode('approx',true)),false);
  assert(!((await draft()).modes.includes('approx')));
 }
 try {
  await page.goto('http://127.0.0.1:'+server.address().port+'/party-game/');
  await page.evaluate(()=>QuipTeams.whenReady());await page.evaluate(async()=>{await Promise.allSettled([document.fonts.load('400 16px Quip Manrope','Примерно'),document.fonts.load('700 16px Quip Manrope','Примерно')]);await document.fonts.ready;});await page.waitForFunction(()=>!!globalThis.QuipTournamentSetup);
  await provisionTeamProfiles(page,names);await page.evaluate(()=>{selectedProfileIds=profileStore.profiles.slice(0,2).map(p=>p.id);renderOptions();});await click('#new-game-menu');await click('#standard-game');
  for(const selection of [['approx'],modes.slice(0,-1),modes]){
   await setDuel(selection);const original=await draft();
   await click('#wizard-format-teams');await page.evaluate(()=>profileStore.profiles.filter(p=>['Саша','Ирина','Вера','Лев'].includes(p.name)).forEach((p,i)=>QuipTeams.chooseProfile({format:'teams-2x2',slot:i},p.id)));await step(3);await assertNoApprox();
   assert.deepEqual((await draft()).modes,selection.filter(m=>m!=='approx'));
   assert.match(await page.locator('#wizard-mode-count').textContent(),new RegExp(selection.filter(m=>m!=='approx').length+' ИЗ 7'));
   if(selection.length===1){
    assert(await next.isDisabled());
    await step(4);assert.equal(await page.locator('[data-wizard-step][aria-current=step]').getAttribute('data-wizard-step'),'3');
    assert(await page.locator('#start-game').isDisabled());
    await shot('teams-empty-rules');
   }else{await shot('teams-rules');await step(4);assert(!/примерно/i.test(await page.locator('#wizard-summary').textContent()));await shot('teams-summary');await step(3);}
   await click('#wizard-mode-settings');assert(!(await page.locator('[data-wizard-rule=approx]').isVisible()));
   assert(!((await page.locator('#wizard-rules').innerText()).includes('Примерно')));
   await click('#wizard-rules-done');await step(2);
   await click('#wizard-format-tournament');
   await page.evaluate(()=>profileStore.profiles.filter(p=>['Саша','Ирина','Вера','Лев'].includes(p.name)).forEach((p,i)=>QuipTournamentSetup.select({format:'tournament',slot:i},p.id)));
   await step(3);await assertNoApprox();
   assert.deepEqual((await draft()).modes,selection.filter(m=>m!=='approx'));
   if(selection.length===1){assert(await next.isDisabled());await step(4);assert.equal(await page.locator('[data-wizard-step][aria-current=step]').getAttribute('data-wizard-step'),'3');}
   else{await shot('tournament-rules');await step(4);assert(!/примерно/i.test(await page.locator('#wizard-summary').textContent()));await shot('tournament-summary');}
   // Changes made in the tournament draft must not overwrite the persisted duel.
   await page.evaluate(()=>{options.duration=75;persist();renderOptions();});
   await step(2);await click('#wizard-format-duel');assert.deepEqual((await draft()).modes,original.modes);assert.equal((await draft()).duration,original.duration);
   await step(3);assert.equal(await approx.isDisabled(),false);assert.equal(await approx.isChecked(),selection.includes('approx'));
   assert.deepEqual(await visibleModes(),modes);await shot('duel-rules');await step(4);assert.equal(/примерно/i.test(await page.locator('#wizard-summary').textContent()),selection.includes('approx'));if(selection.includes('approx'))await shot('duel-summary');
   await step(2);
  }
  // Old completed tournament containing only approx reopens the existing wizard
  // with the exact roster, rather than producing a hidden fallback mode.
  assert.equal(await page.evaluate(()=>QuipTournamentSetup.rematchDraft(
   profileStore.profiles.filter(p=>['Саша','Ирина','Вера','Лев'].includes(p.name)).map(p=>p.id),{...options,modes:['approx'],rounds:12},profileStore.storeId)),true);
  assert.equal(await page.locator('[data-wizard-step][aria-current=step]').getAttribute('data-wizard-step'),'3');
  assert(await next.isDisabled());assert.equal(await page.evaluate(()=>QuipTournamentSetup.selected().length),4);await assertNoApprox();
  await page.locator('#mode-toggles input[value=talk]').locator('..').click();assert(!(await next.isDisabled()));await step(4);assert(await page.locator('#start-game').isEnabled());
  console.log(JSON.stringify({ok:true,engine,scenarios:4,tests:['empty start gate','hidden keyboard/focus','direct insertion','duel on/off restoration','ordinary 2x2 → tournament → duel','rematch participant retention']}));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
