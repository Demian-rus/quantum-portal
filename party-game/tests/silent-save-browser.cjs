'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright-core');
const t=require('./team-game-browser.cjs'),{provisionProfiles}=require('./profile-fixtures.cjs');
async function enter(p,team,mode='talk'){
 await p.goto(t.URL);
 await p.evaluate(()=>QuipTeams.whenReady());
 if(team)await t.start(p,{mode,rounds:4});
 else{
  await provisionProfiles(p);await p.tap('#new-game-menu');await p.tap('#standard-game');
  await p.tap('[data-wizard-step="3"]');
  await p.locator('#finish-rounds').check();await t.range(p,'custom-rounds',4);
  await p.evaluate(mode=>{options.modes=[mode];options.complications=false;options.riskRounds=false;renderOptions()},mode);
  await p.tap('[data-wizard-step="4"]');await t.click(p,'#start-game');
 }
 await t.select(p);await t.begin(p);
 await p.evaluate(()=>document.fonts.ready.then(()=>true));await p.waitForTimeout(500);
}
async function inspect(p,team,folder){
 const selectors=['.challenge-card','.timer-ring','.round-bottom button','#score-a','#score-b','#scene-game'];
 const snapshot=()=>p.evaluate(()=>{
  const nodes=refs.map(n=>document.querySelector(n.selector));
  return {rects:nodes.map(n=>{const b=n.getBoundingClientRect();return [b.x,b.y,b.width,b.height]}),
   stable:nodes.every((n,i)=>n===refs[i].node),clock:clockId===intervalId,
   background:getComputedStyle(nodes.at(-1)).backgroundImage,animations:starts.slice(),
   banner:!!document.querySelector('#team-saving:not([hidden]),#toast.show,#team-save-error:not([hidden])'),
   busy:QuipTeams.busy,deadline:game.current.deadline};
 });
 await p.evaluate(selectors=>{
  window.refs=selectors.map(selector=>({selector,node:document.querySelector(selector)}));
  window.clockId=intervalId;window.starts=[];
  document.querySelector('#scene-game').addEventListener('animationstart',e=>starts.push(e.animationName));
  const lock=navigator.locks.request.bind(navigator.locks);
  navigator.locks.request=(name,options,fn)=>lock(name,options,async token=>{
   await new Promise(resolve=>window.releaseWrite=resolve);
   return fn(token);
  });
  const put=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){
   if(k===STORAGE_KEY)window.duelDuring={stable:refs.every(r=>r.node===document.querySelector(r.selector)),banner:!!document.querySelector('#toast.show,#team-saving:not([hidden])')};
   return put.call(this,k,v);
  };
 },selectors);
 const shot=async label=>{if(folder)await p.screenshot({path:folder+'/'+label+'.png'})};
 const before=await snapshot();await shot('before');
 await p.evaluate(()=>{persist()});
 if(team)await p.waitForFunction(()=>!!window.releaseWrite);
 const during=await snapshot();await shot('during');
 if(team)await p.evaluate(()=>{navigator.locks.request=Object.getPrototypeOf(navigator.locks).request;releaseWrite()});
 else assert.deepEqual(await p.evaluate(()=>duelDuring),{stable:true,banner:false});
 await t.idle(p);await p.waitForTimeout(180);
 const after=await snapshot();await shot('after');
 if(folder)fs.writeFileSync(folder+'/state.json',JSON.stringify({selectors,before,during,after},null,2));
 assert.equal(during.busy,team);
 for(const frame of [before,during,after]){
  assert.equal(frame.banner,false);assert.equal(frame.stable,true);assert.equal(frame.clock,true);
  assert.deepEqual(frame.rects,before.rects);assert.equal(frame.background,before.background);
  assert.equal(frame.deadline,before.deadline);assert.deepEqual(frame.animations,[]);
 }
 // A real turn change still persists, and write failures remain visible.
 const previous=await p.evaluate(()=>game.current.visible);
 await t.click(p,'.challenge-card');
 assert.equal(await p.evaluate(team=>(team?JSON.parse(localStorage.getItem(QuipTeamStorage.KEY)).match:JSON.parse(localStorage.getItem(STORAGE_KEY))).game.current.visible,team),!previous);
 await p.evaluate(team=>{
  const put=Storage.prototype.setItem;
  Storage.prototype.setItem=function(k,v){
   if(k===(team?QuipTeamStorage.JOURNAL_KEY:STORAGE_KEY))throw new DOMException('quota','QuotaExceededError');
   return put.call(this,k,v);
  };
 },team);
 await p.tap('.challenge-card');await p.evaluate(()=>QuipTeams.whenIdle());
 await p.locator(team?'#team-save-error':'#toast.show').waitFor({state:'visible',timeout:3000});
 assert.equal(await p.evaluate(team=>(team?JSON.parse(localStorage.getItem(QuipTeamStorage.KEY)).match:JSON.parse(localStorage.getItem(STORAGE_KEY))).game.current.visible,team),!previous);
 if(team)assert(await p.evaluate(()=>QuipTeams.blocked));
}
module.exports={enter,inspect};
if(require.main===module)(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
  for(const [width,height] of [[320,568],[360,740],[390,844],[412,915]])for(const team of [true,false]){
   const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'no-preference'});
   const errors=[];p.on('pageerror',e=>errors.push(String(e)));
   try{
    await enter(p,team);
    const dir='artifacts/silent-save/'+(team?'team':'duel')+'-'+width;
    fs.mkdirSync(dir,{recursive:true});await inspect(p,team,dir);
    assert.deepEqual(errors,[]);console.log('PASS',dir);
   }finally{await p.close()}
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
