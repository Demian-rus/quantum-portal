'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const engine=require('../achievement-engine.js'),teamStats=require('../team-statistics.js'),math=require('../tournament-math.js');
const demo=require('../../diagnostics/player-cards02/catalog.js');
const id=n=>Number(n).toString(16).padStart(32,'0'),storeId=id(999);
const empty=()=>({matches:0,wins:0,losses:0,draws:0,points:0,turns:0,tiebreaks:0,tiebreakWins:0,modes:{}});
const blank=(players=[id(1),id(2)])=>({storeId,profiles:players.map((x,i)=>({id:x,name:'Игрок '+i,color:'cyan'})),totals:Object.fromEntries(players.map(x=>[x,empty()])),settledThrough:0,recent:[],achievements:{duels:[],legacyDuels:[]}});
const project=(store,profileId,extra={})=>engine.evaluate({store,profileId,...extra});
const allIds=new Map();
const getId=x=>{if(!allIds.has(x))allIds.set(x,id(allIds.size+1));return allIds.get(x);};
function actualRows(m){
 const history=[],scores=[0,0],sideCount=[0,0];
 for(const [i,t] of m.history.entries()){
  const side=m.format==='team'?t.side:t.setter,owner=t.setter,guess=1-owner;
  let row={mode:t.mode,setterIndex:side,guesserIndex:1-side,taskSuccess:t.success,correct:t.success,rulesVersion:6,methodId:t.methodId};
  if(t.mode==='approx'){row.assignedIndices=[0,1];row.recipients=t.recipients||[];row.deltas=[0,1].map(n=>Number(row.recipients.includes(n)));row.deltas.forEach((v,n)=>scores[n]+=v);}
  else{const recipient=m.format==='team'?side:m.awardTo==='guesser'?1-side:side;
   row.recipientIndex=recipient;row.awarded=t.success?demo.BASE[t.mode]:0;scores[recipient]+=row.awarded;
   if(t.mode==='blitz'){row.blitzWords=['a','b','c'];row.review={round:{blitzRequired:3},result:{blitzCorrect:t.blitzCorrect}};}
   if(m.format==='team')row.teamRoles={teamIndex:side,setterPlayerIndex:owner,guesserPlayerIndex:guess};
  }
  history.push(row);sideCount[side]++;
 }
 const tiebreak=m.tiebreakWinner!=null&&m.finishType==='score'&&scores[0]===scores[1]&&scores[0]>=m.targetScore?{stage:'decided',winnerIndex:m.tiebreakWinner}:null;
 if(tiebreak)scores[tiebreak.winnerIndex]++;
 return {history,scores,tiebreak,roundIndex:history.length,phase:'results',reviewConfirmed:true,resultReviewVersion:1,startingTeamIndex:0,awardPolicyVersion:1,awardTo:m.awardTo||'setter',scoringVersion:2};
}
function bridgeFixtures(records){
 for(const m of records){const people=m.players||m.teams.flat();for(const p of people)getId(p);}
 const store=blank([...allIds.values()]),teamResults=[],teamGames=[],tournaments=[];
 let ordinal=0,sequence=0;
 for(const m of records){
  if(!m.confirmed)continue;
  if(m.format==='duel'){
   const participants=m.players.map(x=>({id:getId(x)})),g={...actualRows(m),matchId:storeId+':'+(++sequence),profileMatch:{sequence,storeId,participants}};
   const f=engine.duelFact(g);store.settledThrough=sequence;store.achievements.duels.push(f);
   for(const [i,p]of participants.entries()){
    const s=store.totals[p.id];s.matches++;s[f.scores[i]===f.scores[1-i]?'draws':f.scores[i]>f.scores[1-i]?'wins':'losses']++;s.points+=f.scores[i];s.turns+=f.assigned[i];s.tiebreaks+=Number(!!g.tiebreak);s.tiebreakWins+=Number(g.tiebreak?.winnerIndex===i);
    for(const row of g.history){const assigned=row.assignedIndices??[row.setterIndex];if(!assigned.includes(i))continue;const mode=s.modes[row.mode]||(s.modes[row.mode]={rounds:0,success:0,points:0});mode.rounds++;mode.success+=Number(row.mode==='approx'?row.recipients.includes(i):row.taskSuccess);}
   }
  }else if(m.format==='team'){
   const participants=m.teams.map(team=>team.map(p=>({id:getId(p),name:p,color:'cyan'})));
   const g={...actualRows(m),matchId:m.id.padEnd(16,'0'),teamFormat:{profileBinding:{version:1,storeId,participants},teams:[{name:'Команда 1'},{name:'Команда 2'}]},finishType:m.finishType,targetScore:m.targetScore,teamModePolicyVersion:1,additionalTurnsFrom:m.extraFrom};
   const row=teamStats.result(g);teamResults.push(row);teamGames.push(g);
  }else{
   const players=m.players.map(getId),plan=m.plan.map(p=>({...p,teams:p.teams.map(team=>team.map(getId))})),results=m.results.map(r=>({matchIndex:r.matchIndex,scores:r.scores.slice(),winnerSide:r.winnerSide}));
   math.validatePlan(players,plan);math.standings(players,plan,results);tournaments.push({id:m.id,storeId,players,plan,results,ordinal:++ordinal,completedAt:ordinal});
  }
 }
 return {store,teamResults,teamGames,tournaments};
}
test('exact catalogue IDs and every achievement positive and negative on independent native-shaped receipts',()=>{
 assert.equal(engine.awards.length,40);assert.deepEqual(engine.awards.map(a=>a.id),demo.awards.map(a=>a.id));
 const data=bridgeFixtures(demo.fixtures),full=getId('all'),actual=project(data.store,full,data);
 assert.equal(actual.opened,40,JSON.stringify(Object.entries(actual.achievements).filter(([,v])=>!v.unlocked)));
 const zeroStore=blank(),zero=project(zeroStore,id(1));
 assert.equal(zero.opened,0);assert.equal(zero.stats.duel.winRate,null);
 for(const a of engine.awards){assert.equal(actual.achievements[a.id].unlocked,true,a.id);assert.equal(zero.achievements[a.id].unlocked,false,a.id);}
 const ds=project(data.store,getId('ds'),data);
 assert.equal(ds.stats.duel.games,18);assert.equal(ds.stats.duel.wins,10);assert.equal(ds.stats.duel.losses,6);assert.equal(ds.stats.duel.draws,2);assert.equal(ds.stats.duel.winRate,56);
 assert.deepEqual(ds.stats.duel.strongMode,{id:'mime',name:'Жесты',success:16,rounds:20,rate:80});
 assert.equal(ds.stats.tournament.sharedFirst,1);assert.equal(ds.stats.tournament.soloFirst,0);assert.equal(ds.achievements['partner-five'].progress,5);
});
test('lifetime counter thresholds, independent per-mode /40, and strict strong-mode ordering',()=>{
 const s=blank(),p=id(1),t=s.totals[p];
 for(const n of [0,1,9,10,11]){t.matches=t.wins=n;const a=project(s,p).achievements;assert.equal(a['first-duel'].unlocked,n>=1);assert.equal(a['ten-duels'].unlocked,n>=10);assert.equal(a['ten-duels'].progress,Math.min(n,10));}
 const pairs=[['talk','talk-20',20],['mime','mime-20',20],['draw','draw-20',20],['sing','sing-10',10],['yesno','yesno-10',10],['secret','secret-10',10],['approx','approx-10',10]];
 for(const [mode,key,threshold]of pairs)for(const n of [threshold-1,threshold,threshold+1]){
  t.modes[mode]={rounds:n,success:n};const a=project(s,p).achievements[key];assert.equal(a.unlocked,n>=threshold);assert.equal(a.progress,Math.min(n,threshold));
 }
 for(const mode of ['talk','mime','draw','sing','yesno','secret','blitz','approx'])t.modes[mode]={rounds:20,success:5};
 t.modes.talk.success=20;t.modes.mime.success=4;
 let a=project(s,p).achievements;assert.equal(a['all-eight'].progress,39);assert.equal(a['all-eight'].unlocked,false);
 t.modes.mime.success=5;assert.equal(project(s,p).achievements['all-eight'].unlocked,true);
 t.modes={talk:{rounds:10,success:8},mime:{rounds:20,success:16},draw:{rounds:9,success:9}};
 assert.equal(project(s,p).stats.duel.strongMode.id,'mime');
});
test('history series follows completed participant order, ties reset, and reservation gaps are not games',()=>{
 const s=blank([id(1),id(2),id(3)]),p=id(1),other=id(2);
 s.settledThrough=30;
 const r=(sequence,profileIds,scores)=>({sequence,profileIds,scores,completedAt:sequence,turns:12});
 s.recent=[r(1,[p,other],[4,6]),r(4,[id(2),id(3)],[1,0]),r(6,[p,other],[5,4]),r(9,[p,id(3)],[3,2]),r(15,[p,other],[2,1])];
 let a=project(s,p).achievements;assert.equal(a['three-straight'].unlocked,true);assert.equal(a.turnaround.unlocked,true);
 s.recent.splice(3,0,r(8,[p,id(3)],[2,2]));a=project(s,p).achievements;assert.equal(a['three-straight'].unlocked,false);
 s.recent=[r(1,[p,other],[4,6])];s.achievements.duels=[{sequence:25,profileIds:[p,other],scores:[7,6],awardTo:'setter',maxDeficit:[0,1],assigned:[10,10],success:[10,9],blitzFull:[false,false]}];
 assert.equal(project(s,p).achievements.turnaround.unlocked,false,'unknown gap between retained sources');
 s.achievements.legacyDuels=s.recent.slice();assert.equal(project(s,p).achievements.turnaround.unlocked,true,'explicit migrated suffix then permanent facts');
});
test('duel facts only final corrected scores, exact 3/3 vs legacy 5, shared recipients, negative delta',()=>{
 const participants=[{id:id(1)},{id:id(2)}],match={matchId:storeId+':1',profileMatch:{storeId,sequence:1,participants},phase:'results',reviewConfirmed:true,resultReviewVersion:1,roundIndex:4,startingTeamIndex:0,awardPolicyVersion:1,awardTo:'setter',scores:[3,0],history:[
  {mode:'blitz',setterIndex:0,recipientIndex:0,awarded:2,taskSuccess:true,review:{round:{blitzRequired:3},result:{blitzCorrect:3}}},
  {mode:'blitz',setterIndex:1,recipientIndex:1,awarded:1,taskSuccess:true,rulesVersion:3,blitzWords:['1','2','3','4','5']},
  {mode:'approx',setterIndex:0,assignedIndices:[0,1],recipients:[0],deltas:[1,0]},
  {mode:'talk',setterIndex:1,recipientIndex:1,awarded:-1,taskSuccess:false}
 ]};
 const fact=engine.duelFact(match);assert.deepEqual(fact.assigned,[2,3]);assert.deepEqual(fact.success,[2,1]);assert.deepEqual(fact.blitzFull,[true,false]);assert.deepEqual(fact.maxDeficit,[0,3]);
 assert.throws(()=>engine.duelFact({...match,reviewConfirmed:false}));assert.throws(()=>engine.duelFact({...match,scores:[99,0]}));
 assert.throws(()=>engine.validateDuelFact({...fact,assigned:[0,0]}));assert.throws(()=>engine.validateDuelFact({...fact,word:'not compact'}));
});
test('team receipt does not count numeric old tie, and review correction leaves actual additional marker',()=>{
 const g={phase:'results',reviewConfirmed:true,teamFormat:{profileBinding:{}},roundIndex:4,scores:[2,0],teamModePolicyVersion:1,finishType:'score',additionalTurnsFrom:2,history:[
 {setterIndex:0,recipientIndex:0,awarded:1},{setterIndex:1,recipientIndex:1,awarded:0},{setterIndex:0,recipientIndex:0,awarded:1},{setterIndex:1,recipientIndex:1,awarded:0}]};
 assert.equal(engine.teamFact(g).extra,true);
 assert.equal(engine.teamFact({...g,additionalTurnsFrom:null}).extra,false);
 assert.throws(()=>engine.teamFact({...g,tournamentFinishVersion:1}));
 assert.throws(()=>engine.validateTeamFact({extra:true,maxDeficit:[-1,0]}));
});
test('ordinary team ledger excludes tournament matches, resists duplicate IDs and combines real role totals',()=>{
 const data=bridgeFixtures(demo.fixtures.filter(m=>m.id.startsWith('ds-pa-team'))),p=getId('ds'),actual=project(data.store,p,data);
 assert.equal(actual.stats.team.games,7);assert.equal(actual.stats.team.wins,5);assert.equal(actual.achievements['partner-five'].progress,5);
 assert.equal(actual.achievements['team-balance'].progress,20);
 const duplicate=project(data.store,p,{...data,teamResults:[data.teamResults[0],...data.teamResults.slice(1)]});
 assert.equal(duplicate.stats.team.games,7);
 const tampered={...data.teamResults[0],scores:[0,100]};
 assert.throws(()=>project(data.store,p,{...data,teamResults:[data.teamResults[0],tampered]}));
});
