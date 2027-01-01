'use strict';
// Deterministic 100-turn UI soaks. Local disposable browser profiles only.
// Select match settings once; every roll, reveal, settlement and confirmation
// thereafter comes from the game's real buttons and storage transactions.
// Default: DOM activation. GE01_INPUT=pointer additionally exercises native pointer input.
const assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const {provisionProfiles}=require('./profile-fixtures.cjs');
const {provisionTeamProfiles,chooseTeamProfiles}=require('./team-profile-fixtures.cjs');
const {startFromSetup}=require('./wizard-ui.cjs');
const URL=process.env.QUIP_TEST_URL||'http://127.0.0.1:8765/party-game/';
const names=[['Лев','Соня'],['Валя','Юра']],modes=['talk','mime','draw','sing','yesno','secret','blitz','approx'];
async function go(p,selector,team){
 if(process.env.GE01_TRACE)console.log(Date.now(),team?'2x2':'1x1',selector);
 if(!await require('./words-resume.cjs').resumeSlot(p,selector)){const visible=p.locator(selector+':visible').first();await visible.waitFor({state:'visible'});if(process.env.GE01_INPUT==='pointer')await visible.click({noWaitAfter:true});else await visible.evaluate(node=>node.click());}
 if(team){await p.evaluate(()=>QuipTeams.whenIdle());assert.equal(await p.evaluate(()=>QuipTeams.blocked),false,await p.locator('#team-save-message').textContent());}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{for(const team of [false,true]){
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'}),p=await context.newPage(),errors=[];p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(String(e)));
  try{
   await p.goto(URL);if(team)await provisionTeamProfiles(p,names);else await provisionProfiles(p);
   await p.locator('#new-game-menu').click();await p.locator('#standard-game').click();
   if(team){await p.locator('#wizard-format-teams').click();await chooseTeamProfiles(p,names);}
   await p.evaluate(({team,modes})=>{Object.assign(options,{modes,difficulty:'easy',finishType:'rounds',rounds:100,awardTo:team?'setter':'guesser',complications:true,modifierChance:40,riskRounds:true});soundOn=false;renderOptions();}, {team,modes});
   await startFromSetup(p);if(team)await p.evaluate(()=>QuipTeams.whenIdle());
   assert.equal(await p.evaluate(()=>game.rounds),100);assert.deepEqual((await p.evaluate(()=>game.modes)).sort(),modes.filter(m=>!team||m!=='approx').sort());
   for(let i=0;i<100;i++){
    if(i%10===0)console.log((team?'2x2':'1x1')+' start turn '+(i+1));
    if(i===0||i===47)await p.evaluate(seed=>{let s=seed;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};},10009+i*79);
    await go(p,'[data-action="roll"]',team);
    await p.waitForFunction(()=>game.phase==='task');
    const mode=await p.evaluate(()=>game.current.modeId),success=i%5!==0;if(team)assert.notEqual(mode,'approx');
    if(mode==='approx'){await go(p,'[data-action="reveal-approx"]',team);await go(p,'[data-action="award-'+['a','b','both','none'][i%4]+'"]',team);}
    else{
     if(team)await p.evaluate(()=>QuipTeams.whenIdle());await require('./team-game-browser.cjs').preparePrivateTask(p);await go(p,'[data-action="toggle-word"]',team);await go(p,'button[data-action="start-timer"]',team);
     if(mode==='blitz'){
      for(let j=0;j<(success?3:2);j++){if(j)await p.waitForTimeout(260);await go(p,'[data-action="blitz-correct"]',team);}
      if(!success)await go(p,'[data-action="finish-early"]',team);
      await go(p,'[data-action="'+(success?'yes':'no')+'"]',team);
     }else await go(p,'[data-action="'+(success?'correct-now':'wrong-now')+'"]',team);
    }
    assert.equal(await p.evaluate(()=>game.roundIndex),i+1);
    if(i===46){
     const before=await p.evaluate(()=>JSON.stringify([game.matchId,game.scores,game.history,game.taskHistory,game.roundIndex]));
     await p.reload();await go(p,team?'#continue-teams':'#continue-game',team);
     assert.equal(await p.evaluate(()=>JSON.stringify([game.matchId,game.scores,game.history,game.taskHistory,game.roundIndex])),before);
    }
   }
   assert.equal(await p.evaluate(()=>game.phase),'review');await go(p,'[data-action="confirm-results"]',team);
   const report=await p.evaluate(team=>{const counts={},scorers=[0,0];for(const row of game.history){counts[row.mode]=(counts[row.mode]||0)+1;scorers[row.setterIndex]++;}const validated=team?QuipTeamsEngine.validateRecord(QuipTeams.record()):JSON.stringify(replayResultHistory(game).scores)===JSON.stringify(game.scores);return{format:team?'2x2':'1x1',turns:game.roundIndex,phase:game.phase,counts,scorers,scores:game.scores,risks:game.history.filter(r=>r.risk).length,validated};},team);
   assert.equal(report.phase,'results');assert.deepEqual(Object.keys(report.counts).sort(),modes.filter(m=>!team||m!=='approx').sort());assert.deepEqual(report.scorers,[50,50]);assert.equal(report.validated,true);assert.deepEqual(errors,[]);console.log(JSON.stringify(report));
  }finally{await context.close();}
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
