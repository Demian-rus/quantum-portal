'use strict';
// The tournament draw and individual standings. A plan uses profile IDs, never
// mutable display names. Results passed here have already undergone native 2×2
// review: the scorer deliberately does not replay a round or decide a tiebreak.
(function expose(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.QuipTournamentMath=api;
})(globalThis,function tournamentMath(){
 const PARTITIONS=[[[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]]];
 const fail=reason=>{throw Error('TOURNAMENT_MATH: '+reason);};
 const bit=x=>x===0||x===1;
 const exactArray=(value,n)=>Array.isArray(value)&&value.length===n&&Array.from({length:n},(_,i)=>Object.hasOwn(value,i)).every(Boolean);
 const pairKey=pair=>JSON.stringify([...pair].sort());
 const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
 function playerIds(players){
  if(!exactArray(players,4))fail('Нужны ровно четыре профиля.');
  const ids=players.map(p=>typeof p==='string'?p:p?.profileId??p?.id);
  if(ids.some(id=>typeof id!=='string'||!id.trim())||new Set(ids).size!==4)fail('Нужны четыре разных ID профилей.');
  return ids;
 }
 function uniqueMatchId(){
  // Identity generation is independent of the random source used for the draw.
  const bytes=new Uint8Array(16);globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 }
 function pick(n,random){
  if(random!==undefined){
   if(typeof random!=='function')fail('Некорректный источник жеребьёвки.');
   const x=random();if(!Number.isFinite(x)||x<0||x>=1)fail('Случайное значение вне [0,1).');
   return Math.floor(x*n);
  }
  // Reject the short tail, so drawing among 3, 72 or 96 choices has no modulo bias.
  const word=new Uint32Array(1),limit=0x100000000-0x100000000%n;
  do{globalThis.crypto.getRandomValues(word);}while(word[0]>=limit);
  return word[0]%n;
 }
 function firstId(leg){
  const {teamIndex,setterPlayerIndices}=leg.opening;
  return leg.teams[teamIndex][setterPlayerIndices[teamIndex]];
 }
 function validatePlan(players,plan){
  const ids=playerIds(players),roster=new Set(ids),seenPairs=new Set(),matches=new Set(),firsts=new Set(),setters=new Map(ids.map(id=>[id,0]));
  if(!exactArray(plan,3))fail('План должен содержать три встречи.');
  for(const leg of plan){
   if(typeof leg?.matchId!=='string'||!/^[-A-Za-z0-9_]{16,80}$/.test(leg.matchId)||matches.has(leg.matchId))fail('Некорректный или повторный ID встречи.');
   matches.add(leg.matchId);
   if(!exactArray(leg.teams,2)||leg.teams.some(team=>!exactArray(team,2)))fail('В каждой встрече играют две пары.');
   const members=leg.teams.flat();
   if(new Set(members).size!==4||!members.every(id=>roster.has(id)))fail('Состав встречи не совпадает с четырьмя участниками.');
   const o=leg.opening;
   if(!o||!bit(o.teamIndex)||!exactArray(o.setterPlayerIndices,2)||!o.setterPlayerIndices.every(bit))fail('Некорректные первые роли.');
   for(const [side,pair] of leg.teams.entries()){
    const key=pairKey(pair);if(seenPairs.has(key))fail('Пара напарников повторилась.');seenPairs.add(key);
    const id=pair[o.setterPlayerIndices[side]];setters.set(id,setters.get(id)+1);
   }
   firsts.add(firstId(leg));
  }
  if(firsts.size!==3||[...setters.values()].some(n=>n<1||n>2))fail('Первые роли распределены неравномерно.');
  return true;
 }
 function openingAt(mask,i){
  const choice=(mask>>(3*i))&7;
  return {teamIndex:choice>>2,setterPlayerIndices:[(choice>>1)&1,choice&1]};
 }
 // 512 possible starting assignments, 96 of which satisfy both guarantees.
 // Compute the small table once for positions; no per-draw recursion or retry.
 const openings=[];
 for(let mask=0;mask<512;mask++){
  const firsts=new Set(),counts=[0,0,0,0];
  PARTITIONS.forEach((teams,i)=>{
   const o=openingAt(mask,i),setters=teams.map((pair,side)=>pair[o.setterPlayerIndices[side]]);
   setters.forEach(p=>counts[p]++);firsts.add(setters[o.teamIndex]);
  });
  if(firsts.size===3&&counts.every(n=>n===1||n===2))openings.push({mask,omitted:counts.findIndex((_,p)=>!firsts.has(p))});
 }
 function createPlan(players,{random,previousPlan,idFactory=uniqueMatchId}={}){
  const ids=playerIds(players);
  if(typeof idFactory!=='function')fail('Ожидался генератор ID встреч.');
  let previousMissing=null;
  if(previousPlan!=null){
   const oldIds=previousPlan[0]?.teams?.flat();validatePlan(oldIds,previousPlan);
   if(oldIds.every(id=>ids.includes(id))){
    const oldStarts=new Set(previousPlan.map(firstId));previousMissing=ids.find(id=>!oldStarts.has(id));
   }
  }
  // Fisher–Yates: one uniform permutation of four distinct IDs populates all
  // three partitions. No further draws are needed when resuming the tournament.
  for(let i=ids.length-1;i>0;i--){const j=pick(i+1,random);[ids[i],ids[j]]=[ids[j],ids[i]];}
  // If this is a rematch, the person who didn't open last time must open now.
  const allowed=previousMissing===null?openings:openings.filter(v=>ids[v.omitted]!==previousMissing);
  const {mask}=allowed[pick(allowed.length,random)];
  const plan=PARTITIONS.map((pairs,i)=>({
   matchId:idFactory(i),teams:pairs.map(pair=>pair.map(p=>ids[p])),opening:openingAt(mask,i)
  }));
  validatePlan(ids,plan);return freeze(plan);
 }
 function standings(players,plan,results=[]){
  validatePlan(players,plan);
  if(!Array.isArray(results)||results.length>3||!exactArray(results,results.length))fail('Некорректный список результатов.');
  const rows=playerIds(players).map(profileId=>({profileId,wins:0,losses:0,pointsFor:0,pointsAgainst:0,diff:0,rank:0}));
  const byId=new Map(rows.map(row=>[row.profileId,row])),seen=new Set();
  for(const result of results){
   const {matchIndex:i,scores,winnerSide}=result||{};
   if(!Number.isInteger(i)||i<0||i>2||seen.has(i))fail('Неизвестный или повторный результат встречи.');
   if(result.matchId!==undefined&&result.matchId!==plan[i].matchId)fail('ID результата не совпадает с планом.');
   if(!exactArray(scores,2)||!scores.every(s=>Number.isSafeInteger(s)&&s>=0)||!bit(winnerSide))fail('Результат встречи ещё не определён.');
   if(scores[winnerSide]<scores[1-winnerSide])fail('Победитель не соответствует счёту.');
   seen.add(i);
   for(const [side,pair] of plan[i].teams.entries())for(const id of pair){
    const row=byId.get(id);
    if(side===winnerSide)row.wins++;else row.losses++;
    // Count the team's published score for each member. If the tiebreak is
    // external to those points it contributes a win but zero extra difference.
    row.pointsFor+=scores[side];row.pointsAgainst+=scores[1-side];
    if(!Number.isSafeInteger(row.pointsFor)||!Number.isSafeInteger(row.pointsAgainst))fail('Слишком большая сумма очков.');
    row.diff=row.pointsFor-row.pointsAgainst;
   }
  }
  rows.sort((a,b)=>b.wins-a.wins||b.diff-a.diff);
  rows.forEach((row,i)=>{const prev=rows[i-1];row.rank=prev&&prev.wins===row.wins&&prev.diff===row.diff?prev.rank:i+1;});
  return rows;
 }
 return Object.freeze({createPlan,validatePlan,standings});
});
