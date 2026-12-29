'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const T=require('../tournament-math.js');
const native=require('../team-format.js');
const ids=['саша-ID','ирина-ID','вера-ID','лев-ID'];
const idFactory=i=>'test-tournament-match-'+i;
const draw=(players=ids,opts={})=>T.createPlan(players,{random:()=>0.99999,idFactory,...opts});
const permutations=a=>a.length===0?[[]]:a.flatMap((v,i)=>permutations(a.filter((_,k)=>k!==i)).map(rest=>[v,...rest]));
const first=({teams,opening:o})=>teams[o.teamIndex][o.setterPlayerIndices[o.teamIndex]];
const results=(scores,winners)=>scores.map((s,matchIndex)=>({matchIndex,scores:s,winnerSide:winners[matchIndex]}));
const clone=o=>JSON.parse(JSON.stringify(o));

test('24 equiprobable Fisher–Yates paths produce all 24 four-ID permutations; all 96 allowed opening patterns can be selected',()=>{
 const permutationsSeen=new Set();
 for(let a=0;a<4;a++)for(let b=0;b<3;b++)for(let c=0;c<2;c++){
  const patterns=new Set(),omissions=new Map();
  for(let k=0;k<96;k++){
   const draws=[(a+.5)/4,(b+.5)/3,(c+.5)/2,(k+.5)/96];
   const plan=draw(ids,{random:()=>draws.shift()});
   assert.equal(draws.length,0);
   assert.equal(T.validatePlan(ids,plan),true);
   const starters=new Set(plan.map(first));assert.equal(starters.size,3);
   const missed=ids.find(id=>!starters.has(id));omissions.set(missed,1+(omissions.get(missed)||0));
   const openerCounts=new Map(ids.map(id=>[id,0]));
   for(const leg of plan)leg.teams.forEach((side,i)=>{const id=side[leg.opening.setterPlayerIndices[i]];openerCounts.set(id,openerCounts.get(id)+1);});
   assert.deepEqual([...openerCounts.values()].sort(),[1,1,2,2]);
   patterns.add(JSON.stringify(plan.map(leg=>leg.opening)));
   permutationsSeen.add(JSON.stringify(plan[0].teams.flat()));
  }
  assert.equal(patterns.size,96);assert.deepEqual([...omissions.values()],[24,24,24,24]);
 }
 assert.equal(permutationsSeen.size,24);
});

test('24 permutations × 6 match orders × 8 outcomes: partner and ranking invariants after every prefix',()=>{
 let checked=0;
 const distributions=new Map();
 for(const permutation of permutations(ids))for(const order of permutations([0,1,2])){
  const base=draw(permutation),plan=order.map(i=>base[i]);
  assert.equal(T.validatePlan(ids,plan),true);
  for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){
   let together=0,opposed=0;
   for(const {teams} of plan){
    assert.deepEqual([...teams.flat()].sort(),[...ids].sort());
    if(teams.some(t=>t.includes(ids[a])&&t.includes(ids[b])))together++;
    else opposed++;
   }
   assert.equal(together,1);assert.equal(opposed,2);
  }
  for(let mask=0;mask<8;mask++){
   const wins=plan.map((_,i)=>(mask>>i)&1);
   const res=results(wins.map(w=>w?[5,6]:[6,5]),wins);
   for(let n=0;n<=3;n++){
    const rows=T.standings(ids,plan,res.slice(0,n));
    assert.equal(rows.reduce((sum,p)=>sum+p.diff,0),0);
    assert.equal(rows.reduce((sum,p)=>sum+p.wins,0),2*n);
    assert.equal(rows.reduce((sum,p)=>sum+p.losses,0),2*n);
    for(const row of rows){
     assert.equal(row.wins+row.losses,n);
     assert.equal(row.pointsFor+row.pointsAgainst,11*n);
     assert.equal(row.diff,row.pointsFor-row.pointsAgainst);
     const better=rows.filter(x=>x.wins>row.wins||x.wins===row.wins&&x.diff>row.diff);
     assert.equal(row.rank,better.length+1);
    }
    if(n===3){const key=rows.map(p=>p.wins).join('');distributions.set(key,(distributions.get(key)||0)+1);}
   }
   checked++;
  }
 }
 assert.equal(checked,1152);assert.deepEqual(Object.fromEntries(distributions),{'3111':576,'2220':576});
});

test('balanced native roles at every length and across all 96 admissible openings',()=>{
 for(let k=0;k<96;k++){
  const draws=[.999,.999,.999,(k+.5)/96],plan=draw(ids,{random:()=>draws.shift()});
  const headers=plan.map(p=>{
   const h=native.create(p.teams,{id:p.matchId});
   return native.validate({...h,opening:p.opening});
  });
  for(const length of [8,12,20]){
   const counts=new Map(ids.map(id=>[id,[0,0]]));
   for(const header of headers)for(let t=0;t<length;t++){
    const role=native.roles(header,t);counts.get(role.setterName)[0]++;counts.get(role.guesserName)[1]++;
   }
   for(const count of counts.values())assert.deepEqual(count,[length*3/4,length*3/4]);
  }
 }
});

test('after each confirmed match the published example gives manually verified standings',()=>{
 const plan=draw(),r=results([[8,5],[7,6],[4,9]],[0,0,1]);
 assert.deepEqual(plan.map(p=>p.teams),[[[ids[0],ids[1]],[ids[2],ids[3]]],[[ids[0],ids[2]],[ids[1],ids[3]]],[[ids[0],ids[3]],[ids[1],ids[2]]]]);
 const summarize=rows=>rows.map(x=>[x.profileId,x.rank,x.wins,x.losses,x.diff,x.pointsFor,x.pointsAgainst]);
 assert.deepEqual(summarize(T.standings(ids,plan,r.slice(0,1))),[
  [ids[0],1,1,0,3,8,5],[ids[1],1,1,0,3,8,5],[ids[2],3,0,1,-3,5,8],[ids[3],3,0,1,-3,5,8]]);
 assert.deepEqual(summarize(T.standings(ids,plan,r.slice(0,2))),[
  [ids[0],1,2,0,4,15,11],[ids[1],2,1,1,2,14,12],[ids[2],3,1,1,-2,12,14],[ids[3],4,0,2,-4,11,15]]);
 const expected=[[ids[1],1,2,1,7,23,16],[ids[2],2,2,1,3,21,18],[ids[0],3,2,1,-1,19,20],[ids[3],4,0,3,-9,15,24]];
 assert.deepEqual(summarize(T.standings(ids,plan,r)),expected);
 assert.deepEqual(summarize(T.standings(ids,plan,r.toReversed())),expected);
});
test('shared places and zero-difference external tiebreak; native decisive point counted exactly once',()=>{
 const plan=draw(),r=results([[6,5],[6,5],[5,6]],[0,0,1]);
 const tied=T.standings(ids,plan,r);
 assert.deepEqual(tied.map(x=>[x.rank,x.wins,x.diff]),[[1,2,1],[1,2,1],[1,2,1],[4,0,-3]]);
 const swapped=T.standings([...ids].reverse(),plan,r);
 for(const id of ids)assert.equal(swapped.find(r=>r.profileId===id).rank,tied.find(r=>r.profileId===id).rank);
 assert.deepEqual(T.standings(ids,plan,results([[5,5]],[1])).map(x=>[x.wins,x.diff]),[[1,0],[1,0],[0,0],[0,0]]);
 assert.deepEqual(T.standings(ids,plan,results([[5,6]],[1])).map(x=>[x.wins,x.diff]),[[1,1],[1,1],[0,-1],[0,-1]]);
});

test('rematch always lets the previously omitted player open; restoration never draws',()=>{
 const plan=draw(),missing=ids.find(id=>!plan.map(first).includes(id));
 for(let k=0;k<72;k++){
  const q=[0,.5,.5,(k+.5)/72],next=draw([...ids].reverse(),{random:()=>q.shift(),previousPlan:plan});
  assert(next.map(first).includes(missing));assert(T.standings(ids,next).every(p=>p.wins===0&&p.pointsFor===0));
  const restored=clone(plan);assert(T.validatePlan(ids,restored));assert.deepEqual(restored,plan);
 }
 const other=['n1','n2','n3','n4'];assert(T.validatePlan(other,draw(other,{previousPlan:plan})));
});

test('stable identifiers, not displayed names; inputs unchanged, fresh native IDs and closed invalid draws',()=>{
 const players=ids.map((profileId,i)=>i%2?{id:profileId,name:'Саша'}:{profileId,name:'Саша'}),before=clone(players);
 const plan=T.createPlan(players);assert(T.validatePlan(players,plan));assert.deepEqual(players,before);
 assert.equal(new Set([...plan,...T.createPlan(players)].map(p=>p.matchId)).size,6);
 assert.deepEqual(T.standings(players.map(p=>({...p,name:'Переименован'})),plan).map(r=>r.profileId),ids);
 assert.throws(()=>plan[0].teams[0].reverse(),TypeError);
 for(const bad of [ids.slice(0,3),[...ids,ids[0]],[...ids.slice(1),ids[1]],['',...ids.slice(1)]])assert.throws(()=>draw(bad));
 for(const bad of [NaN,-.01,1,Infinity])assert.throws(()=>draw(ids,{random:()=>bad}));
 assert.throws(()=>draw(ids,{idFactory:()=>'too-short'}));
 assert.throws(()=>draw(ids,{idFactory:()=>'constant-match-id'}));
});
test('restored plan rejects repeated partners, foreign IDs, inconsistent openings and duplicate matches',()=>{
 const valid=draw();
 const corrupt=fn=>{const x=clone(valid);fn(x);assert.throws(()=>T.validatePlan(ids,x));};
 corrupt(p=>{p[0].teams[0]=p[0].teams[1].slice();});
 corrupt(p=>{p[0].teams[0][1]='foreign';});
 corrupt(p=>{p[0].teams=clone(p[1].teams);});
 corrupt(p=>{p[1].matchId=p[0].matchId;});
 corrupt(p=>{p[1].opening.teamIndex=2;});
 corrupt(p=>{p.forEach(l=>{l.opening={teamIndex:0,setterPlayerIndices:[0,0]};});});
 corrupt(p=>{p[0].opening.setterPlayerIndices=new Array(2);});
});
test('invalid or ambiguous scores, duplicate confirmations and foreign IDs cannot alter standings',()=>{
 const p=draw(),ok=results([[1,0]],[0])[0];
 for(const row of [{...ok,matchIndex:3},{...ok,scores:[-1,0]},{...ok,scores:[NaN,0]},{...ok,scores:new Array(2)},
  {...ok,winnerSide:1},{...ok,winnerSide:null},{...ok,matchId:p[1].matchId}]){
  assert.throws(()=>T.standings(ids,p,[row]));
 }
 assert.throws(()=>T.standings(ids,p,[ok,ok]));
 assert.throws(()=>T.standings(ids,p,[{...ok,scores:[Number.MAX_SAFE_INTEGER,0]},{...ok,matchIndex:1}]));
 assert(T.standings(ids,p,[]).every(row=>row.wins===0&&row.rank===1));
});
test('classic browser script entry point exposes only the tournament namespace and roundtrips plain JSON',()=>{
 const sandbox={crypto:globalThis.crypto};
 vm.runInNewContext(fs.readFileSync(require.resolve('../tournament-math.js'),'utf8'),sandbox);
 const restored=clone(sandbox.QuipTournamentMath.createPlan(ids));
 assert(T.validatePlan(ids,restored));assert.equal(sandbox.QuipTournamentMath.standings(ids,restored).length,4);
});
