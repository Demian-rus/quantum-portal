'use strict';
// Exercise the shipped HTML, event routing and real Web Storage in an isolated profile.
// Freeze only wall time to position a genuine click between the deadline and the next tick.
const assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const {provisionProfiles}=require('./profile-fixtures.cjs');
const {startFromSetup}=require('./wizard-ui.cjs');
const URL=process.env.QUIP_TEST_URL||'http://127.0.0.1:8765/party-game/';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  for(const [mode,action] of [['talk','pause'],['blitz','finish-early'],['talk','background'],['talk','haptics']]){
   if(process.env.GE01_CASE && action!==process.env.GE01_CASE)continue;
   const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
   try{
    await page.goto(URL);await provisionProfiles(page);await page.locator('#new-game-menu').click();await page.locator('#standard-game').click();
    await page.evaluate(mode=>{Object.assign(options,{modes:[mode],difficulty:'easy',complications:false,riskRounds:false});soundOn=false;},mode);
    await startFromSetup(page);await page.locator('[data-action="roll"]').click();
    await page.locator('[data-action="toggle-word"]').click();await page.locator('button[data-action="start-timer"]').click();
    if(action==='background'){
     await page.locator('#exit-game').click();await page.locator('#settings-menu').click();
     await page.evaluate(()=>{const t=game.current.deadline;Date.now=()=>t;document.dispatchEvent(new Event('visibilitychange'));});
     assert.equal(await page.evaluate(()=>activeScene),'preferences','resume must not navigate away from chosen screen');
     await page.locator('#preferences-back').click();await page.locator('#continue-game').click();
    }else{
     await page.evaluate(action=>{
      const t=game.current.deadline;Date.now=()=>t;
      if(action==='haptics')Object.defineProperty(navigator,'vibrate',{value(){throw Error('haptics unavailable')},configurable:true});
      const ctl=document.querySelector('[data-action="'+(action==='haptics'?'correct-now':action)+'"]');if(!ctl)throw Error('Missing input: '+action);ctl.click();
     },action);
    }
    await page.locator('.is-judge').waitFor({timeout:3000});
    const result=await page.evaluate(()=>{const g=JSON.parse(localStorage.getItem(STORAGE_KEY)).game;return [g.phase,g.current.finishedReason,g.current.paused,g.scores,g.history.length]});
    assert.deepEqual(result,['judge','timeout',false,[0,0],0]);assert.deepEqual(errors,[]);
    console.log('PASS',mode,action);
   }finally{await page.close();}
  }
  if(!process.env.GE01_CASE||process.env.GE01_CASE==='restore'){
   const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
   try{
    await page.goto(URL);await provisionProfiles(page);await page.locator('#new-game-menu').click();await page.locator('#standard-game').click();await startFromSetup(page);
    const raw=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem(STORAGE_KEY));s.game.phase='countdown';s.game.current=null;const raw=' '+JSON.stringify(s)+'\n';localStorage.setItem(STORAGE_KEY,raw);return raw;});
    await page.reload();assert.equal(await page.locator('#new-game-menu').isVisible(),true);assert.equal(await page.locator('#continue-game').isDisabled(),true);
    assert.deepEqual(await page.evaluate(()=>[storageBlocked,game,localStorage.getItem(STORAGE_KEY)]),[true,null,raw]);assert.deepEqual(errors,[]);console.log('PASS damaged snapshot, exact RAW retained and shell available');
   }finally{await page.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
