'use strict';
// Team mode policy acceptance. Legacy records came from the exact previous CI
// candidate (67cc63b) and never use the new record factory to bypass policy.
const test=require('node:test'),assert=require('node:assert/strict');
const {createSimulation}=require('../scripts/game-simulation.cjs');
const legacy=require('./team-modes-legacy.json');
const plain=v=>JSON.parse(JSON.stringify(v));
function harness(seed=1932){
 const h=createSimulation(seed);
 h.eval(`
 QuipTeamsEngine.install();
 const E=QuipTeamsEngine;
 const people=['Аня','Вера','Лев','Саша'].map((name,i)=>({name,profileId:String(i+1).repeat(32),color:['green','cyan','blue','pink'][i],storeId:'a'.repeat(32)}));
 const leg={matchId:'team-modes-new-tournament-01',teams:[people.slice(0,2),people.slice(2)].map(pair=>pair.map(p=>p.profileId)),opening:{teamIndex:0,setterPlayerIndices:[0,1]}};
 let rec;
 function settings(modes=['talk'],extras={}){return {...options,modes,difficulty:'easy',complications:false,riskRounds:false,finishType:'rounds',rounds:4,...extras};}
 function setRecord(r){rec=r;game=r.game;options=r.options;taskMemory=r.taskMemory;}
 function start(modes,extra){setRecord(E.createRecord(settings(modes,extra),[['А','Б'],['В','Г']],{id:'team-modes-new-match-00001',random:()=>.1}));}
 function tournament(modes,extra){const frozen=E.freezeTournamentSettings(settings(modes,extra));setRecord(E.createTournamentRecord({...frozen,match:leg,players:people}));}
 const snap=()=>({...rec,game,taskMemory});
 persist=()=>true;render=()=>{};sfx=()=>{};toast=e=>{lastToast=e};let lastToast='';
 commitReviewState=(next,memory=taskMemory)=>{
  const prior=snap(),after={...rec,game:next,taskMemory:memory};
  if(!E.validateTransition(prior,after))throw Error('Rejected transition');game=next;taskMemory=memory;return true;
 };
 function play(success){
  roll();if(!game.current)throw Error(lastToast||'No round');
  if(game.phase==='rolling')game.phase='task';
  const c=game.current;if(c.modeId==='approx'){revealApprox();awardApprox(success?'both':'none');return;}
  if(gpBriefPending(c)){if(c.conditions.some(x=>x.mechanic==='opponent-letter'&&!x.params.selected))gpBriefAction('gp-letter-0',c);gpBriefAction('gp-brief-done',c);}
  toggleWord();startTimer();if(game.phase==='countdown')beginAutomaticRound();
  if(c.modeId==='blitz'){if(success)for(let i=0;i<3;i++)advanceBlitz(true);if(game.phase==='play')finishTimer('early');judge(success,true);}else recordAnswer(success,true);
  E.validateRecord(snap());
 }
 function load(raw){const parsed=JSON.parse(raw);E.validateRecord(parsed);setRecord(parsed);}
 `);
 return h;
}
test('new format availability filters direct settings/preset but preserves explicitly empty selections',()=>{
 const h=harness();
 assert.deepEqual(plain(h.eval("E.filterNewModes(DEFAULT_MODES,'duel')")),plain(h.eval('DEFAULT_MODES')));
 assert.equal(h.eval("E.modeAvailableForNewFormat('approx','tournament')"),false);
 assert.equal(h.eval("E.modeAvailableForNewFormat('approx','teams-2x2')"),false);
 assert.equal(h.eval("E.modeAvailableForNewFormat('approx','duel')"),true);
 for(const modes of ['[]',"['approx']"])for(const factory of ['start','tournament']){
  assert.throws(()=>h.eval(factory+'('+modes+')'),/Выберите хотя бы один режим/);
 }
 h.eval("start(DEFAULT_MODES);");
 assert.deepEqual(plain(h.eval('game.modes')),plain(h.eval("DEFAULT_MODES.filter(id=>id!=='approx')")));
 assert.equal(h.eval('game.teamModePolicyVersion'),1);assert.equal(h.eval('game.additionalTurnsFrom'),null);
 assert.equal(h.eval("modeAwardAvailability('approx',game).available"),false);
 assert.equal(h.eval("modeAwardAvailability('yesno',game).available"),true);
 assert.equal(h.eval('nextTiebreakQuestion()'),null);
 for(const changed of ["r.game.modes.push('approx')","r.options.modes.push('approx')","delete r.game.teamModePolicyVersion","r.game.teamModePolicyVersion=99","r.game.additionalTurnsFrom=2"]){
  assert.throws(()=>h.eval("var r=reviewCopy(snap());"+changed+";E.validateRecord(r)"),undefined,changed);
 }
 h.eval("const frozen=E.freezeTournamentSettings(settings(DEFAULT_MODES));");
 assert.equal(h.eval("frozen.options.modes.includes('approx')"),false);
 h.context.raw=JSON.stringify(legacy.tournament.frozen);
 assert.throws(()=>h.eval("E.createTournamentRecord({...JSON.parse(raw),match:leg,players:people})"),/закрепите правила/);
});
test('all seven new modes select and settle normally; Secret with modifiers OFF grants no condition or bonus',()=>{
 for(const mode of ['talk','mime','draw','sing','yesno','secret','blitz']){
  const h=harness();h.context.mode=mode;h.eval("start(['approx',mode]);nextTiebreakQuestion=()=>{throw Error('numeric tie accessed')};pullApproxQuestion=()=>{throw Error('numeric task accessed')};");
  h.eval("for(let i=0;i<4;i++){play(true);const c=game.history.at(-1).review.round;if(c.modeId!==mode||c.methodId==='approx'||c.complication||c.modifierPoints||c.conditions.length)throw Error('Wrong task/condition');}confirmReviewedResults();");
  assert.equal(h.eval('game.phase'),'results');assert.equal(h.eval('game.scores[0]===game.scores[1]'),true);
 }
});
test('ordinary target-score tie opens repeated paired additional turns; odd extra turn cannot finish after a review correction',()=>{
 const h=harness();h.eval("start(['talk','approx'],{finishType:'score',targetScore:15,rounds:100});let numeric=0;nextTiebreakQuestion=()=>{numeric++;throw Error('numeric tie accessed')};pullApproxQuestion=()=>{numeric++;throw Error('numeric task accessed')};for(let i=0;i<30;i++)play(true);");
 assert.deepEqual(plain(h.eval('game.scores')),[15,15]);assert.equal(h.eval('game.phase'),'review');
 h.eval('confirmReviewedResults()');assert.equal(h.eval('game.additionalTurnsFrom'),30);assert.equal(h.eval('game.phase'),'ready');
 h.eval('play(true);play(true);confirmReviewedResults();play(true)');
 assert.equal(h.eval('game.roundIndex'),33);assert.equal(h.eval('game.phase'),'ready');
 h.eval("const corrected=reviewCopy(game);for(let i=1;i<10;i+=2)corrected.history[i]=changeReviewedOutcome(corrected.history[i],'failed');const replay=replayResultHistory(corrected);corrected.history=replay.history;corrected.scores=replay.scores;corrected.reviewRevision++;commitReviewState(corrected)");
 assert.equal(h.eval('scoreMatchComplete(game)'),false);
 assert.equal(h.eval('game.additionalTurnsFrom'),30);
 h.eval("play(false);confirmReviewedResults()");
 assert.equal(h.eval('game.phase'),'results');assert.equal(h.eval('numeric'),0);
 assert.equal(h.eval("game.tiebreak===null"),true);
});
test('new tournament tie and repeated tie keep both replies, survive a reload between extra turns, and award only real task points',()=>{
 const h=harness();h.eval("tournament(['talk','approx']);let numeric=0;nextTiebreakQuestion=()=>{numeric++;throw Error('numeric tie accessed')};pullApproxQuestion=()=>{numeric++;throw Error('numeric task accessed')};for(let i=0;i<4;i++)play(true);confirmReviewedResults();for(let i=0;i<2;i++)play(false);confirmReviewedResults();play(true);");
 assert.equal(h.eval('game.additionalTurnsFrom'),4);assert.equal(h.eval('game.roundIndex'),7);
 assert.deepEqual(plain(h.eval('game.scores')),[3,2]);assert.equal(h.eval('game.phase'),'ready');assert.equal(h.eval('numeric'),0);
 const raw=h.eval('JSON.stringify(snap())'),next=harness(902);next.context.raw=raw;next.eval("load(raw);nextTiebreakQuestion=()=>{throw Error('numeric on reload')};pullApproxQuestion=()=>{throw Error('numeric on reload')};");
 assert.equal(next.eval('JSON.stringify(snap())'),raw);next.eval("play(false);confirmReviewedResults()");
 assert.deepEqual(plain(next.eval('E.tournamentResult(snap(),0)')),{matchIndex:0,scores:[3,2],winnerSide:0});
 assert.equal(next.eval('game.history.length'),8);assert.equal(next.eval('game.tiebreak'),null);
});
test('historical open numerical round and frozen old tournament rules remain valid and continue unchanged',()=>{
 const h=harness();h.context.raw=JSON.stringify(legacy['approx-easy']);h.eval('load(raw);roll();if(game.phase==="rolling")game.phase="task";revealApprox();');
 const numeric=h.eval('JSON.stringify(snap())');assert.equal(h.eval("game.current.modeId"),'approx');
 const next=harness();next.context.raw=numeric;next.eval("load(raw);awardApprox('both')");
 assert.deepEqual(plain(next.eval('game.scores')),[1,1]);
 assert.equal(next.eval('game.history[0].mode'),'approx');assert.equal(next.eval('E.validateRecord(snap())'),true);
 const old=harness();old.context.raw=JSON.stringify(legacy.tournament.record);old.eval('load(raw);for(let i=0;i<4;i++)play(true);confirmReviewedResults()');
 assert.equal(old.eval('game.phase'),'tiebreak');old.eval("revealTiebreak();settleTiebreak('a');confirmReviewedResults()");
 assert.deepEqual(plain(old.eval('E.tournamentResult(snap(),0).scores')),[3,2]);
 old.context.raw=JSON.stringify(legacy.tournament.frozen);
 assert.equal(old.eval("E.createTournamentRecord({...JSON.parse(raw),match:leg,players:people,restoreFrozenLegacy:true}).game.teamModePolicyVersion===undefined"),true);
});
test('small eligible deck uses existing oldest fallback; no playable card rolls back the complete selection state without a fake point',()=>{
 const h=harness();h.eval("tournament(['talk','approx']);const pool=editorialPool(game,'talk','easy').slice(0,2),oldPool=editorialPool;editorialPool=(match,mode,level,method)=>mode==='talk'?pool:oldPool(match,mode,level,method);nextTiebreakQuestion=()=>{throw Error('numeric accessed')};for(let i=0;i<4;i++)play(true);confirmReviewedResults();");
 assert.equal(h.eval('new Set(game.history.map(r=>r.cardId)).size'),2);
 const before=h.eval('JSON.stringify(snap())');h.eval('editorialPool=()=>[];roll()');
 assert.equal(h.eval('JSON.stringify(snap())'),before);
 assert.match(h.eval('lastToast'),/Состояние партии сохранено/);
});
