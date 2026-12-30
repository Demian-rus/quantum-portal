'use strict';
// Black-box navigation and scoring: seeded example profiles are fixtures only.
// All draws, turns, reviews, transfers and standings come from the production UI.
// OUTPUT_DIR is deliberately outside the source tree by default.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),http=require('node:http');
const {chromium,webkit}=require('playwright-core');
const root=process.env.QA_APP_ROOT?path.resolve(process.env.QA_APP_ROOT):path.resolve(__dirname,'../..'),output=process.env.QA_EVIDENCE||path.join(os.tmpdir(),'quip-tournament01-qa');
const teams=require('../../party-game/tests/team-game-browser.cjs'),{setupRules}=require('../../party-game/tests/wizard-ui.cjs'),{provisionTeamProfiles}=require('../../party-game/tests/team-profile-fixtures.cjs');
const names=['Саша','Ирина','Вера','Лев'],modeList=['talk','mime','draw','sing','yesno','secret','blitz'];
const files={'.css':'text/css','.html':'text/html','.js':'application/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2'};
async function server(){const s=http.createServer((q,r)=>{const u=new URL(q.url,'http://localhost');let n=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!n.startsWith(path.join(root,'party-game')+path.sep)&&n!==path.join(root,'party-game'))return r.writeHead(404).end();try{if(fs.statSync(n).isDirectory())n=path.join(n,'index.html');r.writeHead(200,{'Content-Type':files[path.extname(n)]||'application/octet-stream','Cache-Control':'no-store'});r.end(fs.readFileSync(n));}catch{r.writeHead(404).end();}});await new Promise(r=>s.listen(0,'127.0.0.1',r));return {url:'http://127.0.0.1:'+s.address().port+'/party-game/',close:()=>new Promise(r=>s.close(r))};}
async function browser(engine){return (engine==='webkit'?webkit:chromium).launch({headless:true,...(engine==='chromium'?{executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--disable-dev-shm-usage']}:{} )});}
async function quiet(p){await p.evaluate(async()=>{if(globalThis.QuipTeams)await QuipTeams.whenIdle();});if(await p.locator('#team-save-error').isVisible())throw new Error('Rejected write: '+await p.locator('#team-save-error').innerText());}
const btn=s=>'[data-action="'+s+'"]',qt=s=>'#scene-tournament [data-qt-action="'+s+'"]';
async function click(p,s){const e=p.locator(s+':visible').first();await e.click();await quiet(p);}
async function action(p,s){await click(p,btn(s));}
async function phase(p,s){await p.waitForFunction(s=>game?.phase===s,s);await quiet(p);}
async function tour(p){return p.evaluate(async()=>{const v=await QuipTournamentStorage.create().load();return v.tournament||v.lastCompleted;});}
async function saved(p){return p.evaluate(()=>Object.fromEntries(['iskra-party:v1','kvip:teams-2x2:v1','kvip:teams-2x2:v1:pending'].map(k=>[k,localStorage.getItem(k)])));}
const stable=t=>({id:t.id,phase:t.phase,plan:t.plan,players:t.players,settings:t.options,results:t.results,matchIndex:t.matchIndex,record:t.record});
async function shot(p,log,name){if(!process.env.QA_EVIDENCE)return;const fn=path.join(output,log.key+'-'+name+'.png');await p.screenshot({path:fn,scale:'css',animations:'disabled'});log.frames.push(path.basename(fn));if(process.env.QA_MATRIX==='1'&&log.key==='mix'&&['players','draw','game-hidden','after-match-1','after-match-3'].includes(name)){await require('./geometry.cjs').scan(p,name,log);fs.writeFileSync(path.join(output,'geometry-progress.json'),JSON.stringify(log.geometry,null,2));}}
async function watchNumeric(p){await p.evaluate(()=>{window.numericQueries=0;const original=nextTiebreakQuestion;nextTiebreakQuestion=function(...args){numericQueries++;return original(...args);};});}
async function assertNoNumeric(p){assert.equal(await p.evaluate(()=>window.numericQueries??0),0,'new tournament must not request a decisive numerical question');}
async function resume(p,log,stage,expected='tournament'){
 await assertNoNumeric(p);
 if(process.env.QA_SKIP_OFFLINE==='1')return;
 const prev=await tour(p);await p.waitForFunction(()=>!!navigator.serviceWorker?.controller);await p.context().setOffline(true);await p.reload();await p.evaluate(()=>QuipTeams.whenReady());await p.waitForFunction(()=>['ok','empty','blocked'].includes(QuipTournamentController.summary().status));await p.locator('#continue-game:visible').click();
 const chooser=p.locator('#tournament-continue-dialog');if(await chooser.isVisible())await click(p,'[data-resume="'+expected+'"]');
 if(['draw','between','completed'].includes(prev.phase))await p.locator('#scene-tournament[data-qt-phase="'+prev.phase+'"]:visible').waitFor();else await p.waitForFunction(()=>activeScene==='game'&&QuipTeams.tournamentActive);
 const now=await tour(p);assert.deepEqual(stable(now),stable(prev),stage+' restart re-rolled, leaked or changed a committed state');
 await watchNumeric(p);log.resumes.push(stage);log.offline=true;
}
async function choose(p,slot,name){await click(p,'#tournament-players [data-tournament-slot="'+slot+'"]');const existing=p.locator('#profile-backdrop [data-profile-id]').filter({hasText:name});if(await existing.count()){await existing.first().click();}else{await click(p,'#profile-create-open');await p.locator('#profile-name').fill(name);const shade=p.locator('[data-profile-color="green"]');if(await shade.isVisible())await shade.click();await click(p,'#profile-create-save');}await quiet(p);}
async function setup(p,log){
 const {key}=log;await p.locator('#new-game-menu').click();
 if(key==='winter-off'){
  await click(p,'#thematic-game');for(const [term,id] of [['Новый год','cx-new-year'],['Кухня','cx-kitchen']]){await p.locator('#collection-search').fill(term);await click(p,'[data-theme="'+id+'"]');}
  await click(p,'#mix-manage');await click(p,'[data-priority="cx-new-year"]');await click(p,'#mix-manager .qux-done');await click(p,'#wizard-next');
 }else await click(p,'#standard-game');
 await click(p,'#wizard-format-tournament');
 await choose(p,0,names[0]);await choose(p,1,names[1]);await choose(p,2,names[2]);
 assert(await p.locator('#wizard-next').isDisabled(),'Three IDs must not allow starting');await shot(p,log,'players');
 await click(p,'#tournament-players [data-tournament-slot="3"]');const used=p.locator('#profile-backdrop [data-profile-id]').filter({hasText:names[0]});assert(await used.isDisabled(),'Cannot select a previous ID');await click(p,'#profile-close');await choose(p,3,names[3]);assert(await p.locator('#wizard-next').isEnabled());
 await setupRules(p);if(key==='winter-off')await click(p,'#tournament-length [data-tournament-rounds="8"]');
 const difficulty=p.locator('[data-setting="difficulty"] [data-value="mixed"]:visible');await difficulty.click();
 await p.locator('#toggle-risk').setChecked(key==='challenge');await p.locator('#toggle-complications').setChecked(key!=='winter-off');if(key==='challenge'){
  await teams.range(p,'modifier-chance',100);await p.locator('#gp-mod-difficulty').selectOption('mixed');await p.locator('#gp-mod-double').setChecked(true);await p.locator('#gp-mod-share').selectOption('100');
 }
 {
  await click(p,'#wizard-mode-settings');for(const ip of await p.locator('#mode-toggles input').all()){const wanted=key!=='challenge'?modeList.includes(await ip.inputValue()):['talk','draw','mime','blitz'].includes(await ip.inputValue());if(wanted&&!await ip.isDisabled()&&!await ip.isChecked())await ip.locator('..').click();}
  if(key==='legacy-approx'){const approx=p.locator('#mode-toggles input[value="approx"]');if(!await approx.isChecked())await approx.locator('..').click();for(const ip of await p.locator('#mode-toggles input').all())if(await ip.inputValue()!=='approx'&&!await ip.isDisabled()&&await ip.isChecked())await ip.locator('..').click();}
  if(key==='challenge')for(const ip of await p.locator('#mode-toggles input').all()){if(!['talk','draw','mime','blitz'].includes(await ip.inputValue())&&!await ip.isDisabled()&&await ip.isChecked())await ip.locator('..').click();}await click(p,'#wizard-rules-done');
 }
 await click(p,'[data-wizard-step="4"]');const summary=await p.locator('#wizard-summary').innerText();assert.match(summary,/Турнир/i);for(const n of names)assert(summary.includes(n),summary);await shot(p,log,'summary');await click(p,'#start-game');
 await p.locator(qt('start')).waitFor();await shot(p,log,'draw');const t=await tour(p);assert.equal(t.phase,'draw');assert.equal(t.results.length,0);assert.equal(t.plan.length,3);log.initialPlan=t.plan;log.players=t.players;log.options=t.options;
 const id=x=>x.id||x.profileId;const participants=new Set(t.players.map(id)),pairs=new Set(),starts=new Set();assert.equal(participants.size,4);for(const m of t.plan){assert.deepEqual(new Set(m.teams.flat()),participants);for(const side of m.teams)pairs.add([...side].sort().join('|'));starts.add(m.teams[m.opening.teamIndex][m.opening.setterPlayerIndices[m.opening.teamIndex]]);}assert.equal(pairs.size,6);assert.equal(starts.size,3);
}
async function turn(p,log,leg,turn,forced){
 const previous=await p.evaluate(()=>({scores:game.scores,role:QuipTeamsEngine.roles(game),history:game.history.length}));await action(p,'roll');await phase(p,'task');
 const c=await p.evaluate(()=>structuredClone(game.current));assert.notEqual(c.modeId,'approx','new tournament must not issue numerical tasks');log.modes[c.modeId]=(log.modes[c.modeId]||0)+1;log.pairs+=Number(c.conditions?.length===2);log.risk+=Number(c.risk||false);
 if(log.key==='winter-off'){assert.equal(c.modifierPoints,0);assert.equal(c.conditions?.length||0,0);assert.equal(c.complication||'','');}
 const words=c.modeId==='blitz'?c.blitzWords:c.modeId==='approx'?[c.question?.question].filter(Boolean):[c.word];
 for(const word of words){if(typeof word!=='string')continue;const norm=word.toLocaleLowerCase('ru').replace(/ё/g,'е').trim();assert(!log.seen.has(norm),'Repeated answer within three matches: '+word);log.seen.add(norm);}
 if(c.modeId==='approx'){await action(p,'reveal-approx');await action(p,'award-'+(turn%2?'a':'both'));}
 else{
  if(await p.locator('.gp-brief').isVisible()){await teams.preparePrivateTask(p);}
  assert.equal(await p.locator('.challenge-difficulty:visible').count(),0,'hidden card leaks tier');if(leg===0&&turn===0){await shot(p,log,'game-hidden');if(log.key==='mix')await resume(p,log,'inside-hidden-turn');}
  await action(p,'toggle-word');if(await p.evaluate(()=>game.phase==='task'))await action(p,'start-timer');await phase(p,'play');
  if(leg===0&&turn===0)await shot(p,log,'game-open');
  const win=forced??(log.key==='challenge'&&leg===0?false:(turn+leg)%4!==2);
  if(c.modeId==='blitz'){if(win){for(let i=0;i<c.blitzWords.length;i++){if(i)await p.waitForTimeout(265);await action(p,'blitz-correct');}await action(p,'yes');}else{await action(p,'finish-early');await action(p,'no');}}
  else await action(p,win&&c.conditions?.length===2&&turn%2?'base-now':win?'correct-now':'wrong-now');
 }
 const row=await p.evaluate(()=>({last:game.history.at(-1),scores:game.scores.slice(),round:game.roundIndex}));assert.equal(row.round,turn+1);assert.equal(row.last.teamRoles.teamIndex,previous.role.teamIndex);assert.equal(row.last.setter,previous.role.setterName);assert.equal(row.last.guesser,previous.role.guesserName);log.turns.push({leg,number:turn+1,mode:c.modeId,setter:row.last.setter,guesser:row.last.guesser,scores:row.scores,conditions:c.conditions?.length||0});
}
async function settle(p,log,leg){
 let sawTie=false,didReview=false;for(let i=0;i<24;i++){
  const t=await tour(p);if(['completed','between'].includes(t.phase))return;
  const ph=await p.evaluate(()=>game?.phase);
  if(ph==='tiebreak')throw Error('New tournament reached legacy numeric tie-break');
  if(ph==='ready'&&await p.evaluate(()=>QuipTeamsEngine.additionalTurns(game))){
   const n=await p.evaluate(()=>game.roundIndex),extra=await p.evaluate(()=>game.roundIndex-game.rounds);
   if(!sawTie){sawTie=true;log.ties++;await shot(p,log,'additional-handoff-'+leg);assert.match(await p.locator('#scene-game').innerText(),/Дополнительные ходы/i);}
   // Challenge explicitly repeats the equality after the first pair and resumes
   // offline between its two members. No synthetic decisive point is awarded.
   const won=log.key==='challenge'&&leg===0?extra===2:extra%2===0;
   await turn(p,log,leg,n,won);if(log.key==='challenge'&&leg===0&&extra===0)await resume(p,log,'after-first-additional-turn');
   continue;
  }
  if(ph==='review'){
   if(log.key==='challenge'&&!didReview){
    const row=p.locator('.pending-review-rows [data-review-choice]:visible').first();if(await row.count()){const index=await row.getAttribute('data-review-row')||await row.locator('xpath=ancestor::article[1]').getAttribute('data-review-turn');const choices=p.locator('.pending-review-rows [data-review-row="'+index+'"]');const orig=await choices.locator('xpath=self::*[@aria-pressed="true"]').getAttribute('data-review-choice');const alt=choices.locator('xpath=self::*[@aria-pressed="false"]').first();if(await alt.count()){const pre=await p.evaluate(()=>game.scores.slice());await alt.click();await quiet(p);await p.locator('.pending-review-rows [data-review-row="'+index+'"][data-review-choice="'+orig+'"]').click();await quiet(p);assert.deepEqual(await p.evaluate(()=>game.scores),pre);log.reviewEdits++;}}didReview=true;
   }
   await action(p,'confirm-results');await quiet(p);continue;
  }
  if(ph==='results'||!ph){await p.locator('#scene-tournament[data-qt-phase="'+(leg===2?'completed':'between')+'"]').waitFor();continue;}
  throw Error('Unexpected settlement '+JSON.stringify({leg,phase:ph,durable:t.phase}));
 }throw Error('No confirmed tournament result '+leg);
}
function manual(players,plan,results){
 const id=p=>p.id||p.profileId,rows=Object.fromEntries(players.map(p=>[id(p),{id:id(p),name:p.name,wins:0,losses:0,for:0,against:0,diff:0}]));
 for(const r of results){const pair=plan[r.matchIndex].teams;for(let side=0;side<2;side++)for(const p of pair[side]){const v=rows[p];v.wins+=Number(side===r.winnerSide);v.losses+=Number(side!==r.winnerSide);v.for+=r.scores[side];v.against+=r.scores[1-side];v.diff=v.for-v.against;}}
 const sorted=Object.values(rows).sort((a,b)=>b.wins-a.wins||b.diff-a.diff);for(let i=0;i<4;i++){const a=sorted[i],b=sorted[i-1];a.rank=b&&b.wins===a.wins&&b.diff===a.diff?b.rank:i+1;}assert.equal(sorted.reduce((n,x)=>n+x.diff,0),0);assert.equal(sorted.reduce((n,x)=>n+x.wins,0),2*results.length);return sorted;
}
async function run(b,url,key){
 const ctx=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},serviceWorkers:process.env.QA_SKIP_OFFLINE==='1'?'block':'allow',reducedMotion:'reduce'}),p=await ctx.newPage(),log={key,frames:[],resumes:[],turns:[],modes:{},pairs:0,risk:0,ties:0,reviewEdits:0,errors:[],seen:new Set()};
 p.setDefaultTimeout(9000);p.on('pageerror',e=>log.errors.push(String(e)));p.on('dialog',d=>d.accept());fs.mkdirSync(output,{recursive:true});
 try{await p.goto(url);await p.evaluate(()=>QuipTeams.whenReady());await provisionTeamProfiles(p,names.slice(0,3));if(key==='winter-off'){await teams.seedDuel(p);await teams.start(p,{mode:'blitz',rounds:4});await teams.answer(p);await click(p,'#exit-game');}
  await setup(p,log);await watchNumeric(p);const ordinary=await saved(p);if(key==='winter-off'){assert(ordinary['iskra-party:v1']&&ordinary['kvip:teams-2x2:v1']);await resume(p,log,'draw-with-three-formats');}
  if(key==='mix')await resume(p,log,'draw');for(let leg=0;leg<3;leg++){
   await click(p,qt('start'));await phase(p,'ready');const match=await p.evaluate(()=>({rounds:game.rounds,modes:game.modes,settings:game.modifierSettings,complications:game.complications,pack:game.contentPack,roles:game.teamFormat.teams.map(t=>t.members),opening:game.teamFormat.opening}));assert.equal(match.rounds,key==='winter-off'?8:12);assert.deepEqual(match.opening,log.initialPlan[leg].opening);
   if(key==='winter-off'){assert.equal(match.complications,false);assert(match.modes.includes('secret'),'winter tournament must include actual Secret mode');assert.equal(match.pack.edition.version,10,'new tournament must pin edition 10');assert.equal(await p.evaluate(()=>QuipExpansion10.selectionInfo(game.contentPack).priority),'cx-new-year');}else if(key==='mix')assert.deepEqual([...match.modes].sort(),[...modeList].sort());
   for(let i=0;i<match.rounds;i++)await turn(p,log,leg,i);
   await settle(p,log,leg);await assertNoNumeric(p);const t=await tour(p);assert.equal(t.results.length,leg+1);assert.equal(t.phase,leg===2?'completed':'between');assert.deepEqual(t.plan,log.initialPlan);assert.deepEqual(await saved(p),ordinary,'ordinary durable games must not be overwritten');
   await p.locator('#scene-tournament[data-qt-phase="'+(leg===2?'completed':'between')+'"]').waitFor();await shot(p,log,'after-match-'+(leg+1));
   const rows=manual(t.players,t.plan,t.results),tr=p.locator('#scene-tournament tr[data-qt-rank]');assert.equal(await tr.count(),4);for(const r of rows){const row=tr.filter({hasText:r.name});assert.equal(await row.count(),1,r.name);assert.equal(Number(await row.getAttribute('data-qt-rank')),r.rank,r.name+' standing');}log.table=rows;log.results=t.results;fs.writeFileSync(path.join(output,key+'-partial.json'),JSON.stringify(log,null,2));
   if(key==='winter-off'&&leg<2)await resume(p,log,'after-confirmation-'+(leg+1));if(key==='mix'&&leg===2)await resume(p,log,'final','last');
  }
  assert.deepEqual(log.errors,[]);if(key==='challenge'){assert(log.ties&&log.reviewEdits&&log.modes.blitz,'exercise tie and review and Blitz');assert(log.turns.filter(x=>x.leg===0).length>=16,'repeat equality, then real additional pair');assert(log.resumes.includes('after-first-additional-turn')||process.env.QA_SKIP_OFFLINE==='1');}assert(!log.modes.approx);
  if(key==='winter-off'){assert(log.modes.secret,'Secret modifiers-OFF needs real Secret turns');assert.equal(log.pairs,0);}
  if(key==='mix'){log.missingModes=modeList.filter(id=>!log.modes[id]);await click(p,qt('rematch'));await p.locator(qt('start')).waitFor();const again=await tour(p);assert.equal(again.results.length,0);assert.notEqual(again.plan[0].matchId,log.initialPlan[0].matchId);assert.deepEqual(again.players,log.players);log.rematch=true;}
  log.numericTieQueries=0;log.success=true;
 }catch(e){log.error=e.stack;log.body=await p.locator('body').innerText().catch(()=>null);log.phase=await p.evaluate(()=>game?.phase).catch(()=>null);await shot(p,log,'failure').catch(()=>{});throw e;
 }finally{log.seen=log.seen.size;fs.writeFileSync(path.join(output,key+'.json'),JSON.stringify(log,null,2));await ctx.close();}
}
if(require.main===module)(async()=>{const s=await server(),b=await browser(process.env.ENGINE||'chromium');try{const keys=(process.env.QA_LANES||'mix,winter-off,challenge').split(',');const results=await Promise.allSettled(keys.map(k=>run(b,s.url,k)));for(const [i,r] of results.entries())console.log(keys[i],r.status,r.reason?.stack||'');if(results.some(r=>r.status==='rejected'))process.exitCode=1;}finally{await b.close();await s.close();}})().catch(e=>{console.error(e);process.exitCode=1});
module.exports={browser,server,manual,quiet,click,action,setup,resume,run,names,qt,btn,shot,tour,phase};
