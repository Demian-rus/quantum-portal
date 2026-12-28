'use strict';
const {setupStep,setupRules,setupPlayers,startFromSetup,setupBack,setupFold,modeCenter,closeModeCenter}=require('./wizard-ui.cjs');
const {provisionProfiles,historicalRuntimeFiles}=require('./profile-fixtures.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const BASELINE='007abb864aa727fcdf4249662af732df819bf73b';
const ART='artifacts/quip-mobile-layout/task013b-';
const LONG='Не рисуй горизонтальные и вертикальные линии. Рисуй только изогнутые линии, сохраняя понятность рисунка. '.repeat(4)+'Конец условия.';
const ledger=new Map(require('../content/editorial/music-theme-review.json').concat(require('./_contracts/song-languages.json'),require('../content/ge01/special/songs-evidence.json')).map(row=>[row.id,row.language]));
async function settle(page){await page.locator('#scene-game').evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished.catch(()=>{}))));await page.evaluate(()=>document.fonts.ready)}
async function setup(page){await page.locator('#new-game-menu').click();await page.locator('#standard-game').click()}
// Compare the card in its game surface even when an exceptional historical
// condition requires scrolling that whole surface.
const cardBox=page=>page.locator('.round-fixed-card').evaluate(el=>{const b=el.getBoundingClientRect();return{x:b.x,y:b.y+document.getElementById('play-content').scrollTop,width:b.width,height:b.height};});
function sameBox(a,b,label){for(const k of ['x','y','width','height'])assert.ok(Math.abs(a[k]-b[k])<=2,label+': '+JSON.stringify({a,b}))}
async function fullCondition(page,expected){
 const area=page.locator('.round-condition'),outer=page.locator('#play-content');
 assert.equal(await area.textContent(),'УСЛОЖНЕНИЕ: '+expected);
 // Preserve unknown saved wording in full. Keyboard-scroll the game surface;
 // the condition and its own row must never gain a nested scroll region.
 await outer.focus();await outer.press('Home');
 const first=await area.evaluate(el=>{const node=el.querySelector('strong').firstChild,r=document.createRange();r.setStart(node,0);r.setEnd(node,1);const b=r.getBoundingClientRect(),p=document.getElementById('play-content').getBoundingClientRect();return{top:b.top,bottom:b.bottom,parentTop:p.top,parentBottom:p.bottom}});
 assert.ok(first.top>=first.parentTop-1&&first.bottom<=first.parentBottom+1,'Condition beginning is inaccessible: '+JSON.stringify(first));
 await outer.press('End');
 await page.waitForFunction(()=>{const e=document.getElementById('play-content');return e.scrollTop+e.clientHeight>=e.scrollHeight-2});
 const g=await page.evaluate(()=>{
  const condition=document.querySelector('.round-condition'),parent=document.getElementById('play-content'),node=condition.querySelector('strong').firstChild;
  const range=document.createRange();range.setStart(node,node.length-1);range.setEnd(node,node.length);
  const tail=range.getBoundingClientRect(),p=parent.getBoundingClientRect();
  return {overflow:getComputedStyle(parent).overflowY,bar:getComputedStyle(parent).scrollbarWidth,
   nestedScroll:(()=>{const slot=condition.parentElement;slot.scrollTop=100;return slot.scrollTop;})(),innerOverflow:getComputedStyle(condition).overflowY,innerClient:condition.clientHeight,innerScroll:condition.scrollHeight,
   tail:{top:tail.top,bottom:tail.bottom},parent:{top:p.top,bottom:p.bottom},scroll:parent.scrollTop,total:parent.scrollHeight,client:parent.clientHeight,
   document:{w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight},w:innerWidth,h:innerHeight};
 });
 if(g.total>g.client+1)assert.equal(g.overflow,'auto','Exceptional saved text must remain reachable');else assert.equal(g.scroll,0,'Fitting text must be visible together');assert.equal(g.nestedScroll,0,'Condition row must not scroll');assert.equal(g.innerOverflow,'visible');assert.ok(g.innerScroll<=g.innerClient+1);
 assert.ok(g.tail.top>=g.parent.top-1&&g.tail.bottom<=g.parent.bottom+1,'Condition ending is inaccessible: '+JSON.stringify(g));
 assert.ok(g.document.w<=g.w+1&&g.document.h<=g.h+1,'Document overflow instead of the existing game surface');
 for(const button of await page.locator('.round-bottom button').all()){await button.scrollIntoViewIfNeeded();const box=await button.boundingBox();assert(box&&box.y>=0&&box.y+box.height<=g.h+1,'Every original action remains reachable');}
 await outer.press('Home');return g;
}
async function upgrade(browser,url){
 const {execFileSync}=require('node:child_process'),root=path.resolve(__dirname,'../..');
 const git=args=>execFileSync('git',args,{cwd:root,timeout:30000,maxBuffer:4*1024*1024,stdio:['ignore','pipe','pipe']});
 try{git(['cat-file','-e',BASELINE+'^{commit}'])}catch{git(['fetch','--depth=1','origin',BASELINE])}
 const files=historicalRuntimeFiles(git,BASELINE,['sw.js','index.html','style.css','app.js','setup-controls.js','setup-view.js','session-restoration.js','content-packs.js','modifiers-v2.js','round-selection.js','round-views.js','round-presentation.js','timer-view.js']);
 const current=new Map(files.map(name=>[name,fs.readFileSync(path.join(root,'party-game',name))]));
 const previous=new Map(files.map(name=>[name,git(['show',BASELINE+':party-game/'+name])]));
 const cache=s=>s.toString().match(/const CACHE='([^']+)'/)[1],oldCache=cache(previous.get('sw.js')),newCache=cache(current.get('sw.js'));
 const write=sources=>{for(const [name,source]of sources)fs.writeFileSync(path.join(root,'party-game',name),source)};
 const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  write(previous);for(const name of files)fs.utimesSync(path.join(root,'party-game',name),new Date('2026-01-01'),new Date('2026-01-01'));
  await page.goto(url,{waitUntil:'load'});await provisionProfiles(page);await page.evaluate(async()=>{await navigator.serviceWorker.ready});await page.waitForFunction(()=>navigator.serviceWorker.controller);
  await page.evaluate(()=>{
   soundOn=false;chooseStartingTeam=()=>0;Object.assign(options,{modes:['draw','sing','secret'],difficulty:'mixed',dice:false,complications:true,riskRounds:false});
   newGame();pickMode=()=>getMode('secret');let values=[.999999,.999999,0];Math.random=()=>values.length?values.shift():.999999;
   roll();toggleWord();startTimer();pauseTimer();game.dice=true;options.dice=true;persist();
  });
  assert.equal(await page.evaluate(()=>game.current.difficulty),'easy');assert.equal(await page.evaluate(()=>game.current.methodId),'draw');assert.equal(await page.evaluate(()=>game.current.paused),true);
  await page.reload({waitUntil:'load'});await page.locator('#continue-game').click();
  const snapshot=await page.evaluate(()=>({raw:localStorage.getItem(STORAGE_KEY),game:JSON.stringify(game),memory:JSON.stringify(taskMemory),options:JSON.stringify(options)}));
  await page.evaluate(condition=>{game.phase='task';game.current.visible=false;game.current.complication=condition;render()},LONG);await settle(page);
  const before=await page.locator('.mode-rule').evaluate(el=>({client:el.clientHeight,scroll:el.scrollHeight,bar:getComputedStyle(el).scrollbarWidth,overflow:getComputedStyle(el).overflowY}));
  assert.equal(before.overflow,'auto');assert.ok(before.scroll>before.client,'The baseline must reproduce nested overflow');
  await page.screenshot({path:ART+'condition-before.png'});
  await page.evaluate(saved=>{game=JSON.parse(saved);render()},snapshot.game);
  assert.equal(await page.evaluate(()=>localStorage.getItem(STORAGE_KEY)),snapshot.raw);
  write(current);
  await page.evaluate(async()=>{
   const changed=new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
   await navigator.serviceWorker.register('./sw.js?qa-task013b-upgrade',{scope:'./',updateViaCache:'none'});
   if(!navigator.serviceWorker.controller?.scriptURL.includes('qa-task013b-upgrade'))await Promise.race([changed,new Promise((_,reject)=>setTimeout(()=>reject(Error('v72 update timed out')),15000))]);
  });
  await page.waitForFunction(async({oldCache,newCache})=>await caches.has(newCache)&&!await caches.has(oldCache),{oldCache,newCache});
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated');
  const required=['./index.html',...Array.from(current.get('index.html').toString().matchAll(/(?:href|src)="(\.\/[^"?]+\.(?:css|js)\?v=\d+)"/g),m=>m[1])];
  const cacheProof=await page.evaluate(async({name,required})=>{const cache=await caches.open(name),missing=[];for(const ref of required)if(!await cache.match(ref))missing.push(ref);return {name,controller:navigator.serviceWorker.controller?.scriptURL,state:navigator.serviceWorker.controller?.state,entries:(await cache.keys()).length,required:required.length,missing};},{name:newCache,required});
  assert.equal(cacheProof.state,'activated');assert.deepEqual(cacheProof.missing,[],'Every real HTML/CSS/JS must be cached before network loss');console.log('TASK013_CACHE_PROOF '+JSON.stringify(cacheProof));
  await context.setOffline(true);await page.reload({waitUntil:'load'});await page.locator('#continue-game').click();
  assert.equal(await page.evaluate(()=>JSON.stringify(game)),snapshot.game);assert.equal(await page.evaluate(()=>JSON.stringify(taskMemory)),snapshot.memory);
  assert.deepEqual(await page.evaluate(()=>options),JSON.parse(snapshot.options));assert.equal(await page.evaluate(()=>localStorage.getItem(STORAGE_KEY)),snapshot.raw);
  assert.equal(await page.evaluate(()=>game.timerPolicyVersion),undefined);assert.equal(await page.evaluate(()=>game.songLanguagePolicyVersion),1);
  assert.equal(await page.evaluate(()=>getPromptPool('songs','hard','secret').length),await page.evaluate(()=>getPackCardPool(game.contentPack,'songs','hard').length));
  assert.equal(await page.locator('[data-action="resume"]').count(),1);
  const remaining=await page.evaluate(()=>game.current.remainingMs);await page.locator('[data-action="resume"]').click();
  assert.equal(await page.evaluate(()=>game.current.paused),false);assert.ok(Math.abs(await page.evaluate(()=>game.current.deadline-Date.now())-remaining)<1500);
  await page.evaluate(condition=>{game.phase='task';game.current.visible=false;game.current.complication=condition;render()},LONG);await settle(page);
  const after=await fullCondition(page,LONG);await page.locator('.round-top,.round-condition-slot,.round-condition').evaluateAll(elements=>elements.forEach(el=>el.scrollTop=0));
  await page.screenshot({path:ART+'condition-after.png'});
  assert.deepEqual(errors,[]);console.log('TASK013 B v71 → v72 offline update PASS: paused Mixed / song V1 / exact RAW game options history / usable resume',JSON.stringify({before,after}));
 }finally{write(current);await context.close()}
}
async function settingsOrder(page){
 const g=await page.evaluate(()=>{
  const el=selector=>document.querySelector(selector),before=(a,b)=>Boolean(el(a).compareDocumentPosition(el(b))&Node.DOCUMENT_POSITION_FOLLOWING);
  return {order:[before('#finish-score-settings','#base-duration'),before('#base-duration','#wizard-mode-settings'),before('#wizard-mode-settings','#mode-toggles'),before('#mode-toggles','.extra-rules'),before('.extra-rules','#content-toggles')],
   ids:['toggle-risk','toggle-complications','modifier-chance'].map(id=>document.querySelectorAll('#'+id).length),
   grouped:['toggle-risk','toggle-complications','modifier-chance'].every(id=>el('.extra-rules').contains(document.getElementById(id))),
   page:{w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight},w:innerWidth,h:innerHeight};
 });
 assert.deepEqual(g.order,[true,true,true,true,true]);assert.deepEqual(g.ids,[1,1,1]);assert.equal(g.grouped,true);assert.ok(g.page.w<=g.w+1&&g.page.h<=g.h+1);
}
async function languageSources(page,languages){
 await modeCenter(page,'sing');
 for(const lang of languages){const b=page.locator('[data-song-language="'+lang+'"]');if(await b.getAttribute('aria-pressed')!=='true')await b.click()}
 for(const lang of ['ru','en'].filter(v=>!languages.includes(v))){const b=page.locator('[data-song-language="'+lang+'"]');if(await b.getAttribute('aria-pressed')==='true')await b.click()}
 await closeModeCenter(page);
}
async function ui(browser,url,width,height){
 const context=await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(url,{waitUntil:'load'});await provisionProfiles(page);await setup(page);await setupStep(page,3);await page.locator('.choices[data-setting="difficulty"] [data-value="hard"]').click();await setupRules(page);
  await settingsOrder(page);
  await setupFold(page,'mode-settings');await setupFold(page,'content-settings');await settingsOrder(page);
  await page.locator('#toggle-risk').uncheck();assert.equal(await page.evaluate(()=>options.riskRounds),false);
  await page.locator('#toggle-complications').uncheck();assert.equal(await page.locator('#modifier-chance-settings').isVisible(),false);
  await page.locator('#toggle-complications').check();await page.locator('#modifier-chance').evaluate(el=>{el.value='35';el.dispatchEvent(new Event('input',{bubbles:true}))});assert.equal(await page.evaluate(()=>options.modifierChance),35);
  if(width===390){await page.locator('.extra-rules').scrollIntoViewIfNeeded();await page.screenshot({path:ART+'settings-after.png'})}
  const inputs=page.locator('#mode-toggles input');
  if(!await page.locator('#mode-toggles input[value="secret"]').isChecked())await page.locator('#mode-toggles label:has(input[value="secret"])').click();
  for(let i=0;i<await inputs.count();i++){const input=inputs.nth(i),value=await input.getAttribute('value');if(value!=='secret'&&await input.isChecked())await page.locator('#mode-toggles label:has(input[value="'+value+'"])').click()}
  assert.deepEqual(await page.evaluate(()=>options.modes),['secret']);
  for(const languages of [['ru'],['en'],['ru','en']]){
   if(!await page.locator('[data-wizard-page="3"]').isVisible()){await setup(page);await setupRules(page)}
   if(!await page.locator('#mode-toggles').isVisible())await setupFold(page,'mode-settings');
   await languageSources(page,languages);await setupPlayers(page);
   await page.evaluate(()=>{soundOn=false;Math.random=()=>.999999});await startFromSetup(page);
   assert.equal(await page.locator('.ready-content .game-eyebrow').count(),0);assert.equal(await page.locator('#round-now').textContent(),'1');assert.match(await page.locator('#match-center-label').textContent(),/ЦЕЛЬ/);
   await page.locator('[data-action="roll"]').click();await page.locator('.is-task').waitFor();
   const selected=await page.evaluate(()=>({mode:game.current.modeId,method:game.current.methodId,policy:game.songLanguagePolicyVersion,languages:game.songLanguages,card:(editorialSelection(game.contentPack)?editorialPool(game,game.current.modeId,game.current.difficulty,game.current.modeId==='secret'?'sing':null):getPackCardPool(game.contentPack,'songs',game.current.difficulty)).find(row=>row.text===game.current.word).id}));
   assert.equal(selected.mode,'secret');assert.equal(selected.method,'sing');assert.equal(selected.policy,2);assert.deepEqual(selected.languages,languages);assert.ok(languages.includes(ledger.get(selected.card)));
   await page.locator('.challenge-card[data-action="toggle-word"]').click();assert.equal(await page.locator('[data-action="start-timer"]').count(),0);
   await page.locator('#active-timer').waitFor();assert.equal(await page.locator('[data-action="pause"]').count(),0);
   const snapshot=await page.evaluate(()=>({current:JSON.stringify(game.current),raw:localStorage.getItem(STORAGE_KEY)}));
   await page.evaluate(()=>pauseTimer());assert.equal(await page.evaluate(()=>game.current.paused),false);
   await page.evaluate(async()=>{await navigator.serviceWorker.ready});await page.waitForFunction(()=>navigator.serviceWorker.controller);
   await context.setOffline(true);await page.reload({waitUntil:'load'});await page.locator('#continue-game').click();
   assert.equal(await page.evaluate(()=>JSON.stringify(game.current)),snapshot.current);assert.equal(await page.evaluate(()=>localStorage.getItem(STORAGE_KEY)),snapshot.raw);
   await context.setOffline(false);await page.locator('#exit-game').click();
  }
  // The current condition remains available through reveal and timer start, without moving the word card.
  await setup(page);await page.evaluate(condition=>{
   Object.assign(options,{modes:['draw','secret'],difficulty:'easy',dice:false,complications:true});newGame();game.modifierSelectionVersion=2;game.modifierCatalogVersion=2;delete game.modifierSettings;const originalPick=pickMode;pickMode=()=>getMode('secret');try{roll()}finally{pickMode=originalPick}
   game.current.complication=condition;game.current.risk=true;render();
  },LONG);await settle(page);
  const fixed=await cardBox(page);const conditionGeometry=await fullCondition(page,LONG);sameBox(await cardBox(page),fixed,'Scrolling moved card');
  if(width===320){await page.locator('.round-top,.round-condition-slot,.round-condition').evaluateAll(elements=>elements.forEach(el=>el.scrollTop=0));await page.screenshot({path:ART+'narrow-condition-after.png'})}
  await page.locator('.challenge-card[data-action="toggle-word"]').click();await fullCondition(page,LONG);sameBox(await cardBox(page),fixed,'Reveal moved card');
  await page.locator('button[data-action="start-timer"]').click();await fullCondition(page,LONG);sameBox(await cardBox(page),fixed,'Timer moved card');
  await page.locator('#exit-game').click();await setup(page);
  await setupStep(page,3);await page.locator('.choices[data-setting="difficulty"] [data-value="mixed"]').click();
  await page.evaluate(()=>{
   Object.assign(options,{modes:['mime'],dice:false,complications:false});Math.random=()=>.999999;
   window.__clock=Date.now();Date.now=()=>window.__clock;
   const nativeInterval=window.setInterval;window.setInterval=(fn,...args)=>nativeInterval(()=>{if(!document.hidden)fn()},...args);
  });
  await startFromSetup(page);await page.locator('[data-action="roll"]').click();
  assert.equal(await page.evaluate(()=>game.current.difficulty),'easy');assert.equal(await page.evaluate(()=>game.rulesVersion),6);assert.equal(await page.evaluate(()=>game.current.points),2);
  await settle(page);const mixedBox=await cardBox(page);await page.locator('.challenge-card[data-action="toggle-word"]').click();assert.equal(await page.evaluate(()=>game.phase),'countdown');
  assert.equal(await page.locator('[data-action="start-timer"]').count(),0);sameBox(await cardBox(page),mixedBox,'Countdown moved card');
  const auto=await page.evaluate(()=>game.current.autoStartAt);
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});
  await page.evaluate(start=>window.__clock=start+3500,auto);
  assert.equal(await page.evaluate(()=>game.phase),'countdown');
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))});
  await page.locator('#active-timer').waitFor();const deadline=await page.evaluate(()=>game.current.deadline);
  assert.equal(deadline,auto+await page.evaluate(()=>game.current.seconds*1000));sameBox(await cardBox(page),mixedBox,'Automatic start moved card');
  assert.equal(await page.locator('[data-action="pause"]').count(),0);
  await page.evaluate(()=>{handleAction('pause');handleAction('start-timer');beginAutomaticRound();document.dispatchEvent(new Event('visibilitychange'))});
  assert.equal(await page.evaluate(()=>game.current.deadline),deadline);assert.equal(await page.evaluate(()=>game.current.paused),false);
  const raw=await page.evaluate(()=>localStorage.getItem(STORAGE_KEY));await context.setOffline(true);await page.reload({waitUntil:'load'});await page.locator('#continue-game').click();
  assert.equal(await page.evaluate(()=>game.current.deadline),deadline);assert.equal(await page.evaluate(()=>localStorage.getItem(STORAGE_KEY)),raw);
  assert.deepEqual(errors,[]);console.log('TASK013 B UI PASS',width+'x'+height,'settings order / solo Secret ru en both + offline / full condition / Mixed Easy background + offline',JSON.stringify(conditionGeometry));
 }catch(error){await page.screenshot({path:ART+width+'-failure.png'});throw error}finally{await context.close()}
}
module.exports=async(browser,url)=>{fs.mkdirSync('artifacts/quip-mobile-layout',{recursive:true});await upgrade(browser,url);for(const [w,h]of [[320,568],[390,844]])await ui(browser,url,w,h)};
