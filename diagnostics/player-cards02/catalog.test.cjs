'use strict';
// Run with node --test diagnostics/player-cards02/catalog.test.cjs.
// Demo-only fixtures; no browser storage or production write.
const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),vm=require('node:vm');
const d=require('./catalog.js'),math=require('../../party-game/tournament-math.js'),teamStats=require('../../party-game/team-statistics.js');
const {awards,profiles,fixtures,evaluate,mk,mixedDuel,team,tournament,sumMatch,BASE,MODES}=d;
const p='p',q='q',a='a',b='b',c='c';
let serial=0;
const t=(n,k=n,mode='talk')=>Array.from({length:n},(_,i)=>mk(mode,i<k));
const duel=(left,right,opts={})=>mixedDuel('test-duel-'+serial++,p,q,left,right,opts);
const td=(left,right,partner=q,opts={})=>team('test-team-'+serial++,p,partner,a,b,left,right,opts);
const tour=(scores,roster=[p,q,a,b])=>tournament('test-tour-'+serial++,roster,scores);
function result(id,recs,who=p){return evaluate(who,recs).achievements[id];}
function check(id,recs,on){const x=result(id,recs);assert.equal(x.unlocked,on,id+' '+JSON.stringify(x));}
function boundary(id,before,at,after){check(id,before,false);check(id,at,true);check(id,after,true);assert(result(id,before).progress<result(id,at).target);assert.equal(result(id,after).progress,result(id,at).target);}

test('40 unique stable catalogue keys, four groups of ten, all IDs reachable; honest profile display',()=>{
 assert.equal(awards.length,40);assert.equal(new Set(awards.map(x=>x.id)).size,40);
 for(const group of ['duel','modes','team','tournament'])assert.equal(awards.filter(x=>x.group===group).length,10,group);
 for(const a of awards){assert(a.condition.length>0&&a.target>=1&&['counter','event'].includes(a.kind));assert.equal(a.kind==='event',a.isEvent);}
 const ds=profiles.find(x=>x.id==='ds');assert.deepEqual([ds.stats.duel.games,ds.stats.duel.wins,ds.stats.duel.losses,ds.stats.duel.draws,ds.stats.duel.winRate],[18,10,6,2,56]);
 assert.deepEqual(ds.stats.duel.strongMode,{id:'mime',name:'Жесты',success:16,rounds:20,rate:80});assert.equal(ds.opened,12);
 assert.equal(profiles.find(x=>x.id==='new').opened,0);assert.equal(profiles.find(x=>x.id==='all').opened,40);
 assert(profiles.find(x=>x.id==='pa').opened>20);assert.equal(profiles.find(x=>x.id==='same-a').name,profiles.find(x=>x.id==='same-b').name);
 assert.notDeepEqual(profiles.find(x=>x.id==='same-a').stats,profiles.find(x=>x.id==='same-b').stats);
 for(const x of profiles){assert.deepEqual(x.achievements,evaluate(x.id,fixtures,d.names).achievements);assert(x.pins.length<=3&&new Set(x.pins).size===x.pins.length);assert(x.pins.every(id=>x.achievements[id].unlocked));assert(!x.title||x.achievements[x.title].unlocked);}
});
test('all positive/negative scenarios per reward with independent fixture data',()=>{
 const full=fixtures.filter(x=>x.id.startsWith('complete-'));const empty=[];
 for(const a of awards){assert.equal(result(a.id,full,'all').unlocked,true,a.id+' positive');assert.equal(result(a.id,empty,'all').unlocked,false,a.id+' negative');}
});
// Reward thresholds, including legitimate saturation if the domain cannot exceed target.
test('duel and mode counter boundaries before / at / after',()=>{
 const wins=Array.from({length:11},()=>duel(t(4,3),t(4,1)));
 boundary('first-duel',[],wins.slice(0,1),wins.slice(0,2));boundary('ten-duels',wins.slice(0,9),wins.slice(0,10),wins);
 boundary('three-straight',wins.slice(0,2),wins.slice(0,3),wins.slice(0,4));
 const one=duel(t(4,3),t(4,1)),two=duel(t(4,1),t(4,3),{awardTo:'guesser'});
 boundary('two-sides',[one],[one,two],[one,two,wins[0]]);
 for(const [id,mode,n] of [['talk-20','talk',20],['mime-20','mime',20],['draw-20','draw',20],['sing-10','sing',10],['yesno-10','yesno',10],['secret-10','secret',10]]){
  const count=x=>[duel(t(x,x,mode),t(x,0,mode))];boundary(id,count(n-1),count(n),count(n+1));
 }
 const approx=x=>[duel(Array.from({length:x},()=>mk('approx',true,{recipients:[0]})),Array.from({length:x},()=>mk('talk',false)))];boundary('approx-10',approx(9),approx(10),approx(11));
 const sampled=x=>[duel(MODES.slice(0,x).map(m=>mk(m,true,{recipients:[0]})),t(x,0))];
 boundary('sampler',sampled(4),sampled(5),sampled(6));
 const cube=x=>{const left=MODES.slice(0,x).flatMap(m=>t(5,5,m).map(r=>m==='approx'?{...r,recipients:[0]}:r));return [duel(left,t(left.length,0))];};
 boundary('all-eight',cube(7),cube(8),[...cube(8),duel(t(1,1,'mime'),t(1,0))]);
});
test('ordinary team and tournament counter boundaries',()=>{
 const teamwins=Array.from({length:6},()=>td(t(8,6),t(8,2)));
 boundary('team-start',[],teamwins.slice(0,1),teamwins.slice(0,2));boundary('partner-five',teamwins.slice(0,4),teamwins.slice(0,5),teamwins);
 const teamRole=n=>{const h=Array.from({length:2*n},()=>mk('talk'));return [td(h,t(h.length,0))];};
 boundary('team-guesser',teamRole(24),teamRole(25),[...teamRole(25),...teamRole(1)]);
 boundary('team-setter',teamRole(24),teamRole(25),[...teamRole(25),...teamRole(1)]);
 boundary('team-balance',teamRole(9),teamRole(10),teamRole(11));
 const partners=[q,c,'other','fourth'].map(partner=>td(t(6,5),t(6,2),partner));
 boundary('partner-variety',partners.slice(0,2),partners.slice(0,3),partners);
 const tours=[tour([[1,0],[1,0],[1,0]]),tour([[1,0],[1,0],[1,0]],[p,'j','k','l']),tour([[1,0],[1,0],[1,0]],[p,'m','n','o'])];
 boundary('finish-tour',[],tours.slice(0,1),tours.slice(0,2));boundary('tour-double',tours.slice(0,1),tours.slice(0,2),tours);
 const four=tour([[1,0],[1,0],[0,1]],[p,'j','k','l']),five=tour([[1,0],[0,1],[0,1]],[p,'j','m','n']),six=tour([[1,0],[1,0],[1,0]],[p,'m','n','o']);
 const three=tours[0];boundary('tour-mix',[three,five],[three,four],[three,four,six]);
});
// Events are derived from roles, confirmed chronological facts, and final edited histories.
test('duel event edge cases and review confirmation',()=>{
 const win=duel(t(6,5),t(6,4)),lose=duel(t(6,4),t(6,5)),draw=duel(t(6,4),t(6,4));
 check('photo-finish',[win],true);check('photo-finish',[lose],false);check('photo-finish',[duel(t(6,6),t(6,4))],false);
 check('turnaround',[lose,win],true);check('turnaround',[win,lose],false);check('turnaround',[lose,{...win,players:[p,'different']}],false);check('turnaround',[lose,draw,win],false);
 check('even',[draw],true);check('even',[win],false);
 const perfect=duel(t(10,10),t(10,1));check('clean-sheet',[perfect],true);check('clean-sheet',[duel(t(9),t(9,0))],false);check('clean-sheet',[duel(t(10,9),t(10,0))],false);
 const come=duel([...t(9,4),...t(11,11)],[...t(9,9),...t(11,4)]);
 const near=duel([...t(8,4),...t(11,11)],[...t(8,8),...t(11,4)]);
 check('comeback',[come],true);assert.deepEqual(sumMatch(come).deficitAt[0],[4,9]);assert.deepEqual(sumMatch(come).scores,[15,13]);check('comeback',[near],false);
 for(const id of ['first-duel','photo-finish'])check(id,[{...win,confirmed:false}],false);
 const edited=structuredClone(win);edited.history[0].success=false;check('photo-finish',[{...win,confirmed:false},edited],false);
 const tie=duel(t(15),t(15),{tiebreakWinner:0,finishType:'score'});check('deciding',[tie],true);check('deciding',[{...tie,tiebreakWinner:1}],false);check('deciding',[{...tie,finishType:'rounds'}],false);
 check('blitz-full',[duel([mk('blitz')],[mk('talk',false)])],true);
 check('blitz-full',[duel([mk('blitz',false)],[mk('talk',false)])],false);
 const legacy=duel([{mode:'blitz',success:true,blitzCorrect:5,blitzRequired:5}],[mk('talk',false)]);check('blitz-full',[legacy],false);
 check('blitz-full',[duel([mk('talk',false)],[mk('blitz',true)])],false); // opponent setter
 const approx=duel([mk('approx',true,{recipients:[1]})],[mk('talk',false)]);assert.equal(result('approx-10',[approx]).progress,0,'personal answer not inferred from other score');
 const secret=duel([mk('secret',true,{methodId:'mime'})],[mk('talk',false)]);assert.equal(result('mime-20',[secret]).progress,0,'nested secret mode never double counted');
 check('three-straight',[win,win,win],false); // same receipt id is counted once
 check('three-straight',[win,{...win,id:'second'},{...win,id:'third'}],true);
 check('three-straight',[win,{...win,id:'second'},draw,{...win,id:'third'}],false);
 assert.throws(()=>evaluate(p,[win,{...win,history:edited.history}]),/conflicting/);
});
test('team event role/confirmation, no legacy approx or tiebreak double count',()=>{
 const both=td(t(6,5),t(6,2));check('double-duty',[both],true);check('double-duty',[td([mk(),mk('talk',false),mk(),mk('talk',false),mk('talk',false),mk('talk',false)],t(6,0))],false);
 const perfect=td(t(6),t(6,2));check('synced',[perfect],true);check('synced',[td(t(5),t(5,0))],false);check('synced',[td(t(6,5),t(6,0))],false);
 const numeric=structuredClone(perfect);numeric.history[0]={mode:'approx',recipients:[0],side:0,setter:0};check('synced',[numeric],false);
 const x=td([...t(15),mk()],[...t(15),mk('talk',false)],q,{extraFrom:30,finishType:'score',targetScore:15});check('team-extra',[x],true);check('team-extra',[{...x,legacyNumericTie:true}],false);check('team-extra',[{...x,extraFrom:null}],false);
 const y=td([...t(5,0),...t(7,7)],[...t(5,4),...t(7,1)]);check('team-return',[y],true);check('team-return',[{...y,confirmed:false}],false);check('team-return',[both],false);
});
test('tournament events: production plan/standings and reachable three-match examples',()=>{
 const shared=tour([[6,3],[6,5],[5,6]]),edge=tour([[0,1],[2,0],[2,0]]),perfect=tour([[1,0],[1,0],[1,0]]),positive=tour([[0,1],[1,0],[5,0]]),triple=tour([[0,1],[1,0],[1,0]]);
 for(const rec of [shared,edge,perfect,positive,triple,...fixtures.filter(x=>x.format==='tournament')]){
  assert.equal(math.validatePlan(rec.players,rec.plan),true);
  assert(rec.results.every(r=>r.scores[0]!==r.scores[1]&&Math.max(...r.scores)<=rec.rounds/2));
  for(let n=0;n<=3;n++)assert.deepEqual(d.standings(rec.players,rec.plan,rec.results.slice(0,n)),math.standings(rec.players,rec.plan,rec.results.slice(0,n)));
 }
 check('shared-cup',[shared],true);check('solo-cup',[shared],false);check('shared-cup',[triple],true);
 assert.equal(math.standings(shared.players,shared.plan,shared.results).filter(x=>x.rank===1).length,2);
 assert.equal(math.standings(triple.players,triple.plan,triple.results).filter(x=>x.rank===1).length,3);
 check('solo-cup',[perfect],true);check('shared-cup',[perfect],false);check('perfect-tour',[perfect],true);check('perfect-tour',[edge],false);
 check('points-edge',[edge],true);check('points-edge',[perfect],false);check('decider-tour',[edge],true);check('decider-tour',[perfect],false);
 check('tour-close',[perfect],true);check('tour-close',[shared],false);check('positive-tour',[positive],true);check('positive-tour',[shared],false);
 for(const key of ['finish-tour','solo-cup','perfect-tour','tour-close'])check(key,[{...perfect,confirmed:false}],false);
 check('finish-tour',[{...perfect,results:perfect.results.slice(0,2)}],false);
 check('tour-double',[perfect,shared,{...perfect,id:'another'}],false);
});
test('fixture mode rewards match the actual v133 config; team projection matches validated production ledger',()=>{
 const sandbox={};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(require.resolve('../../party-game/mode-config.js'),'utf8')+'\nglobalThis.out=QUIP_MODES_V5;',sandbox);
 assert.deepEqual(BASE,Object.fromEntries(Object.entries(sandbox.out).map(([m,c])=>[m,c.basePoints])));
 // Produce canonical ledger rows from our synthetic team history and compare production aggregate.
 const hash=x=>crypto.createHash('md5').update(x).digest('hex'),storeId=hash('demo-store');
 const teamRows=fixtures.filter(r=>r.format==='team').map(r=>{
  const participants=r.teams.map(team=>team.map(id=>({id:hash(id),name:id,color:'cyan'})));
  const native={phase:'results',reviewConfirmed:true,matchId:hash(r.id),scores:sumMatch(r).scores,roundIndex:r.history.length,teamFormat:{teams:r.teams.map((team,i)=>({name:'Команда '+(i+1)})),profileBinding:{version:1,storeId,participants}},history:r.history.map(t=>({mode:t.mode,taskSuccess:t.success,teamRoles:{teamIndex:t.side,setterPlayerIndex:t.setter,guesserPlayerIndex:1-t.setter}}))};
  return teamStats.result(native);
 });
 assert.equal(teamStats.ledger(teamRows).length,teamRows.length);
 for(const p of profiles){
  const native=teamStats.forProfile(teamRows,storeId,hash(p.id)),demo=p.stats.team;
  assert.equal(native.matches,demo.games);assert.equal(native.wins,demo.wins);assert.equal(native.losses,demo.losses);
  assert.equal(Object.values(native.modes).reduce((n,m)=>n+m.setterSuccess,0),demo.setterSuccess);
  assert.equal(Object.values(native.modes).reduce((n,m)=>n+m.guesserSuccess,0),demo.guesserSuccess);
 }
});
