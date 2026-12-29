'use strict';
// Smoke the owner-facing path with actual browser controls and the production
// controllers (no mock renderer). Run a static server one directory above party-game.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core'),{provisionProfiles}=require('./profile-fixtures.cjs');
const url=process.env.QUIP_TEST_URL||'http://127.0.0.1:8765/party-game/';
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox'],headless:true});
 const ctx=await browser.newContext({hasTouch:true,viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>errors.push(e.message));
 const settled=()=>p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
 const click=sel=>p.locator(sel).click(),step=n=>click('[data-wizard-step="'+n+'"]'),snap=async id=>{if(process.env.GP_UI_SHOTS){await settled();fs.mkdirSync(process.env.GP_UI_SHOTS,{recursive:true});await p.screenshot({path:path.join(process.env.GP_UI_SHOTS,id+'.png')});}};
 const open=async()=>{await click('#new-game-menu');await click('#standard-game');};
 const expand=async()=>{if(!await p.locator('#wizard-extra').evaluate(e=>e.open))await click('#wizard-extra>summary');};
 try{
  await p.goto(url);await p.evaluate(()=>QuipTeams.whenReady());await provisionProfiles(p);await open();await step(2);
  await click('#wizard-format-teams');
  const gaps=()=>p.evaluate(()=>[0,1].map(t=>document.querySelector('#team-profile-'+t+'-0').getBoundingClientRect().top-document.querySelector('#team-title-'+t).getBoundingClientRect().bottom));
  assert.deepEqual(await gaps(),[10,10],'intentional focus-safe gap in both teams');
  await p.locator('#team-profile-0-0').focus();assert.deepEqual(await gaps(),[10,10]);
  await click('#wizard-format-duel');await step(3);await expand();
  const row=await p.evaluate(()=>{const q=s=>document.querySelector(s),r=s=>q(s).getBoundingClientRect(),c=s=>getComputedStyle(q(s));return {frequency:{background:c('#modifier-chance-settings').backgroundColor,border:c('#modifier-chance-settings').borderTopWidth,left:r('#modifier-chance-settings').left,track:r('#modifier-chance').left},risk:[r('#toggle-risk').top,r('#toggle-risk + span strong').top],conditions:[r('#toggle-complications').top,r('#toggle-complications + span strong').top],details:r('.gp-risk-detail>summary').height}});
  assert.equal(row.frequency.background,'rgba(0, 0, 0, 0)');assert.equal(row.frequency.border,'0px');assert.equal(row.frequency.left,row.frequency.track);assert(Math.abs(row.risk[0]-row.risk[1])<=2);assert(Math.abs(row.conditions[0]-row.conditions[1])<=2);assert(row.details>=44);
  await click('.gp-risk-detail>summary');assert.match(await p.locator('.gp-risk-detail p').innerText(),/Счёт не может стать отрицательным/);await click('.gp-risk-detail>summary');
  await p.locator('#gp-mod-difficulty').selectOption('medium');await p.locator('#gp-mod-double').check();await p.locator('#gp-mod-share').selectOption('35');
  for(const node of await p.locator('[data-gp-group]').all())await node.uncheck();
  await p.locator('#gp-mod-notice').scrollIntoViewIfNeeded();assert.match(await p.locator('#gp-mod-notice').textContent(),/Усложнения выключены/);assert(await p.locator('#gp-mod-reset').isVisible());
  await click('#gp-mod-reset');assert.equal(await p.locator('[data-gp-group]:checked').count(),8);
  await p.locator('#toggle-complications').uncheck();
  assert(await p.locator('#gp-modifier-options').isHidden());assert.equal(await p.locator('#gp-modifier-options').evaluate(e=>e.getClientRects().length),0);assert.match(await p.locator('#gp-mod-enabled-help').textContent(),/Отключены во всех режимах, включая Секретку/);
  const independentRisk=await p.locator('#toggle-risk').isChecked();await p.locator('#toggle-risk').setChecked(!independentRisk);assert(await p.locator('#gp-modifier-options').isHidden());await p.locator('#toggle-risk').setChecked(independentRisk);
  await p.locator('#gp-mod-summary').scrollIntoViewIfNeeded();assert.match(await p.locator('#gp-mod-summary').textContent(),/Выкл/);
  await step(2);await click('#wizard-format-teams');await step(3);assert(!await p.locator('#toggle-complications').isChecked());await step(2);await click('#wizard-format-duel');
  await p.reload();await p.evaluate(()=>QuipTeams.whenReady());await open();await step(3);await expand();
  assert(!await p.locator('#toggle-complications').isChecked());await p.locator('#toggle-complications').check();
  assert.equal(await p.locator('#gp-mod-difficulty').inputValue(),'medium');assert(await p.locator('#gp-mod-double').isChecked());assert.equal(await p.locator('#gp-mod-share').inputValue(),'35');
  await snap('settings');await step(4);await click('[data-qn-extra="advanced"]>details>summary');
  assert.match(await p.locator('[data-qn-extra="advanced"]').innerText(),/35% среди усложнений/);await snap('summary');
  // Force the supported easy guesser lane only. No injected round/DOM: the app
  // creates/persists a real turn; all transitions and verdicts are button taps.
  await p.evaluate(()=>{soundOn=false;Object.assign(options,{modes:['talk'],awardTo:'guesser',dice:false,complications:true,riskRounds:false,difficulty:'easy',modifierChance:100,finishType:'rounds',rounds:4,modifierSettings:{...sanitizeModifierSettings(),groups:['guesser'],difficulty:'easy'}});newGame();game.dice=false;});
  await click('[data-action="roll"]');const word=await p.evaluate(()=>game.current.word);
  const assertPrivate=async()=>{assert.equal(await p.locator('.gp-brief').count(),1);assert.equal(await p.locator('.gp-brief .challenge-card').count(),0);assert(!(await p.locator('#play-content').innerHTML()).includes(word));};
  await assertPrivate();await snap('public-rule');
  await click('#exit-game');await p.reload();await click('#continue-game');await assertPrivate();
  await p.evaluate(()=>{handleAction('toggle-word');startTimer();});assert.equal(await p.evaluate(()=>game.phase),'task');
  await click('[data-action="gp-brief-done"]');const card=p.locator('.challenge-card');await settled();
  assert.match(await card.textContent(),/ОТКРЫТЬ/);assert(!(await card.getAttribute('aria-label')).includes(word));
  await snap('task-hidden');const pos=await card.boundingBox();
  await click('[data-action="toggle-word"]');assert.equal((await card.locator('.challenge-word').textContent()).toLocaleLowerCase('ru'),word.toLocaleLowerCase('ru'));assert.deepEqual(await card.boundingBox(),pos);
  await click('button[data-action="start-timer"]');assert.deepEqual(await card.boundingBox(),pos);await snap('timer');
  const base=await p.evaluate(()=>game.current.basePoints);
  await click('[data-action="base-now"]');assert.equal(await p.evaluate(()=>game.history.at(-1).awarded),base);
  assert.deepEqual(errors,[]);console.log('PASS production controls: off/empty/restore/format/reload, inactive settings retained, final summary, real guesser handover/restore, private DOM and ARIA, stable card bounds, human base-only award.');
 }catch(e){console.error('State:',await p.evaluate(()=>({groups:options.modifierSettings?.groups,checked:[...document.querySelectorAll('[data-gp-group]:checked')].map(n=>n.dataset.gpGroup),notice:$('gp-mod-notice').textContent,master:options.complications,phase:game?.phase,scene:activeScene})),errors);throw e;}finally{await ctx.close();await browser.close();}
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
