'use strict';
// A full production tournament review at 7:8, including long/namesake player
// IDs, correction to a tie and native resumable additional turns.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const repo=path.resolve(__dirname,'../..'),core=require('../tournament01/browser.cjs'),teams=require('../../party-game/tests/team-game-browser.cjs'),{scale}=require('../tournament01/geometry.cjs');
const namesets=[['Тест 3','Тест 4','Тест 2','Тест'],['ДС','ПА','ИК','ВМ'],['ДлинноеИмяБезРазрывовТес','Длинное Имя с пробелами','Тест + 2','Тест + 2']];
const output=process.env.QA_EVIDENCE||path.join(os.tmpdir(),'quip-layout-review-'+(process.env.ENGINE||'chromium'));fs.mkdirSync(output,{recursive:true});
let url;
async function setup(p,names){
 await p.goto(url);await p.evaluate(()=>QuipTeams.whenReady());
 await p.evaluate(async names=>{
  const players=names.map((name,i)=>{const p=createPlayerProfile(name,['coral','cyan','green','green'][i],{allowSameName:true});return {id:p.id,name:p.name,color:p.color};});
  const ids=players.map(p=>p.id),want=[[ids[0],ids[1]],[ids[2],ids[3]]],next=[[ids[0],ids[2]],[ids[1],ids[3]]];
  let plan;for(let i=0;i<96;i++){const candidate=QuipTournamentMath.createPlan(players,{random:(()=>{let draws=0;return ()=>draws++<3?.99999:(i+.5)/96;})()});if(JSON.stringify(candidate[0].teams)===JSON.stringify(want)&&JSON.stringify(candidate[1].teams)===JSON.stringify(next)&&candidate[0].opening.teamIndex===0&&candidate[0].opening.setterPlayerIndices[0]===1&&candidate[1].opening.teamIndex===0&&candidate[1].opening.setterPlayerIndices[0]===0){plan=candidate;break;}}
  if(!plan)throw Error('No matching valid plan');
  const frozen=QuipTeamsEngine.freezeTournamentSettings({...options,modes:['talk'],rounds:20,finishType:'rounds',complications:false,riskRounds:false,dice:false,difficulty:'easy',teamModePolicyVersion:1});
  await QuipTournamentStorage.create().createTournament({players,storeId:profileStore.storeId,options:frozen.options,edition:frozen.edition,plan,id:crypto.randomUUID()});
  await QuipTournamentController.refresh();await QuipTournamentController.resume();
 },names);
 await p.locator('#scene-tournament[data-qt-phase="draw"]').waitFor();
}

async function answer(p,success){await teams.select(p);await teams.begin(p);await teams.click(p,'[data-action="'+(success?'correct-now':'wrong-now')+'"]');}
async function inspect(p,width,height,factor){
 await p.setViewportSize({width,height});await scale(p,factor);await p.evaluate(()=>document.fonts.ready);
 const v=await p.evaluate(()=>{const root=$('scene-game'),rect=n=>n.getBoundingClientRect().toJSON(),targets=[...document.querySelectorAll('.qt-review-tabs button,.qt-pending-review button,#exit-game')].filter(n=>n.getClientRects().length).map(n=>({label:n.getAttribute('aria-label')||n.textContent,rect:rect(n)}));const rows=[...document.querySelectorAll('.qt-review-pair')].map(n=>({box:rect(n),score:rect(n.querySelector('.qt-review-score')),people:[...n.querySelectorAll('.qt-review-name')].map(x=>{const r=document.createRange();r.selectNodeContents(x);return [...r.getClientRects()].map(y=>y.toJSON())})}));return {rows,targets,doc:document.documentElement.scrollWidth,context:rect($('play-step')),menu:rect($('exit-game')),root:rect(root)};});
 for(const row of v.rows)for(const r of row.people.flat()){assert(r.right<=row.score.left-11,'name overlaps score '+JSON.stringify({width,factor,r,score:row.score}));assert(r.left>=row.box.left-1&&r.right<=row.box.right+1);}
 assert(v.doc<=width+1);for(const t of v.targets)assert(t.rect.width>=43.9&&t.rect.height>=43.9,'small target '+JSON.stringify({width,factor,t}));
 assert(v.context.right<=v.menu.left||v.context.bottom<=v.menu.top,'context and menu overlap');
 return {width,height,factor,rows:v.rows.length,targets:v.targets.length};
}
(async()=>{const server=await core.server();url=server.url;const b=await core.browser(process.env.ENGINE||'chromium'),out=[];try{
 for(const [lane,names] of namesets.entries()){
 const ctx=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},serviceWorkers:'allow',reducedMotion:'reduce'}),p=await ctx.newPage();p.setDefaultTimeout(20000);
 try{await setup(p,names);await core.click(p,core.qt('start'));await core.phase(p,'ready');const tally=[0,0];for(let i=0;i<20;i++){const side=await p.evaluate(()=>QuipTeamsEngine.roles(game).teamIndex);const win=tally[side]<(side===0?7:8);if(win)tally[side]++;await answer(p,win);}
 assert.deepEqual(await p.evaluate(()=>game.scores),[7,8]);assert.equal(await p.evaluate(()=>game.phase),'review');
 assert.equal(await p.locator('.match-bar').isVisible(),false);assert.equal(await p.locator('.review-final-score:visible').count(),0);
 assert.deepEqual(await p.locator('.qt-review-score').allTextContents(),['7','8']);
 assert.deepEqual(await p.locator('.qt-review-person').evaluateAll(ns=>ns.map(n=>n.dataset.reviewProfile)),await p.evaluate(()=>game.teamFormat.profileBinding.participants.flat().map(n=>n.id)));
 if(lane===2){const txt=await p.locator('.qt-review-name').allTextContents();assert(txt.some(x=>x.includes('№3'))&&txt.some(x=>x.includes('№4')));}
 await p.locator('.qt-review-tabs [aria-selected="true"]').focus();await p.keyboard.press('ArrowDown');await core.quiet(p);assert.equal(await p.evaluate(()=>document.activeElement.dataset.reviewTab),'1');await p.keyboard.press('ArrowUp');await core.quiet(p);assert.equal(await p.evaluate(()=>document.activeElement.dataset.reviewTab),'0');
 for(const [w,h] of [[320,568],[360,800],[390,844],[430,932],[844,390]])for(const factor of [1,2])out.push({lane,score:'7:8',...await inspect(p,w,h,factor)});
 // Three-digit values and 15:15 are deliberately layout-only projections.
 for(const scores of [[15,15],[105,108]]){await p.evaluate(scores=>{document.querySelectorAll('.qt-review-score').forEach((n,i)=>n.textContent=scores[i]);},scores);for(const [w,h] of [[320,568],[390,844],[844,390]])for(const f of [1,2])out.push({lane,score:scores.join(':'),...await inspect(p,w,h,f)});}
 await scale(p,1);await p.setViewportSize({width:390,height:844});await p.locator('.qt-review-tabs [data-review-tab="0"]').click();await core.quiet(p);
 const changed=p.locator('.pending-review-rows .review-compact-controls [data-review-choice="complete"][aria-pressed="false"]').first();await changed.click();await core.quiet(p);assert.deepEqual(await p.evaluate(()=>game.scores),[8,8]);assert.deepEqual(await p.locator('.qt-review-score').allTextContents(),['8','8']);
 await core.click(p,'[data-action="confirm-results"]');await core.phase(p,'ready');assert(await p.evaluate(()=>QuipTeamsEngine.additionalTurns(game)));assert(await p.locator('.match-bar').isVisible());assert.equal(await p.locator('#scene-game').evaluate(n=>n.classList.contains('qt-review-active')),false);
 // Complete both real additional turns rather than award a technical point.
 const next=await p.evaluate(()=>QuipTeamsEngine.roles(game).teamIndex);await answer(p,next===0);
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller);await ctx.setOffline(true);await p.reload();await p.evaluate(async()=>{await QuipTeams.whenReady();await QuipTournamentController.refresh();await QuipTournamentController.resume();});await core.phase(p,'ready');await answer(p,next===1);await core.phase(p,'review');assert.deepEqual(await p.evaluate(()=>game.scores),[9,8]);await core.click(p,'[data-action="confirm-results"]');await p.locator('#scene-tournament[data-qt-phase="between"]').waitFor();await ctx.setOffline(false);
 console.log('Review lane',lane,'7:8 -> 8:8 -> real additional pair 9:8, offline, keyboard PASS');
 }finally{await ctx.close();}
 }
 fs.writeFileSync(path.join(output,'review-geometry.json'),JSON.stringify(out,null,2));console.log(JSON.stringify({ok:true,states:out.length,lanes:namesets.length}));
 }finally{await b.close();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
