'use strict';
// PLAYER CARDS 02 implementation — isolated production browser acceptance.
// Never writes checkout files or seeds game/achievement rows. The v133 upgrade
// uses exact git blobs at a switched HTTP origin. All decisive outcomes use
// production task/review controls; the only fixture writes disable cosmetic dice.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),http=require('node:http'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..'),baseline='8f40cbecc8fef422d62279c1faf6659abc91deb4';
const {chromium,webkit}=require('playwright-core');
const {chooseNamedProfile}=require('./profile-fixtures.cjs');
const {setupRules,setupPlayers,startFromSetup}=require('./wizard-ui.cjs');
const team=require('./team-game-browser.cjs');
const {chooseTeamProfiles}=require('./team-profile-fixtures.cjs');
const names=['ДС','ПА','Мама','Папа'];
const output=process.env.QA_EVIDENCE||path.join(os.tmpdir(),'quip-achievement-acceptance');
const PROFILE='kvip-player-profiles:v1',DUEL='iskra-party:v1';
const mime={'.html':'text/html;charset=utf-8','.js':'application/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2'};
const git=(file)=>execFileSync('git',['show',baseline+':'+file],{cwd:root,maxBuffer:40*1024*1024,stdio:['ignore','pipe','pipe']});
function cacheName(source){return String(source).match(/const CACHE='([^']+)'/)[1];}
async function server(initial){const old=new Map();let ver=initial;
 const cache={old:cacheName(git('party-game/sw.js')),new:cacheName(fs.readFileSync(path.join(root,'party-game/sw.js')))};
 const s=http.createServer((q,r)=>{try{
   const u=new URL(q.url,'http://localhost');let n=decodeURIComponent(u.pathname);if(n==='/party-game/')n+='index.html';
   if(!n.startsWith('/party-game/')||n.includes('..'))throw Error('outside');
   const rel=n.slice(1);let data;
   if(ver==='old'){if(!old.has(rel))old.set(rel,git(rel));data=old.get(rel);}
   else data=fs.readFileSync(path.join(root,rel));
   r.writeHead(200,{'Content-Type':mime[path.extname(n)]||'application/octet-stream','Cache-Control':'no-store'});r.end(data);
 }catch(e){r.writeHead(404);r.end('not found');}});
 await new Promise(r=>s.listen(0,'127.0.0.1',r));return {url:'http://127.0.0.1:'+s.address().port+'/party-game/',cache,switch(){ver='new'},close:()=>new Promise(r=>s.close(r))};
}
const btn=s=>'[data-action="'+s+'"]',pa=(a,v)=>'[data-pa-action="'+a+'"]'+(v===undefined?'':'[data-pa-value="'+v+'"]');
const panel='#profile-achievements-content',dialog='#profile-achievements-dialog';
const click=async(p,s)=>{const target=p.locator(s).filter({visible:true}).first();await target.waitFor({state:'visible'});await target.click();};
const state=p=>p.evaluate(()=>({game:game&&JSON.stringify(game),profile:localStorage.getItem('kvip-player-profiles:v1'),duel:localStorage.getItem('iskra-party:v1'),team:localStorage.getItem(QuipTeamStorage.KEY)}));
const ids=p=>p.evaluate(()=>Object.fromEntries(profileStore.profiles.map(x=>[x.name,x.id])));
const projection=(p,id)=>p.evaluate(id=>QuipProfileAchievements.getProfileData(id),id);
async function captureFont(p){if(process.env.QA_FONT_CAPTURE==='1')await p.evaluate(async fonts=>{if(document.getElementById('qa-capture-font'))return;for(const [weight,b64] of fonts){const face=new FontFace('Quip capture',Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),{weight});await face.load();document.fonts.add(face);}const style=document.createElement('style');style.id='qa-capture-font';style.textContent=':root {--font-body:Quip capture,system-ui!important} .pa-scope,.pa-header,.pa-header button,.pa-header .preferences-title {font-family:Quip capture,system-ui!important}';document.head.append(style);},['400','700'].map((w,i)=>[w,fs.readFileSync(path.join(root,'party-game/assets/neon/fonts/manrope-'+(i?'bold':'regular')+'.woff')).toString('base64')]));}
async function shot(p,n){if(process.env.QA_EVIDENCE){await captureFont(p);await p.screenshot({path:path.join(output,n+'.png'),animations:'disabled',scale:'css'});}}
async function ready(p){await p.evaluate(()=>QuipTeams.whenReady());await p.waitForFunction(()=>['ok','empty','blocked'].includes(QuipTournamentController.summary().status));}
async function menu(p){if(await p.locator('#scene-results:visible').count())await click(p,btn('menu'));else await click(p,'#exit-game');await p.locator('#scene-home').waitFor({state:'visible'});}
async function startDuel(p,{mode='approx',players=names.slice(0,2)}={}){
 await click(p,'#new-game-menu');await click(p,'#standard-game');
 for(let i=0;i<2;i++)await chooseNamedProfile(p,i,players[i],['violet','green'][i]);
 await setupRules(p);await p.locator('#finish-rounds').check({force:true});
 await p.locator('#custom-rounds').focus();await p.locator('#custom-rounds').press('Home');
 await p.locator('[data-setting="difficulty"] [data-value="easy"]:visible').click();
 await p.locator('#toggle-risk').setChecked(false);await p.locator('#toggle-complications').setChecked(false);
 await click(p,'#wizard-mode-settings');
 for(const ip of await p.locator('#mode-toggles input').all()){
   const wanted=(await ip.inputValue())===mode;
   if(!await ip.isDisabled()&&wanted!==await ip.isChecked()){
    // Never deselect the only active option before selecting the target.
    if(wanted)await ip.locator('..').click();
   }
 }
 for(const ip of await p.locator('#mode-toggles input').all())if((await ip.inputValue())!==mode&&!await ip.isDisabled()&&await ip.isChecked())await ip.locator('..').click();
 await click(p,'#wizard-rules-done');await setupPlayers(p);await startFromSetup(p);
 await p.waitForFunction(()=>activeScene==='game'&&game.phase==='ready');await p.evaluate(()=>{game.dice=false;soundOn=false});
 assert.deepEqual(await p.evaluate(()=>game.modes),[mode],'exact chosen mode');
}
async function duelTurn(p,mode,choice){
 await p.locator(btn('roll')).waitFor({state:'visible'});await p.waitForTimeout(100);await click(p,btn('roll'));await p.waitForFunction(()=>game.phase==='task');
 if(mode==='approx'){await click(p,btn('reveal-approx'));await click(p,btn('award-'+choice));}
 else{await click(p,btn('toggle-word'));if(await p.evaluate(()=>game.phase==='task'))await click(p,btn('start-timer'));await p.waitForFunction(()=>game.phase==='play');await click(p,btn(choice?'correct-now':'wrong-now'));}
}
async function finishFirstDuel(p,candidate){
 await startDuel(p);const rounds=await p.evaluate(()=>game.rounds),before=await state(p),pp=await ids(p);
 for(let i=0;i<rounds;i++)await duelTurn(p,'approx',i===0?(candidate?'b':'a'):'none');
 assert.equal(await p.evaluate(()=>game.phase),'review');
 assert.equal((await state(p)).profile,before.profile,'pending review must not settle profiles');
 assert.deepEqual(await p.evaluate(()=>game.scores),candidate?[0,1]:[1,0]);
 if(candidate){
  const who=pp[names[1]],pre=await projection(p,who);
  assert.equal(pre.achievements['first-duel'].unlocked,false,'no award pre-confirm');assert.equal(await p.locator('.quip-achievement-celebration:visible').count(),0);
  // Exercise an actual edited review, then restore the intended winning answer.
  const row=p.locator('.pending-review-rows [data-review-turn="0"]');const expand=row.locator('[data-review-expand]');
  if(await expand.count())await expand.click();
  const a=row.locator('[data-review-choice="a"]'),b=row.locator('[data-review-choice="b"]');
  if(await a.count()){await a.click();assert.deepEqual(await p.evaluate(()=>game.scores),[1,0]);await b.click();}
  assert.deepEqual(await p.evaluate(()=>game.scores),[0,1]);
  assert.equal((await state(p)).profile,before.profile);
 }
 await click(p,btn('confirm-results'));await p.waitForFunction(()=>game.phase==='results');
 await p.waitForFunction(({id,n})=>profileStore.totals[id].wins===n,{id:pp[names[candidate?1:0]],n:1});
 if(candidate){const got=await projection(p,pp[names[1]]);assert(got.achievements['first-duel'].unlocked);assert(got.achievements['photo-finish'].unlocked);await p.locator('.quip-achievement-celebration:visible').waitFor();assert.equal(await p.locator('.quip-achievement-celebration:visible').count(),1);assert.match(await p.locator('.quip-achievement-celebration:visible').textContent(),/ПА/);}
 if(!candidate&&await p.evaluate(()=>typeof QuipProfileAchievements!=='undefined')){await p.locator('.quip-achievement-celebration:visible').waitFor();assert.equal(await p.locator('.quip-achievement-celebration:visible').count(),1);assert.match(await p.locator('.quip-achievement-celebration:visible').textContent(),/ДС/);}
 await shot(p,await p.evaluate(()=>typeof QuipProfileAchievements!=='undefined')?'candidate-duel-confirmed':'v133-duel-confirmed');await menu(p);return pp;
}
async function createRemainingProfiles(p){
 await click(p,'#new-game-menu');await click(p,'#standard-game');
 for(let i=0;i<2;i++)await chooseNamedProfile(p,i,names[2+i],['coral','cyan'][i]);
 // Selecting actual slots above creates them through UI. Leave draft safely.
 await p.evaluate(()=>setScene('home'));
 const pids=await ids(p);assert.equal(Object.keys(pids).length,4);return pids;
}
async function startOrdinaryTeam(p){
 await click(p,'#new-game-menu');await click(p,'#standard-game');await click(p,'#wizard-format-teams');await chooseTeamProfiles(p,[names.slice(0,2),names.slice(2)]);
 await team.config(p,{mode:'talk',rounds:4,complications:false,risk:false,difficulty:'easy'});
 await team.click(p,'#start-game');
 assert.deepEqual(await p.evaluate(()=>game.modes),['talk']);
}
async function beginPausedDuel(p){
 await startDuel(p,{mode:'approx'});await p.locator(btn('roll')).waitFor({state:'visible'});await p.waitForTimeout(100);await click(p,btn('roll'));await p.waitForFunction(()=>game.phase==='task');
 assert.equal(await p.evaluate(()=>game.current.modeId),'approx');
 await menu(p);
}
async function beginPausedTeam(p){await startOrdinaryTeam(p);await team.select(p);await team.begin(p);await team.click(p,'#timer-pause-control');assert.equal(await p.evaluate(()=>game.current.paused),true);await menu(p);}
async function install(p){await p.evaluate(async()=>{await navigator.serviceWorker.ready});await p.waitForFunction(()=>!!navigator.serviceWorker.controller);}
async function upgrade(p,s){
 await install(p);const before=await state(p);assert(before.profile&&before.duel&&before.team);
 if(process.env.QA_BASELINE_ONLY==='1'){console.log('v133 fixture complete; before bytes',Object.fromEntries(Object.entries(before).map(([k,v])=>[k,v?.length])));return null;}
 assert.notEqual(s.cache.old,s.cache.new,'candidate offline bundle must be versioned');
 s.switch();await p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();const changed=new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));await reg.update();await Promise.race([changed,new Promise((_,j)=>setTimeout(()=>j(Error('service worker update timeout')),60000))]);});
 await p.waitForFunction(async c=>await caches.has(c.new)&&!await caches.has(c.old),s.cache);
 await p.context().setOffline(true);await p.reload();await ready(p);
 const after=await state(p);for(const k of ['profile','duel','team'])assert.equal(after[k],before[k],'update changed '+k+' raw before user action');
 const pids=await ids(p),legacy=await projection(p,pids[names[0]]);assert(legacy.achievements['first-duel'].unlocked);assert(legacy.achievements['photo-finish'].unlocked);
 console.log('v133 → v134 exact profile+both paused RAW / offline legacy achievements PASS');return {before,pids};
}
async function continueSlot(p,format){
 const specific=format==='team'?'#continue-teams':'#continue-game';
 if(await p.locator(specific+':visible').count())await click(p,specific);else await click(p,'#continue-game');
 if(await p.locator('#tournament-continue-dialog:visible').count())await click(p,'[data-resume="'+(format==='team'?'teams':'duel')+'"]');
 await p.waitForFunction(()=>activeScene==='game');await ready(p);
}
async function completeMigratedTeam(p,pids){
 await continueSlot(p,'team');assert.equal(await p.evaluate(()=>game.current.paused),true);
 const winner=await p.evaluate(()=>QuipTeamsEngine.roles(game).teamIndex);
 await team.click(p,'#timer-pause-control');await team.click(p,btn('correct-now'));
 while(await p.evaluate(()=>game.phase==='ready')){const side=await p.evaluate(()=>QuipTeamsEngine.roles(game).teamIndex);await team.answer(p,{success:side===winner});}
 assert.equal(await p.evaluate(()=>game.phase),'review');const roster=await p.evaluate(()=>game.teamFormat.profileBinding.participants.flat().map(x=>x.id));
 assert.equal((await projection(p,roster[winner*2])).achievements['team-start'].unlocked,false);
 const final=await p.evaluate(()=>game.scores.slice());assert.equal(final[winner],2);assert.equal(final[1-winner],0);
 await team.click(p,btn('confirm-results'));await p.waitForFunction(()=>game.phase==='results');await team.idle(p);
 const after=await projection(p,roster[winner*2]);assert.equal(after.stats.team.games,1);assert(after.achievements['team-start'].unlocked);
 assert.equal((await projection(p,roster[2*(1-winner)])).achievements['team-start'].unlocked,false);
 const ledger=await p.evaluate(()=>QuipTeams.results());assert.equal(ledger.length,1);await menu(p);
 console.log('paused team resumed and played / immutable result scores / no premature team award PASS');return ledger;
}
async function tournament(p,pids){
 const roster=names.map(n=>pids[n]);const winnerId=roster[0];
 await click(p,'#new-game-menu');await click(p,'#standard-game');await click(p,'#wizard-format-tournament');
 for(let i=0;i<4;i++){await click(p,'#tournament-players [data-tournament-slot="'+i+'"]');await click(p,'#profile-list [data-profile-id="'+roster[i]+'"]');}
 await setupRules(p);await click(p,'#tournament-length [data-tournament-rounds="8"]');
 await p.locator('#toggle-risk').setChecked(false);await p.locator('#toggle-complications').setChecked(false);
 await click(p,'#wizard-mode-settings');const talk=p.locator('#mode-toggles input[value="talk"]');if(!await talk.isChecked())await talk.locator('..').click();
 for(const ip of await p.locator('#mode-toggles input').all())if((await ip.inputValue())!=='talk'&&!await ip.isDisabled()&&await ip.isChecked())await ip.locator('..').click();
 await click(p,'#wizard-rules-done');await startFromSetup(p);
 const before=await p.evaluate(()=>QuipTeams.results());
 const history=()=>p.evaluate(()=>QuipTournamentStorage.create().completedHistory());
 const h0=await history();assert.equal(h0.length,0);
 for(let leg=0;leg<3;leg++){
  await click(p,'#scene-tournament [data-qt-action="start"]');await p.waitForFunction(()=>game?.phase==='ready');await team.idle(p);
  assert.equal(await p.evaluate(()=>game.rounds),8);
  const win=await p.evaluate(id=>game.teamFormat.profileBinding.participants.findIndex(pair=>pair.some(x=>x.id===id)),winnerId);assert([0,1].includes(win));
  for(let n=0;n<8;n++){const side=await p.evaluate(()=>QuipTeamsEngine.roles(game).teamIndex);await team.answer(p,{success:side===win});}
  assert.equal(await p.evaluate(()=>game.phase),'review');assert.equal((await history()).length,0);assert.equal((await projection(p,winnerId)).achievements['finish-tour'].unlocked,false);
  await team.click(p,btn('confirm-results'));
  await p.locator('#scene-tournament[data-qt-phase="'+(leg===2?'completed':'between')+'"]').waitFor();await team.idle(p);
  if(leg<2){assert.equal((await history()).length,0);assert.equal((await projection(p,winnerId)).achievements['finish-tour'].unlocked,false);}
 }
 const hist=await history();assert.equal(hist.length,1);assert.deepEqual(await p.evaluate(()=>QuipTeams.results()),before,'tournament must not modify ordinary team ledger');
 const a=await projection(p,winnerId);assert.equal(a.stats.tournament.games,1);assert(a.achievements['finish-tour'].unlocked);assert(a.achievements['solo-cup'].unlocked);assert(a.achievements['perfect-tour'].unlocked);assert(!a.achievements['shared-cup'].unlocked);
 await shot(p,'tournament-confirmed');await p.reload();await ready(p);assert.deepEqual(await history(),hist,'reload duplicate completed history');
 console.log('3×8 tournament genuine final, one immutable history and zero ordinary contamination PASS');
}
async function openProfile(p,id){if(!await p.locator('#scene-home:visible').count())await p.evaluate(()=>setScene('home'));await click(p,'#statistics-menu');await p.locator(panel+'[data-state="ready"]').waitFor();if(id&&await p.evaluate(()=>statisticsProfileId)!==id){await click(p,'#statistics-profile');await click(p,'#profile-list [data-profile-id="'+id+'"]');await p.locator(panel+'[data-state="ready"]').waitFor();}}
async function view(p,next){await click(p,panel+' '+pa('view',next));await p.locator(panel+'[data-view="'+next+'"]').waitFor();}
async function closeDialog(p,method='click'){if(method==='back')await p.goBack();else if(method==='escape')await p.keyboard.press('Escape');else await click(p,dialog+' '+pa('close'));await p.locator('#profile-achievements-backdrop').waitFor({state:'hidden'});}
async function chooseAward(p,id){await click(p,panel+' '+pa('award',id));await p.locator(dialog+'[data-modal="award"]').waitFor();}
async function prefs(p,id){return (await projection(p,id)).preferences;}
async function waitPrefs(p,id,expected){await p.waitForFunction(async({id,expected})=>{try{return JSON.stringify((await QuipProfileAchievements.getProfileData(id)).preferences)===JSON.stringify(expected)}catch(e){if(String(e.message).includes('Профили обновились'))return false;throw e;}},{id,expected});}
async function ui(p,pids,{pins=true}={}){
 const id=pids[names[0]];await openProfile(p,id);
 const data=await projection(p,id),awards=await p.evaluate(()=>QuipAchievements.awards.map(a=>[a.id,a.group]));
 assert.equal(awards.length,40);assert.equal(new Set(awards.map(x=>x[0])).size,40);
 assert.equal(await p.locator(panel+' .gallery-grid').count(),4,'approved collection C grouped layout');
 assert.equal(await p.locator(panel+' '+pa('award')).count(),40+data.preferences.pins.length);
 await shot(p,'profile-390');
 await view(p,'gallery');assert.equal(await p.locator(panel+' '+pa('award')).count(),40);
 await p.locator('select'+pa('filter-group')).selectOption('tournament');
 assert.equal(await p.locator(panel+' '+pa('award')).count(),10);
 await p.locator('select'+pa('filter-state')).selectOption('open');
 const opened=awards.filter(([k,g])=>g==='tournament'&&data.achievements[k].unlocked).length;assert.equal(await p.locator(panel+' '+pa('award')).count(),opened);
 await p.locator('select'+pa('filter-state')).selectOption('locked');assert.equal(await p.locator(panel+' '+pa('award')).count(),10-opened);
 await p.locator('select'+pa('filter-group')).selectOption('all');await p.locator('select'+pa('filter-state')).selectOption('all');await p.locator('select'+pa('sort')).selectOption('rarity');
 assert.equal(await p.locator(panel+' '+pa('award')).count(),40);await p.locator('select'+pa('sort')).selectOption('catalog');
 await shot(p,'gallery-390');
 // Gallery can show real 40 badges, including locked detail, and restore trigger.
 await chooseAward(p,'mime-20');assert.equal(await p.locator(dialog+' '+pa('pin')).count(),0);
 await click(p,dialog+' '+pa('source'));assert.match(await p.locator(dialog+' .source-info').textContent(),/Источник/);
 await shot(p,'locked-detail-390');await closeDialog(p,'escape');
 assert.equal(await p.evaluate(()=>document.activeElement?.dataset.paValue),'mime-20','Escape restores exact badge focus');
 await p.locator('#statistics-scroll').evaluate(el=>el.scrollTop=el.scrollHeight);const scroll=await p.locator('#statistics-scroll').evaluate(el=>el.scrollTop);assert(scroll>0);
 const last=awards.at(-1)[0];await chooseAward(p,last);await closeDialog(p,'back');assert.equal(await p.evaluate(()=>document.activeElement?.dataset.paValue),last);
 const restored=await p.locator('#statistics-scroll').evaluate(el=>el.scrollTop);assert.ok(restored>0,'gallery retained bottom position after modal Back');
 // Real underlying data generated in games, not a synthetic profile injection.
 if(pins){
  const unlocked=awards.map(x=>x[0]).filter(k=>data.achievements[k].unlocked);
  assert(unlocked.length>=4,'four real earned rewards required to test replacement');
  const first=unlocked.slice(0,4);let current={pins:[],title:null};
  assert.deepEqual(await prefs(p,id),current);
  for(const key of first.slice(0,3)){await chooseAward(p,key);await click(p,dialog+' '+pa('pin',key));current={...current,pins:[...current.pins,key]};await waitPrefs(p,id,current);await closeDialog(p);}
  await chooseAward(p,first[3]);await click(p,dialog+' '+pa('pin',first[3]));assert.equal(await p.locator(dialog+' '+pa('choose-replacement')).count(),3);
  await click(p,dialog+' '+pa('cancel-replacement'));assert.deepEqual(await prefs(p,id),current);
  await click(p,dialog+' '+pa('pin',first[3]));await click(p,dialog+' '+pa('choose-replacement',first[1]));current={pins:[first[0],first[3],first[2]],title:null};await waitPrefs(p,id,current);await closeDialog(p);
  await p.goBack();await p.locator(panel+'[data-view="profile"]').waitFor();
  await click(p,panel+' '+pa('edit-pins'));await p.locator(dialog+'[data-modal="pins"]').waitFor();await click(p,dialog+' '+pa('move-up',first[3]));current={pins:[first[3],first[0],first[2]],title:null};await waitPrefs(p,id,current);await closeDialog(p);
  await click(p,panel+' '+pa('title'));await p.locator(dialog+'[data-modal="title"]').waitFor();await click(p,dialog+' '+pa('choose-title',first[1]));current={...current,title:first[1]};await waitPrefs(p,id,current);await closeDialog(p);
  await shot(p,'profile-pins-390');await p.reload();await ready(p);assert.deepEqual(await prefs(p,id),current);await openProfile(p,id);
 }else{await p.goBack();await p.locator(panel+'[data-view="profile"]').waitFor();}
 await view(p,'stats');
 for(const f of ['duel','team','tournament']){
  await click(p,panel+' '+pa('format',f));const stat=await projection(p,id);
  const number=await p.locator(panel+' '+pa('info','games')+' strong').textContent();
  assert.equal(Number(number),stat.stats[f].games,'real format games');
 }
 await click(p,panel+' '+pa('format','duel'));await shot(p,'stats-390');await p.goBack();await p.locator(panel+'[data-view="profile"]').waitFor();
 console.log('actual C gallery 40 groups / filters / sort / source / Back+Escape+focus+scroll / '+(pins?'fourth replacement+cancel+order+title+reload / ':'')+'format metrics PASS');
}
async function matrix(p,engine,report){
 await captureFont(p);const {scale}=require('../../diagnostics/tournament01/geometry.cjs');
 for(const [w,h] of [[320,568],[390,844],[430,932],[844,390]])for(const factor of [1,2])for(const screen of ['profile','gallery','stats','detail']){
  await scale(p,1);await p.setViewportSize({width:w,height:h});
  if(await p.locator('#profile-achievements-backdrop:visible').count())await closeDialog(p);
  if(await p.locator(panel).getAttribute('data-view')!=='profile'){await p.goBack();await p.locator(panel+'[data-view="profile"]').waitFor();}
  if(screen!=='profile')await view(p,screen==='stats'?'stats':'gallery');
  if(screen==='detail')await chooseAward(p,'mime-20');
  await scale(p,factor);
  const row=await p.evaluate(({engine,w,h,factor,screen})=>{
   const visible=n=>n instanceof HTMLElement&&n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden'&&n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0;
   const selectors=screen==='detail'?'#profile-achievements-dialog':'#scene-statistics';
   const section=document.querySelector(selectors),bounds=section.getBoundingClientRect(),scroll=document.querySelector('#statistics-scroll');
   const controls=[...section.querySelectorAll('button,select,input,[role=button]')].filter(n=>visible(n)&&!n.closest('[inert]')).map(n=>({action:n.dataset.paAction||n.id,text:n.textContent.slice(0,40),w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height,x:n.getBoundingClientRect().x,right:n.getBoundingClientRect().right}));
   const clipped=[...section.querySelectorAll('h1,h2,h3,.badge-name,.unlock-state,.progress,.goal-card,.condition,.dialog-title,.filter-label,.gallery-grid,.pa-dialog,.collection-shortcuts,.hero-number,.stat-value')].filter(n=>visible(n)&&n.clientWidth>0&&n.scrollWidth>n.clientWidth+2).map(n=>({tag:n.tagName,cls:n.className,text:n.textContent.slice(0,50),extra:n.scrollWidth-n.clientWidth}));
   return {engine,w,h,factor,screen,doc:document.documentElement.scrollWidth,inner:innerWidth,bounds:{x:bounds.x,right:bounds.right,width:bounds.width,height:bounds.height},scrollWidth:screen==='detail'?section.scrollWidth:scroll.scrollWidth,clientWidth:screen==='detail'?section.clientWidth:scroll.clientWidth,controls,narrow:controls.filter(c=>c.w<43.5||c.h<43.5),outside:controls.filter(c=>c.x<-1||c.right>innerWidth+1),clipped};
  },{engine,w,h,factor,screen});report.geometry.push(row);
  const errors=[];if(row.doc>row.inner+1||row.scrollWidth>row.clientWidth+2||row.bounds.x<-1||row.bounds.right>row.inner+1)errors.push('horizontal overflow');
  if(row.narrow.length)errors.push('targets under 44px');if(row.outside.length)errors.push('controls outside');if(row.clipped.length)errors.push('clipped text');
  if(errors.length){report.failures.push({...row,errors});console.warn('geometry issue',engine,w,h,factor,screen,errors,JSON.stringify({narrow:row.narrow,outside:row.outside,clipped:row.clipped}));}
 }
 await scale(p,1);await p.setViewportSize({width:390,height:844});if(await p.locator('#profile-achievements-backdrop:visible').count())await closeDialog(p);
}
async function backup(p,b,url,pids){
 if(!await p.locator('#scene-home:visible').count())await p.evaluate(()=>setScene('home'));
 await p.context().setOffline(false);await click(p,'#settings-menu');const dl=p.waitForEvent('download');await require('./settings-route.cjs').ensureSettingsAction(p,'#backup-export');await click(p,'#backup-export');const event=await dl;
 const file=path.join(output,'tmp-owned-test-backup.json');await event.saveAs(file);const doc=JSON.parse(fs.readFileSync(file,'utf8'));assert.equal(doc.version,4);assert(doc.payload.achievements.duels.length>=1);assert.equal(doc.payload.achievements.tournaments.length,1);assert.equal(doc.payload.achievements.preferences[pids[names[0]]].pins.length,3);
 const qctx=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true}),q=await qctx.newPage();
 try{await q.goto(url);await ready(q);await click(q,'#settings-menu');const picker=q.waitForEvent('filechooser');await require('./settings-route.cjs').ensureSettingsAction(q,'#backup-import');await click(q,'#backup-import');await(await picker).setFiles(file);await q.waitForFunction(()=>['АРХИВ НАЙДЕН','ФАЙЛ НЕ ПРИНЯТ'].includes(document.getElementById('backup-title').textContent));
 assert.equal(await q.locator('#backup-title').textContent(),'АРХИВ НАЙДЕН');await click(q,'#backup-apply');await q.waitForFunction(()=>document.getElementById('backup-title').textContent==='ПРОФИЛИ ВОССТАНОВЛЕНЫ');
 for(const id of Object.values(pids)){const before=await projection(p,id),after=await projection(q,id);assert.deepEqual(after.stats,before.stats,'backup restored stats');assert.deepEqual(after.preferences,before.preferences,'backup restored preferences');for(const key of Object.keys(before.achievements))assert.equal(after.achievements[key].unlocked,before.achievements[key].unlocked,key);}
 }finally{await qctx.close();fs.rmSync(file,{force:true});}
 console.log('v4 actual exported archive / import in empty context / all profile projections PASS');
}
async function context(b,url){const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce',acceptDownloads:true});const p=await ctx.newPage(),errors=[],external=[];
 p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(String(e)));p.on('request',req=>{if(/^https?:/.test(req.url())&&!req.url().startsWith(url.split('/party-game/')[0]))external.push(req.url());});await p.goto(url);await ready(p);await captureFont(p);return {ctx,p,errors,external};}
(async()=>{fs.mkdirSync(output,{recursive:true});const report={geometry:[],failures:[],engines:[]};
 const selection=(process.env.ENGINE||'chromium,webkit').split(',');
 for(const engine of selection){
  const b=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']}:{} )});
  const migration=engine==='chromium'&&(process.env.QA_UPGRADE==='1'||process.env.QA_BASELINE_ONLY==='1');const s=await server(migration?'old':'new');
  let run;
  try{
   run=await context(b,s.url);const {ctx,p,errors,external}=run;let pids;
   if(engine==='chromium'&&!migration&&!process.env.QA_DIRECT_ONLY){
    await finishFirstDuel(p,false);const settled=(await state(p)).profile;await p.reload();await ready(p);assert.equal((await state(p)).profile,settled);assert.equal(await p.locator('.quip-achievement-celebration:visible').count(),0);await createRemainingProfiles(p);pids=await ids(p);console.log('candidate first confirmed duel + four profiles');await startOrdinaryTeam(p);await team.select(p);await team.begin(p);await team.click(p,'#timer-pause-control');await menu(p);console.log('team paused before confirmation');await completeMigratedTeam(p,pids);await tournament(p,pids);await ui(p,pids);await matrix(p,engine,report);await backup(p,b,s.url,pids);
   }else if(migration){
    await finishFirstDuel(p,false);await createRemainingProfiles(p);await beginPausedDuel(p);await beginPausedTeam(p);
    const migrated=await upgrade(p,s);if(!migrated)continue;pids=migrated.pids;
    await completeMigratedTeam(p,pids);
    await continueSlot(p,'duel');assert.equal(await p.evaluate(()=>game.phase),'task');const round=await p.evaluate(()=>game.roundIndex);const scores=await p.evaluate(()=>game.scores.slice());
    await click(p,btn('reveal-approx'));await click(p,btn('award-none'));assert.equal(await p.evaluate(()=>game.roundIndex),round+1);assert.deepEqual(await p.evaluate(()=>game.scores),scores);await menu(p);
    console.log('old interrupted duel continued one real turn offline, unchanged zero score');
   }else{
    // One decisive real WebKit duel, no fixture facts, then all view/size checks.
    await startDuel(p);const rounds=await p.evaluate(()=>game.rounds),pp=await ids(p);
    for(let i=0;i<rounds;i++)await duelTurn(p,'approx',i===0?'a':'none');
    assert.equal((await projection(p,pp[names[0]])).achievements['first-duel'].unlocked,false);await click(p,btn('confirm-results'));await p.waitForFunction(()=>game.phase==='results');assert((await projection(p,pp[names[0]])).achievements['first-duel'].unlocked);await menu(p);
    pids=await ids(p);await ui(p,pids,{pins:false});await matrix(p,engine,report);
   }
   assert.deepEqual(errors,[],'page errors');assert.deepEqual(external,[],'external requests');
   report.engines.push({engine,version:b.version(),success:true});
  }catch(e){report.failures.push({engine,error:e.stack});if(run)await shot(run.p,engine+'-failure').catch(()=>{});console.error(engine,e);}
  finally{if(run)await run.ctx.close().catch(()=>{});await b.close();await s.close();fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));}
 }
 console.log(JSON.stringify({geometry:report.geometry.length,failures:report.failures.length,engines:report.engines}));if(report.failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
