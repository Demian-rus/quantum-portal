'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const t=require('./team-game-browser.cjs');
const profiles=require('./team-profile-fixtures.cjs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
  for(const mode of ['talk','blitz']){
   const ctx=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
   const p=await ctx.newPage(),errors=[];
   p.setDefaultTimeout(10000);
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(t.URL);
   await profiles.provisionTeamProfiles(p);
   for(const selector of ['#new-game-menu','#standard-game','#wizard-format-teams'])await p.tap(selector);
   await profiles.chooseTeamProfiles(p);
   await p.fill('#team-title-0','  Север  ');
   await p.fill('#team-title-1','сЕВЕР');
   await p.tap('[data-wizard-step="4"]');
   assert(await p.locator('#start-game').isDisabled());
   await p.tap('[data-wizard-step="2"]');
   await p.fill('#team-title-1','Звёзды <&>');
   await t.config(p,{mode,rounds:4});
   await t.click(p,'#start-game');
   const labels=['Север','Звёзды <&>'];
   assert.deepEqual(await p.evaluate(()=>game.teams),labels);
   // Probe scene time zero, not just settled geometry: even a .01ms entrance can
   // initially hide and displace the card. Keep the historical final compositor.
   const firstFrame=await p.locator('#scene-game').evaluate(n=>{
    const animations=n.getAnimations().filter(a=>a.currentTime!==null),times=animations.map(a=>a.currentTime);
    try{
     animations.forEach(a=>a.currentTime=0);
     const s=getComputedStyle(n),m=new DOMMatrixReadOnly(s.transform==='none'?undefined:s.transform);
     return [Number(s.opacity),m.m41,m.m42];
    }finally{animations.forEach((a,i)=>a.currentTime=times[i]);}
   });
   assert.deepEqual(firstFrame,[1,0,0],'Reduced motion must start fully visible at the final position');
   await t.select(p);
   const card=p.locator('.challenge-card'),bounds=await card.boundingBox();
   await t.begin(p);
   const snapshot=()=>p.evaluate(()=>JSON.stringify(game));
   const initial=await snapshot(),raw=await t.raw(p);
   const checkHidden=async()=>{
    assert.equal(await card.getAttribute('aria-pressed'),'false');
    assert.equal(await card.innerText(),'НАЖМИ, ЧТОБЫ ОТКРЫТЬ');
    assert.equal(await card.getAttribute('aria-label'),'Открыть задание');
    assert.deepEqual(await card.boundingBox(),bounds);
    assert.equal(await snapshot(),initial);
    assert.equal(await t.raw(p),raw);
    await card.tap();await t.idle(p);
    assert.equal(await card.getAttribute('aria-pressed'),'true');
    assert.equal(await snapshot(),initial);
    assert.deepEqual(await card.boundingBox(),bounds);
   };
   await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
   await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
   for(let i=0;i<3;i++){
    if(i===0)await p.goBack();
    if(i===1){await ctx.setOffline(true);await p.reload();}
    if(i===2)await t.click(p,'#exit-game');
    await t.click(p,'#continue-teams');
    await checkHidden();
   }
   const cdp=await ctx.newCDPSession(p);
   await p.evaluate(()=>document.addEventListener('freeze',()=>{window.freezeSeen=true},{once:true}));
   await cdp.send('Page.setWebLifecycleState',{state:'frozen'});
   await p.waitForTimeout(300);
   await cdp.send('Page.setWebLifecycleState',{state:'active'});
   // Headless Chrome can keep the foreground target active and emit no lifecycle event.
   if(!await p.evaluate(()=>window.freezeSeen)){
    console.log('No native freeze event. Dispatching freeze for listener test.');
    await p.evaluate(()=>document.dispatchEvent(new Event('freeze')));
   }
   await checkHidden();
   await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    try{document.dispatchEvent(new Event('visibilitychange'))}finally{delete document.hidden}
    document.dispatchEvent(new Event('visibilitychange'));
   });
   await checkHidden();
   if(mode==='blitz'){
    const tap=async action=>{await p.tap('[data-action="blitz-'+action+'"]');await t.idle(p)};
    await tap('correct');await p.waitForTimeout(85);await tap('correct');
    assert.deepEqual(await p.evaluate(()=>[game.current.blitzCorrect,game.current.blitzIndex]),[1,1]);
    await p.waitForTimeout(300);await tap('skip');await tap('correct');
    assert.deepEqual(await p.evaluate(()=>[game.current.blitzCorrect,game.current.blitzIndex]),[1,2]);
    for(let i=0;i<2;i++){await p.waitForTimeout(300);await tap('correct')}
    assert.equal(await p.evaluate(()=>game.phase),'judge');
    await t.click(p,'[data-action="yes"]');
   }else await t.click(p,'[data-action="correct-now"]');
   for(let i=0;i<3;i++)await t.answer(p,{success:i>0});
   await t.click(p,'[data-action="confirm-results"]');
   const result=await p.evaluate(()=>QuipTeams.results().find(row=>row.id===game.matchId));
   assert.deepEqual(result.teamNames,labels);
   await p.reload();await t.click(p,'#continue-teams');
   assert.deepEqual(await p.evaluate(()=>game.teams),labels);
   assert.equal(await p.evaluate(()=>QuipTeams.results().filter(row=>row.id===game.matchId).length),1);
   assert.deepEqual(errors,[]);
   console.log(mode,'PASS: custom titles, privacy, frozen page, offline, three returns, fixed geometry, single result');
   await ctx.close();
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
