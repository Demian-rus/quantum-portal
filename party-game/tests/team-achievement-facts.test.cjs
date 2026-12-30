'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
const {createSimulation}=require('../scripts/game-simulation.cjs');
const S=require('../team-statistics.js'),Storage=require('../team-storage.js');
const plain=x=>JSON.parse(JSON.stringify(x));
function fixture(seed=1932){
 const h=createSimulation(seed);
 if(h.eval('typeof QuipAchievements')==='undefined')vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../achievement-engine.js'),'utf8'),h.context);
 h.eval(`QuipTeamsEngine.install();
  const E=QuipTeamsEngine,people=['Аня','Вера','Лев','Саша'].map((name,i)=>({name,id:String(i+1).repeat(32),color:['green','cyan','blue','pink'][i]}));
  const binding={version:1,storeId:'a'.repeat(32),participants:[people.slice(0,2),people.slice(2)]};
  let rec;
  function opts(extra={}){return {...options,modes:['talk'],difficulty:'easy',complications:false,riskRounds:false,finishType:'rounds',rounds:20,...extra};}
  function use(record){rec=record;game=record.game;options=record.options;taskMemory=record.taskMemory;}
  function start(extra={},names=undefined){use(E.createRecord(opts(extra),null,{id:'achievement-team-confirmed-001',random:()=>.1,profileBinding:binding,teamNames:names}));}
  function tournament(){const frozen=E.freezeTournamentSettings(opts({rounds:4})),players=people.map(p=>({name:p.name,color:p.color,profileId:p.id,storeId:binding.storeId}));const leg={matchId:'achievement-tournament-leg-001',teams:binding.participants.map(pair=>pair.map(p=>p.id)),opening:{teamIndex:0,setterPlayerIndices:[0,1]}};use(E.createTournamentRecord({...frozen,match:leg,players}));}
  const snap=()=>({...rec,game,taskMemory});persist=()=>true;render=()=>{};sfx=()=>{};toast=e=>{throw Error(e)};saveCompletedProfileResult=()=>{};
  commitReviewState=(next,memory=taskMemory)=>{const prior=snap(),after=E.finalizeRecord({...rec,game:next,taskMemory:memory});if(!E.validateTransition(prior,after))throw Error('Rejected transition');use(after);return true;};
  function play(success){roll();if(game.phase==='rolling')game.phase='task';if(gpBriefPending(game.current))gpBriefAction('gp-brief-done',game.current);toggleWord();startTimer();if(game.phase==='countdown')beginAutomaticRound();recordAnswer(success,true);E.validateRecord(snap());}
  function correct(index,choice){const next=reviewCopy(game);next.history[index]=changeReviewedOutcome(next.history[index],choice);const out=replayResultHistory(next);next.history=out.history;next.scores=out.scores;next.tiebreak=out.tiebreak;next.reviewRevision++;commitReviewState(next);}
 `);return h;
}
function comeback(h){h.eval('start();for(let i=0;i<20;i++)play(i<8?i%2===1:i%2===0)');assert.equal(h.eval('game.phase'),'review');assert.deepEqual(plain(h.eval('game.scores')),[6,4]);}
test('new receipt comes from confirmed corrected native history only; once-only immutable replay',()=>{
 const h=fixture();comeback(h);
 assert.equal(h.eval('snap().profileResults.length'),0);
 assert.throws(()=>h.eval('QuipTeamStatistics.result(game,{achievementFacts:true})'));
 h.eval('correct(1,"failed")');assert.deepEqual(plain(h.eval('game.scores')),[6,3]);assert.equal(h.eval('snap().profileResults.length'),0);
 h.eval('confirmReviewedResults()');const final=plain(h.eval('snap()')),r=final.profileResults[0];
 assert.equal(final.game.reviewConfirmed,true);assert.equal(r.version,3);assert.deepEqual(r.teamNames,['Команда 1','Команда 2']);assert.deepEqual(r.achievementFacts,{extra:false,maxDeficit:[3,3]});
 assert.equal(h.eval('E.validateRecord(snap())'),true);assert.equal(h.eval('JSON.stringify(E.finalizeRecord(snap()))'),JSON.stringify(final));
 // A valid-shaped but false fact cannot pass replay validation.
 h.context.tamper=JSON.stringify(final);assert.throws(()=>h.eval('var altered=JSON.parse(tamper);altered.profileResults[0].achievementFacts.maxDeficit[0]=4;E.validateRecord(altered)'));
 for(const invalid of [{...r,achievementFacts:{extra:false,maxDeficit:[-1,2]}},{...r,achievementFacts:{extra:false,maxDeficit:[2,2],extraField:true}},{...r,achievementFacts:{extra:'false',maxDeficit:[2,2]}},{...r,tiebreak:true,achievementFacts:{extra:true,maxDeficit:[0,0]}},{...r,version:2}])assert.throws(()=>S.validateResult(invalid));
 assert.deepEqual(S.merge([r],[plain(r)]),[r]);assert.throws(()=>S.merge([r],[{...r,achievementFacts:{extra:false,maxDeficit:[3,4]}}]));
});
test('actual four-point comeback and native paired extra turns survive archive replacement',()=>{
 const h=fixture();comeback(h);h.eval('confirmReviewedResults()');const first=plain(h.eval('snap()'));assert.deepEqual(first.profileResults[0].achievementFacts,{extra:false,maxDeficit:[4,2]});
 h.eval('var first=snap();use(E.createRecord(opts({finishType:"score",targetScore:15,rounds:100}),null,{id:"achievement-team-confirmed-002",random:()=>.1,profileBinding:binding,previous:first}));for(let i=0;i<30;i++)play(true);confirmReviewedResults()');
 assert.equal(h.eval('game.additionalTurnsFrom'),30);assert.equal(h.eval('snap().profileResults.length'),1);assert.equal(h.eval('game.phase'),'ready');
 h.eval('play(true);var enteredExtra=reviewCopy(snap());play(false);confirmReviewedResults()');const next=plain(h.eval('snap()'));assert.deepEqual(next.game.scores,[16,15]);assert.deepEqual(next.profileResults[0],first.profileResults[0]);assert.deepEqual(next.profileResults[1].achievementFacts,{extra:true,maxDeficit:[0,1]});
 assert.equal(h.eval('E.validateRecord(snap())'),true);assert.equal(h.eval('E.validateRecordJSON(JSON.stringify(snap()))'),true);
 // Standalone imports cannot substantiate facts from an absent replay, but
 // must reject structurally impossible claims of paired extra play.
 const actual=next.profileResults[1];assert.deepEqual(S.validateResult(actual),actual);
 function withTurns(turns,sharedTurns=0){
  const roles=Array.from({length:4},()=>({setter:0,guesser:0,shared:sharedTurns}));
  for(let i=0;i<turns-sharedTurns;i++){roles[i%4].setter++;roles[(i+1)%4].guesser++;}
  const modes=roles.map(({setter,guesser,shared})=>({talk:{setter,guesser,setterSuccess:0,guesserSuccess:0,shared:0},...(shared?{approx:{setter:0,guesser:0,setterSuccess:0,guesserSuccess:0,shared}}:{})}));
  return {...actual,turns,sharedTurns,roles,modes};
 }
 for(const row of [withTurns(3),withTurns(2),withTurns(32,1),{...actual,scores:[15,15]},{...actual,tiebreak:true}]){
  // The facts-only restriction must not retroactively invalidate v2 rows.
  const {achievementFacts,...old}=row;assert.doesNotThrow(()=>S.validateResult({...old,version:2}));
  assert.throws(()=>S.validateResult(row));
 }
 assert.doesNotThrow(()=>S.validateResult(withTurns(4)));
 // The immutable marker records actual paired extra play. The final review
 // can still correct a preceding result; a now non-tied prefix is legitimate.
 h.eval('use(enteredExtra);correct(1,"failed");play(false);confirmReviewedResults()');
 const corrected=plain(h.eval('snap()'));assert.deepEqual(corrected.game.scores,[16,14]);assert.equal(corrected.game.additionalTurnsFrom,30);assert.deepEqual(corrected.profileResults[1].achievementFacts,{extra:true,maxDeficit:[0,2]});
});
test('v1/v2 ledger rows remain exact historical receipts and are never silently enriched',()=>{
 for(const [names,version] of [[undefined,1],[['Север','Юг'],2]]){
  const h=fixture();h.context.names=names;h.eval('start({rounds:4},names);for(let i=0;i<4;i++)play(i!==1);confirmReviewedResults();var legacy={...snap(),profileResults:[QuipTeamStatistics.result(game)]}');
  assert.equal(h.eval('legacy.profileResults[0].version'),version);assert.equal(h.eval('E.validateRecord(legacy)'),true);assert.equal(h.eval('JSON.stringify(E.finalizeRecord(legacy))===JSON.stringify(legacy)'),true);
  h.eval('var next=E.createRecord(opts({rounds:4}),null,{id:"achievement-team-replacement-01",random:()=>.1,profileBinding:binding,previous:legacy})');
  assert.equal(h.eval('E.validateReplacement(legacy,next)'),true);assert.equal(h.eval('JSON.stringify(next.profileResults)===JSON.stringify(legacy.profileResults)'),true);
  assert.equal(h.eval('E.validateTransition(legacy,{...legacy,profileResults:[QuipTeamStatistics.result(game,{achievementFacts:true})]})'),false);
 }
});
test('tournament leg final never contributes ordinary event receipt',()=>{
 const h=fixture();h.eval('tournament();for(let i=0;i<4;i++)play(i!==1);confirmReviewedResults()');assert.equal(h.eval('game.phase'),'results');assert.deepEqual(plain(h.eval('E.finalizeRecord(snap()).profileResults')),[]);assert.throws(()=>h.eval('QuipTeamStatistics.result(game,{achievementFacts:true})'));
});
test('native team transaction commits one receipt with exact match and rejects stale duplicate',async()=>{
 const h=fixture();comeback(h);const before=plain(h.eval('snap()'));h.eval('confirmReviewedResults()');const after=plain(h.eval('snap()'));
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};let tail=Promise.resolve();const exclusive=fn=>{const p=tail.then(fn);tail=p.catch(()=>{});return p;};let committedRaw=null;
 const receipt={read:async()=>committedRaw,write:async(expected,next)=>{assert.equal(committedRaw,expected);committedRaw=next;}};
 const callVM=(name,...args)=>{h.context.args=JSON.stringify(args);return h.eval('E.'+name+'(...JSON.parse(args))')};
 const store=Storage.create({storage,exclusive,receipt,digest:async s=>crypto.createHash('sha256').update(s).digest('hex'),validateMatch:record=>callVM('validateRecord',record),validateTransition:(a,b)=>callVM('validateTransition',a,b),validateReplacement:(a,b)=>callVM('validateReplacement',a,b)});
 const start=await store.commit({expectedRaw:null,match:before});assert.equal(start.match.profileResults.length,0);
 const results=await Promise.allSettled([store.commit({expectedRaw:start.raw,match:after}),store.commit({expectedRaw:start.raw,match:after})]);assert.deepEqual(results.map(x=>x.status),['fulfilled','rejected']);
 const loaded=await store.load();assert.equal(loaded.match.game.reviewConfirmed,true);assert.deepEqual(loaded.match.profileResults,after.profileResults);assert.equal(loaded.match.profileResults.length,1);
});
