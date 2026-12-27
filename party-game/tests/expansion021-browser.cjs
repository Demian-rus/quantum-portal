'use strict';
// Real first launch, filtering, in-round timer, stored game and rematch.
// Save PNGs of the actual DOM and geometry; no OS input or remote URL.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core'),{provisionProfiles}=require('./profile-fixtures.cjs');
const team=require('./team-game-browser.cjs'),{settled}=require('./task024-fixtures.cjs');
const URL=process.env.QUIP_TEST_URL||'http://127.0.0.1:8765/party-game/',dir=process.env.QUIP_EVIDENCE_DIR||'artifacts/quip-expansion021';
const sizes=[[320,568],[360,800],[390,844],[412,915],[430,932],[844,390]];
(async()=>{
 fs.mkdirSync(dir,{recursive:true});const metrics=[],browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox'],headless:true});
 try{for(const [width,height]of sizes){const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'}),p=await context.newPage(),errors=[];p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(String(e)));
  const shoot=async label=>{await settled(p);await p.screenshot({path:path.join(dir,width+'x'+height+'-'+label+'.png')});};
  try{
   const t=Date.now();await p.goto(URL);await p.evaluate(()=>QuipTeams.whenReady());await provisionProfiles(p);const t1=Date.now();
   await p.locator('#new-game-menu').click();await settled(p);
   const points=await p.locator('#standard-game,#new-year-game,#thematic-game').evaluateAll(ns=>ns.map(n=>{const r=n.getBoundingClientRect();return {id:n.id,w:r.width,h:r.height,y:r.top,bottom:r.bottom,x:r.x,right:r.right,text:n.innerText};}));
   assert.deepEqual(points.map(r=>r.id),['standard-game','new-year-game','thematic-game']);assert(points.every(r=>r.w>=44&&r.h>=44&&r.x>=0&&r.right<=width+1),'hit width '+width);const clip=await p.locator('#wizard-scroll').boundingBox();
   assert(points.every(r=>r.y>=clip.y-1&&r.bottom<=clip.y+clip.height+1),'source choices offscreen '+width+' '+JSON.stringify([points,clip]));
   await shoot('01-sources');const t2=Date.now();
   await p.locator('#thematic-game').click();await p.locator('#collection-search').waitFor();
   await shoot('02-library');const search=p.locator('#collection-search');
   await search.fill('неттакогослованавсейземле');assert(await p.locator('#collection-empty').isVisible());await shoot('02a-empty-search');
   await search.fill('Новый год');await p.locator('[data-theme="cx-new-year"]').click();await search.fill('Кухня');await p.locator('[data-theme="cx-kitchen"]').click();
   await shoot('02b-selected-search');await search.fill('');const expected=await p.evaluate(()=>QuipExpansion08.selectionInfo(QuipExpansion08.compose(['cx-new-year','cx-kitchen'])).union.size);assert((await p.locator('#mix-total').innerText()).replace(/[^0-9]/g,'').includes(String(expected)));
   // Only the visible UI is driven. Android/browser Back dismisses the top layer,
   // not the picker. Hiding every row with a filter must never lose membership.
   if(width===390){
    await p.locator('#mix-manage').click();const sheet=p.locator('#mix-manager');assert(await sheet.isVisible());
    await p.locator('[data-priority="cx-kitchen"]').click();assert.equal(await p.locator('[data-priority="cx-kitchen"]').getAttribute('aria-pressed'),'true');
    await p.locator('[data-priority="cx-kitchen"]').click();assert.equal(await p.locator('[data-priority="cx-kitchen"]').getAttribute('aria-pressed'),'false');
    await p.goBack();assert(!await sheet.isVisible());assert(await search.isVisible());assert.equal(await p.locator('#mix-manage').evaluate(n=>n===document.activeElement),true);
    await search.fill('никакогорезультата');assert(await p.locator('#collection-empty').isVisible());assert(!await p.locator('#wizard-next').isDisabled());
    await p.locator('#collection-empty button').click();assert.equal(await search.inputValue(),'');assert.equal(await p.locator('#theme-list [aria-pressed="true"]').count(),2);
   }
   await p.locator('#mix-quick').click();assert.equal(await p.locator('#mix-preset-sheet [data-preset]').count(),7);await p.locator('[data-preset="0"]').click();await shoot('02c-preset');await p.locator('#mix-manage').click();await p.locator('#mix-clear').click();await p.locator('#mix-manager .qux-done').click();assert.equal(await p.locator('#wizard-next').isDisabled(),true);await shoot('02d-cleared');
   await search.fill('Новый год');await p.locator('[data-theme="cx-new-year"]').click();await search.fill('Кухня');await p.locator('[data-theme="cx-kitchen"]').click();await search.fill('');
   await p.locator('#mix-manage').click();const star=p.locator('[data-priority="cx-new-year"]');await star.click();assert.equal(await star.getAttribute('aria-pressed'),'true');assert.match(await star.locator('..').innerText(),/Новый год[\s\S]*Основная/);await shoot('02e-priority');await p.locator('#mix-manager .qux-done').click();await p.locator('#wizard-next').click();assert((await p.evaluate(()=>options.contentPack.id)).endsWith('~cx-new-year'));
   await p.locator('[data-wizard-step="4"]').click();assert((await p.locator('#wizard-summary').innerText()).includes('Кухня'));assert.match(await p.locator('#mix-summary-priority').innerText(),/Основная тема[\s\S]*Новый год/);await shoot('03-mixed-summary');
   await p.locator('[data-wizard-step="1"]').click();await p.locator('#new-year-game').click();assert.equal(await p.evaluate(()=>options.contentPack.id),'cx-new-year');
   await p.locator('[data-wizard-step="3"]').click();await p.locator('#collection-mode-note').waitFor({state:'attached'});assert((await p.locator('#collection-mode-note').innerText()).includes('Данетки'));await shoot('03b-rules');
   // Configure the real wizard, render an ordinary holiday match, open a card and run the clock.
   await p.locator('[data-setting="difficulty"] [data-value="easy"]:visible').click();await p.locator('#finish-rounds').check();await team.range(p,'custom-rounds',4);
   if(!await p.locator('#wizard-extra').evaluate(n=>n.open))await p.locator('#wizard-extra > summary').click();await p.locator('#toggle-risk').uncheck();await p.locator('#toggle-complications').uncheck();
   const wanted=p.locator('#mode-toggles input[value="talk"]');if(!await wanted.isChecked())await wanted.locator('..').click();
   for(const input of await p.locator('#mode-toggles input').all())if(await input.inputValue()!=='talk'&&await input.isChecked())await input.locator('..').click();
   const blocked=await p.locator('#mode-toggles input:disabled').evaluateAll(ns=>ns.map(n=>n.value));for(const m of ['sing','approx','yesno'])assert(blocked.includes(m),m+' shown as supported');
   await p.locator('[data-wizard-step="4"]').click();assert((await p.locator('#wizard-summary').innerText()).includes('Новый год'));await shoot('04-newyear-summary');
   const start=Date.now();await team.click(p,'#start-game');await p.waitForFunction(()=>activeScene==='game');const startMs=Date.now()-start,matchId=await p.evaluate(()=>game.matchId);
   assert.equal(await p.evaluate(()=>game.contentPack.pack.id),'cx-new-year');await shoot('05-handoff');
   for(let i=0;i<4;i++){await team.select(p);let id=await p.evaluate(()=>game.current.cardId);if(i===0){await team.click(p,'[data-action="toggle-word"]');await team.click(p,'[data-action="replace-word"]');const replacement=await p.evaluate(()=>game.current.cardId);assert.notEqual(replacement,id);id=replacement;}assert(await p.evaluate(id=>QUIP_EXPANSION_V8.collections.find(c=>c.id==='cx-new-year').ids.includes(id),id));
    const box=()=>p.locator('.challenge-card').boundingBox();await settled(p);const hidden=await box();await team.click(p,'[data-action="toggle-word"]');await settled(p);assert.deepEqual(await box(),hidden,'card movement on reveal');
    if(i===0)await shoot('06-revealed');await team.click(p,'button[data-action="start-timer"]');await p.waitForFunction(()=>game.phase==='play');await settled(p);assert.deepEqual(await box(),hidden,'card movement on timer');
    if(i===0){await shoot('07-timer');await team.click(p,'#timer-pause-control');await team.click(p,'#exit-game');await p.reload();await team.click(p,'#continue-game');assert.equal(await p.evaluate(()=>game.current.cardId),id);assert.equal(await p.evaluate(()=>game.current.paused),true);await team.click(p,'#timer-pause-control');}
    if(i===1){await p.evaluate(()=>finishTimer('timeout'));await shoot('07b-timeout');await team.click(p,'[data-action="yes"]');}else await team.click(p,'[data-action="correct-now"]');
   }
   await team.click(p,'[data-action="confirm-results"]');await shoot('08-results');await team.click(p,'[data-action="again"]');
   assert.notEqual(await p.evaluate(()=>game.matchId),matchId);assert.equal(await p.evaluate(()=>game.contentPack.pack.id),'cx-new-year');await shoot('09-rematch');
   // The next new match must be able to switch back to standard explicitly.
   await team.click(p,'#exit-game');await p.locator('#new-game-menu').click();await p.locator('#standard-game').click();assert.equal(await p.evaluate(()=>options.contentPack.id),'general');
   assert.deepEqual(errors,[]);metrics.push({width,height,firstLoadMs:t1-t,wizardAndScreenshotMs:t2-t1,startMs,choices:points});
  }catch(e){await p.screenshot({path:path.join(dir,width+'x'+height+'-failure.png')});throw e;}finally{await context.close();}
 }
 // Teams share a phone: inspect a real Secret handoff and the exact durable
 // paused snapshot, then exercise the separate three-card Blitz queue.
 const {provisionTeamProfiles,chooseTeamProfiles}=require('./team-profile-fixtures.cjs');
 for(const [width,height]of sizes)for(const mode of ['secret','blitz']){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'}),p=await ctx.newPage();p.setDefaultTimeout(7500);
  try{
   await p.goto(URL);await p.evaluate(()=>QuipTeams.whenReady());await provisionTeamProfiles(p,team.names);
   await p.locator('#new-game-menu').click();await p.locator('#new-year-game').click();await p.locator('#wizard-format-teams').click();await chooseTeamProfiles(p,team.names);
   await team.config(p,{mode,rounds:4,difficulty:'easy',complications:true,risk:true});await team.click(p,'#start-game');
   await p.waitForFunction(()=>activeScene==='game');assert.equal(await p.evaluate(()=>game.contentPack.pack.id),'cx-new-year');
   await team.select(p);const current=await p.evaluate(()=>({mode:game.current.modeId,ids:game.current.blitzCardIds||[game.current.cardId],word:game.current.word}));
   assert.equal(current.mode,mode);assert(await p.evaluate(ids=>ids.every(id=>QUIP_EXPANSION_V8.collections.find(x=>x.id==='cx-new-year').ids.includes(id)),current.ids));
   assert(!(await p.locator('#play-content').innerText()).includes(current.word),'first handoff showed the hidden word');await settled(p);await p.screenshot({path:path.join(dir,width+'x'+height+'-team-'+mode+'-hidden.png')});
   await team.begin(p);await settled(p);await p.screenshot({path:path.join(dir,width+'x'+height+'-team-'+mode+'-round.png')});await team.click(p,'#timer-pause-control');const saved=await team.raw(p);await team.click(p,'#exit-game');await p.reload();await team.click(p,'#continue-teams');assert.equal(await team.raw(p),saved);assert(await p.evaluate(()=>game.current.paused));
   if(mode==='secret'){await settled(p);assert.equal(await p.locator('.challenge-card').getAttribute('aria-pressed'),'false');assert(!(await p.locator('.challenge-card').innerText()).includes(current.word));await p.screenshot({path:path.join(dir,width+'x'+height+'-team-secret-return.png')});}
   await team.click(p,'#timer-pause-control');if(mode==='blitz'){await team.click(p,'[data-action="blitz-skip"]');for(let n=0;n<3;n++)await team.click(p,'[data-action="blitz-correct"]');await team.click(p,'[data-action="yes"]');}else await team.click(p,'[data-action="correct-now"]');
   assert.equal(await p.evaluate(()=>game.roundIndex),1);assert.equal(await p.evaluate(()=>QuipTeamsEngine.validateRecord(QuipTeams.record())),true);
  }finally{await ctx.close();}
 }
 }finally{await browser.close();fs.writeFileSync(path.join(dir,'measurements.json'),JSON.stringify(metrics,null,2));}console.log(JSON.stringify({success:true,viewports:metrics.map(m=>[m.width,m.height]),files:fs.readdirSync(dir).filter(s=>s.endsWith('.png')).length}));
})().catch(err=>{console.error(err);process.exitCode=1;});
