'use strict';
const {setupStep,setupRules,setupPlayers,startFromSetup,setupBack,setupFold,modeCenter,closeModeCenter}=require('./wizard-ui.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright-core');
const {chooseNamedProfile}=require('./profile-fixtures.cjs');
const URL=process.env.QUIP_TEST_URL||'http://127.0.0.1:8765/party-game/';
async function setup(page){await page.locator('#new-game-menu').click();await page.locator('#standard-game').click();}
async function approxParty(page){
 await setupRules(page);await page.locator('#finish-rounds').check({force:true});
 await page.locator('#custom-rounds').focus();await page.locator('#custom-rounds').press('Home');
 await setupFold(page,'mode-settings');
 const input=page.locator('#mode-toggles input[value="approx"]');
 if(!await input.isChecked())await page.locator('#mode-toggles label:has(input[value="approx"])').click();
 for(const mode of ['talk','mime','draw','sing','yesno','secret','blitz']){
  const input=page.locator('#mode-toggles input[value="'+mode+'"]');
  if(await input.isChecked())await page.locator('#mode-toggles label:has(input[value="'+mode+'"])').click();
 }
 await setupPlayers(page);await startFromSetup(page);
 // Skip the cosmetic reel in settlement fixtures; the real controls still
 // select the production question and commit its unchanged award semantics.
 await page.evaluate(()=>{game.dice=false});
}
async function answer(page,choice){
 await page.locator('[data-action="roll"]').click();await page.locator('[data-action="reveal-approx"]').click();await page.locator('[data-action="award-'+choice+'"]').click();
 if(await page.evaluate(()=>game.phase==='review'))await page.locator('[data-action="confirm-results"]').click();
}
async function store(page){return page.evaluate(()=>JSON.parse(localStorage.getItem('kvip-player-profiles:v1')));}
async function geometry(page){
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'horizontal overflow');
 const boxes=await page.locator('#scene-home .home-menu button,#other-games-menu').evaluateAll(nodes=>nodes.filter(el=>el.getClientRects().length).map(el=>{const r=el.getBoundingClientRect();return {id:el.id,top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height};}));
 // CSS pixel bounding boxes can round 44px to 43.99997px in Chromium; do not mistake floating-point noise for a too-small tap target.
 for(const rect of boxes)assert.ok(rect.top>=0&&rect.bottom<=await page.evaluate(()=>innerHeight)&&rect.height>=43.999,JSON.stringify(boxes));
 assert.deepEqual(boxes.map(x=>x.id),['new-game-menu','statistics-menu','words-menu','settings-menu','other-games-menu']);assert.equal(await page.locator('#continue-game').isVisible(),false,'Continue absent until a recoverable party exists');for(const a of boxes)for(const b of boxes)if(a!==b)assert(!(a.top<b.bottom-.5&&a.bottom>b.top+.5&&a.left<b.right-.5&&a.right>b.left+.5),'Home controls overlap: '+a.id+'/'+b.id);
}
(async()=>{
 fs.mkdirSync('artifacts/quip-profiles',{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  await require('./profile-upgrade.cjs')(browser,URL);
  for(const [width,height] of [[320,568],[390,844],[412,915],[1440,900],[844,390]]){
   const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));await page.goto(URL,{waitUntil:'load'});await geometry(page);
   assert.equal(await store(page),null,'Boot creates no fake profiles');
   if(width===390)await page.screenshot({path:'artifacts/quip-profiles/home.png',animations:'disabled'});
   await setup(page);assert.equal(await page.locator('#start-game').isDisabled(),true);
   await page.locator('#team-a').click();assert.equal(await page.locator('#profile-empty').isVisible(),true);
   await page.locator('#profile-create-open').click();await page.locator('#profile-name').fill('Отмена');
   await page.goBack();await page.locator('#profile-list-area').waitFor({state:'visible'});
   assert.equal(await store(page),null);assert.equal(await page.locator('[data-wizard-page="2"]').isVisible(),true);
   await page.goBack();await page.locator('#profile-backdrop').waitFor({state:'hidden'});
   await chooseNamedProfile(page,0,'ДС','violet');await chooseNamedProfile(page,1,'ПА','green');
   await page.locator('#team-b').click();assert.equal(await page.locator('#profile-list button').filter({hasText:'ДС'}).isDisabled(),true);
   await page.locator('#profile-create-open').click();await page.locator('#profile-name').fill(' дс ');await page.locator('#profile-create-save').click();
   assert.match(await page.locator('#profile-panel-error').textContent(),/уже есть/);
   await page.locator('#profile-name').fill('😀'.repeat(25));await page.locator('#profile-create-save').click();assert.match(await page.locator('#profile-panel-error').textContent(),/24/);
   await page.locator('#profile-close').click();assert.equal((await store(page)).profiles.length,2);
   await approxParty(page);
   assert.deepEqual(await page.evaluate(()=>[0,1].map(i=>profileColorForMatch(game,i))),['#af98ff','#a8ef9b']);
   const colors=await page.locator('.match-team .team-spot').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).backgroundColor));
   assert.deepEqual(colors,['rgb(175, 152, 255)','rgb(168, 239, 155)']);
   await page.locator('[data-action="roll"]').click();await page.locator('[data-action="reveal-approx"]').click();
   if(width===390)await page.screenshot({path:'artifacts/quip-profiles/active-colors.png',animations:'disabled'});
   await page.locator('[data-action="award-both"]').click();await answer(page,'none');
   assert.equal(await page.locator('#scene-results').isVisible(),true);
   const result=await store(page);assert.equal(result.recent.length,1);assert.equal(result.totals[result.profiles[0].id].draws,1);
   await page.reload({waitUntil:'load'});assert.deepEqual(await store(page),result,'reload cannot count results twice');
   await page.locator('#statistics-menu').click();assert.match(await page.locator('#statistics-metrics').textContent(),/1/);
   if(width===390)await page.screenshot({path:'artifacts/quip-profiles/statistics.png',animations:'disabled'});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await page.locator('#statistics-profile').click();await page.locator('#profile-create-open').click();await page.locator('#profile-name').fill('Третий');await page.locator('[data-profile-color="orange"]').click();await page.locator('#profile-create-save').click();
   assert.match(await page.locator('#statistics-profile').textContent(),/Третий/);
   await page.goBack();await page.locator('#scene-home').waitFor({state:'visible'});
   await setup(page);await chooseNamedProfile(page,0,'Третий');await chooseNamedProfile(page,1,'ДС');await chooseNamedProfile(page,0,'ПА');
   assert.match(await page.locator('#team-a').textContent(),/ПА/);assert.match(await page.locator('#team-b').textContent(),/ДС/);
   await startFromSetup(page);assert.deepEqual(await page.evaluate(()=>game.profileMatch.participants.map(p=>p.color)),['green','violet']);
   await page.locator('#exit-game').click();await page.reload({waitUntil:'load'});await setup(page);
   assert.match(await page.locator('#team-a').textContent(),/ПА/);assert.match(await page.locator('#team-b').textContent(),/ДС/);
   await page.evaluate(async()=>{await navigator.serviceWorker.ready});await context.setOffline(true);await page.reload({waitUntil:'load'});
   await page.locator('#continue-game').click();assert.deepEqual(await page.evaluate(()=>game.profileMatch.participants.map(p=>p.color)),['green','violet']);
   await page.locator('#exit-game').click();await page.locator('#statistics-menu').click();assert.equal((await store(page)).recent.length,1);
   if(width===320){
    await context.setOffline(false);await page.locator('#statistics-back').click();await setup(page);
    await chooseNamedProfile(page,0,'Я'.repeat(24),'pink');await startFromSetup(page);await page.evaluate(()=>{game.dice=false});
    await answer(page,'a');await answer(page,'none');
    assert.match(await page.locator('.match-finished').textContent(),/Я{24}/);
    assert.equal(await page.locator('.match-finished').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true,'Long winner name must wrap completely');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   }
   assert.deepEqual(errors,[]);await context.close();console.log('profiles UI / offline / geometry',width,height,'PASS');
  }
  // A failed final aggregate write keeps the actual completed match available.
  {
   const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();await page.goto(URL);await setup(page);
   await chooseNamedProfile(page,0,'ДС');await chooseNamedProfile(page,1,'ПА');await approxParty(page);await answer(page,'a');
   await page.evaluate(()=>{const write=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='kvip-player-profiles:v1')throw Error('fixture quota');return Reflect.apply(write,this,arguments);};});
   await answer(page,'none');assert.equal((await store(page)).recent.length,0);
   assert.match(await page.locator('#results-content').textContent(),/ПОВТОРИТЬ ЗАПИСЬ/);
   await page.locator('[data-action="menu"]').click();assert.equal(await page.locator('#scene-results').isVisible(),true);
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('iskra-party:v1')).game.phase),'results');
   await page.reload({waitUntil:'load'});const result=await store(page);assert.equal(result.recent.length,1);
   await page.reload({waitUntil:'load'});assert.deepEqual(await store(page),result);await context.close();console.log('quota / reload retry PASS');
  }

   // Browser acceptance: shared decision survives reload and is counted once.
   {
    const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));await page.goto(URL);
    await setup(page);await chooseNamedProfile(page,0,'ДС');await chooseNamedProfile(page,1,'ПА');
    await startFromSetup(page);
    await page.evaluate(()=>{
      delete game.riskPolicyVersion;delete game.riskPlannerState;delete game.resultReviewVersion;delete game.reviewRevision;delete game.reviewConfirmed;
      game.finishType='score';game.targetScore=15;game.roundIndex=30;game.scores=[15,15];
      game.history=Array.from({length:30},(_,i)=>({
        mode:'approx',setterIndex:(i+(game.startingTeamIndex??0))%2,assignedIndices:[0,1],
        deltas:i<15?[1,1]:[0,0],recipients:i<15?[0,1]:[],
        sharedAward:i<15,recipientNames:i<15?game.teams.slice():[],
        word:'Пример',answer:'42',unit:''
      }));
      game.phase='ready';beginTiebreak();persist();render();
    });
    assert.equal(await page.locator('[data-action="tiebreak-reveal"]').count(),1);
    assert.equal(await page.locator('.approx-answer').count(),0);
    const first=await page.evaluate(()=>game.tiebreak.question.id);
    await page.locator('[data-action="tiebreak-reveal"]').click();
    await page.locator('[data-action="tiebreak-same"]').click();
    assert.notEqual(await page.evaluate(()=>game.tiebreak.question.id),first);
    await page.reload({waitUntil:'load'});await page.locator('#continue-game').click();
    assert.equal(await page.locator('[data-action="tiebreak-reveal"]').count(),1);
    await page.locator('[data-action="tiebreak-reveal"]').click();
    await page.locator('[data-action="tiebreak-a"]').click();
    assert.equal(await page.locator('#scene-results').isVisible(),true);
    const state=await store(page),p0=state.profiles[0].id;
    assert.equal(state.totals[p0].tiebreakWins,1);
    assert.equal(state.totals[p0].turns,30);
    await page.reload({waitUntil:'load'});assert.deepEqual(await store(page),state);
    assert.deepEqual(errors,[]);await context.close();console.log('shared tiebreak UI / reload / stats PASS');
   }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
