'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSimulation}=require('../scripts/game-simulation.cjs');
const legacyFixture=require('./team-modes-legacy.json').tournament;
const plain=v=>JSON.parse(JSON.stringify(v));
function fixture(id=224,source,legacy=false){
 const h=createSimulation(id,new Map(),source);h.context.oldTournament=legacy?JSON.stringify(legacyFixture):null;h.eval(`QuipTeamsEngine.install();
 const E=QuipTeamsEngine,store='a'.repeat(32),players=['Ирина','Вера','Лев','Саша'].map((name,i)=>({name,profileId:String(i+1).repeat(32),color:['green','cyan','blue','pink'][i],storeId:store}));
 const leg=(order,i,opening)=>({matchId:'tournament-leg-engine-000'+i,teams:[order.slice(0,2),order.slice(2)].map(pair=>pair.map(j=>players[j].profileId)),opening});
 const first=leg([0,2,1,3],0,{teamIndex:1,setterPlayerIndices:[1,0]});
 const second=leg([0,3,2,1],1,{teamIndex:0,setterPlayerIndices:[1,1]});
 const legacy=oldTournament?JSON.parse(oldTournament):null;const base=legacy?legacy.frozen:E.freezeTournamentSettings({...options,finishType:'rounds',rounds:4,modes:['talk'],difficulty:'easy',complications:false,riskRounds:false});
 let rec;function begin(frozen=base,match=first,memory=null,people=players){rec=legacy&&match===first&&memory===null?reviewCopy(legacy.record):E.createTournamentRecord({...frozen,match,players:people,taskMemory:memory,restoreFrozenLegacy:!!legacy});if(legacy)E.validateRecord(rec);game=rec.game;taskMemory=rec.taskMemory;options=rec.options;}
 const snap=()=>({...rec,game,taskMemory});persist=()=>true;
 commitReviewState=(next,memory=taskMemory)=>{E.validateRecord({...rec,game:next,taskMemory:memory});game=next;taskMemory=memory;return true};
 render=()=>{};sfx=()=>{};toast=e=>{throw Error(e)};
 function play(success){roll();if(game.phase==='rolling')game.phase='task';const c=game.current;if(c.modeId==='approx'){revealApprox();awardApprox(success?'both':'none');return;}
 if(gpBriefPending(c)){if(c.conditions.some(x=>x.mechanic==='opponent-letter'&&!x.params.selected))gpBriefAction('gp-letter-0',c);gpBriefAction('gp-brief-done',c);}
 toggleWord();startTimer();if(game.phase==='countdown')beginAutomaticRound();
 if(c.modeId==='blitz'){if(success)for(let i=0;i<3;i++)advanceBlitz(true);if(game.phase==='play')finishTimer('early');judge(success,true);}else recordAnswer(success,true);
 }
 `);return h;
}
test('pinned tournament factory reuses the planned IDs and opening, does not reread settings, and isolates native statistics',()=>{
 const h=fixture();h.eval(`pinEditorialSelection=setupEditorialPolicy=readTaskDifficultyPreferences=()=>{throw Error('must not refreeze')};begin()`);
 assert.deepEqual(plain(h.eval('rec.teamFormat.opening')), {teamIndex:1,setterPlayerIndices:[1,0]});
 assert.deepEqual(plain(h.eval('rec.teamFormat.profileBinding.participants.map(pair=>pair.map(p=>p.name))')),[['Ирина','Лев'],['Вера','Саша']]);
 assert.equal(h.eval("E.roles(game).setterName"),'Вера');
 assert.deepEqual(plain(h.eval("game.contentPack")),plain(h.eval("base.edition.contentPack")));
 assert.throws(()=>h.eval('E.tournamentResult(snap(),0)'),/не подтверждена/);
 h.eval("for(let i=0;i<4;i++)play(i!==1);confirmReviewedResults()");
 assert.deepEqual(plain(h.eval('E.tournamentResult(snap(),0)')),{matchIndex:0,scores:[1,2],winnerSide:1});
 assert.deepEqual(plain(h.eval('E.finalizeRecord(snap()).profileResults')),[]);
 assert.deepEqual(plain(h.eval('E.finalizeRecord(snap()).archives')),[]);
 assert.equal(h.eval('E.validateRecord(snap())'),true);
 assert.throws(()=>h.eval("E.createTournamentRecord({...base,players,match:{...first,opening:{teamIndex:0,setterPlayerIndices:[0,5]}}})"));
 assert.throws(()=>h.eval("E.createTournamentRecord({...base,players,match:{...first,teams:[first.teams[0],first.teams[0]]}})"));
});
test('fixed legs use the actual shared tiebreak below target: repeated judging, replay, review, once-only decisive point',()=>{
 const h=fixture(224,undefined,true);h.eval('begin();for(let i=0;i<4;i++)play(true)');
 assert.equal(h.eval('game.phase'),'review');assert.deepEqual(plain(h.eval('game.scores')),[2,2]);
 h.eval('confirmReviewedResults()');assert.equal(h.eval('game.phase'),'tiebreak');
 assert.equal(h.eval('E.validateRecord(JSON.parse(JSON.stringify(snap())))'),true);
 h.eval('revealTiebreak();settleTiebreak("same");revealTiebreak();settleTiebreak("a")');
 assert.deepEqual(plain(h.eval('game.scores')),[3,2]);assert.equal(h.eval('game.phase'),'review');
 assert.equal(h.eval('E.validateRecord(JSON.parse(JSON.stringify(snap())))'),true);
 assert.throws(()=>h.eval('E.tournamentResult(snap(),0)'));
 h.eval("confirmReviewedResults();confirmReviewedResults()");assert.deepEqual(plain(h.eval('E.tournamentResult(snap(),0)')),{matchIndex:0,scores:[3,2],winnerSide:0});
 assert.deepEqual(plain(h.eval('replayResultHistory(game).scores')),[3,2]);assert.deepEqual(plain(h.eval('game.history.length')),4);
});
test('when no numeric cards remain, both sides get an entire extra pair, no first-mover sudden death',()=>{
 const h=fixture(224,undefined,true);h.eval('begin();for(let i=0;i<4;i++)play(true);nextTiebreakQuestion=()=>null;confirmReviewedResults()');
 assert.equal(h.eval('game.phase'),'ready');
 h.eval('play(true)');assert.equal(h.eval('game.phase'),'ready');
 h.eval('play(false)');assert.equal(h.eval('game.phase'),'review');
 h.eval('confirmReviewedResults()');assert.deepEqual(plain(h.eval('E.tournamentResult(snap(),0)')),{matchIndex:0,scores:[2,3],winnerSide:1});
});
test('actual Blitz selection remembers all three words through a partner change and pinned rules+edition survive restart',()=>{
 const h=fixture();h.eval(`const frozen=E.freezeTournamentSettings({...base.options,modes:['blitz'],rounds:8});begin(frozen);for(let i=0;i<8;i++)play(i!==0);confirmReviewedResults();
 let oldMem=JSON.parse(JSON.stringify(taskMemory));const firstIds=game.history.flatMap(r=>r.blitzCardIds);
 const stable=JSON.parse(JSON.stringify(frozen));begin(stable,second,oldMem);for(let i=0;i<8;i++)play(i!==0);confirmReviewedResults();`);
 assert.equal(h.eval('new Set(firstIds.concat(game.history.flatMap(r=>r.blitzCardIds))).size'),48);
 assert.equal(h.eval('game.taskHistory.partyId'),2);assert.equal(h.eval('E.validateRecord(snap())'),true);
});
test('two long and duplicate display names do not merge bound identities or alias team labels',()=>{
 const h=fixture();h.eval("const dupe=players.map(p=>({...p,name:'Александра-Екатерина'}));begin(base,first,null,dupe)");
 assert.equal(h.eval('new Set(rec.teamFormat.profileBinding.participants.flat().map(x=>x.id)).size'),4);
 assert.equal(h.eval('new Set(game.teams).size'),2);
 assert.equal(h.eval("game.teams.every(s=>Array.from(s).length<=24)"),true);
});
test('the ordinary 2×2 slot rejects even a perfectly valid tournament, including a warm shared validation cache',async()=>{
 const h=fixture();h.eval('begin();const tournamentRaw=JSON.stringify(snap());const wrappedRaw=JSON.stringify({match:snap()})');
 assert.equal(h.eval('E.validateRecordJSON(tournamentRaw)'),true);
 assert.throws(()=>h.eval('E.validateOrdinaryRecordJSON(tournamentRaw)'),/обычное сохранение/);
 const warm=await h.eval(`E.withRecordValidation(async()=>{for(const [raw,wrapped] of [[tournamentRaw,false],[wrappedRaw,true]]){E.validateRecordJSON(raw,wrapped);try{E.validateOrdinaryRecordJSON(raw,wrapped);return false;}catch(e){if(!e.message.includes('обычное сохранение'))throw e;}}return true;})`);assert.equal(warm,true);
 h.eval("const ordinary=E.createRecord(base.options,[['Один','Два'],['Три','Четыре']],{id:'ordinary-game-validation-001'})");
 assert.equal(h.eval('E.validateOrdinaryRecordJSON(JSON.stringify(ordinary))'),true);
 assert.throws(()=>h.eval("E.validateOrdinaryRecordJSON(JSON.stringify({...ordinary,archives:[E.entry(rec)]}))"),/обычное сохранение/);
 assert.equal(h.eval('scoreMatchComplete({...ordinary.game,roundIndex:4,rounds:4,finishType:"rounds",scores:[2,2]})'),true);
 assert.equal(h.eval('scoreNeedsTiebreak({...ordinary.game,roundIndex:4,rounds:4,finishType:"rounds",scores:[2,2]})'),false);
});
test('result editing may invalidate a tie but never redraw roles, award a stale deciding point or reopen a confirmed native result',()=>{
 const h=fixture(224,undefined,true);h.eval("begin();const originalPlan=JSON.stringify(game.teamFormat);for(let i=0;i<4;i++)play(true);confirmReviewedResults();revealTiebreak();settleTiebreak('a');");
 h.eval("const de=reviewCopy(game);de.history[0]=changeReviewedOutcome(de.history[0],'failed');const updated=replayResultHistory(de);de.history=updated.history;de.scores=updated.scores;de.tiebreak=updated.tiebreak;de.reviewRevision++;commitReviewState(de);confirmReviewedResults();");
 assert.equal(h.eval('game.tiebreak'),null);assert.deepEqual(plain(h.eval('E.tournamentResult(snap(),0).scores')),[2,1]);
 assert.equal(h.eval('JSON.stringify(game.teamFormat)===originalPlan'),true);
 assert.equal(h.eval('E.validateTransition(snap(),{...snap(),game:{...game,phase:"review",reviewConfirmed:false,pendingReview:{version:1}}})'),false);
});

test('valid-looking but changed leg rules and a zeroed cross-leg memory cannot be restored as the frozen tournament',()=>{
 const h=fixture();h.eval('begin();const rawStart=JSON.stringify(snap())');
 for(const code of ["r.game.rounds=12","r.game.duration=90","r.game.complications=true","r.game.difficulty='hard'","r.game.riskRounds=true","r.game.modifierChance=0"]){
  const before=JSON.parse(h.eval('rawStart'));if(code.includes('modifierChance')&&before.game.modifierChance===0)continue;
  assert.throws(()=>h.eval('var r=JSON.parse(rawStart);'+code+';E.validateRecord(r)'),undefined,code);
 }
 h.eval("for(let i=0;i<4;i++)play(i!==1);confirmReviewedResults();begin(base,second,taskMemory);const leg2=JSON.parse(JSON.stringify(snap()));");
 assert.equal(h.eval("const bad=JSON.parse(JSON.stringify(snap()));bad.taskMemory={...bad.taskMemory,parties:[],seen:[]};E.validateTransition(leg2,bad)"),false);
});
