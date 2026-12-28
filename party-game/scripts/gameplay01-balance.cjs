'use strict';
// Deterministic production-selector audit, not a browser or physical-phone playthrough.
// No writes unless the caller redirects stdout.
const assert=require('node:assert/strict');
const {createSimulation}=require('./game-simulation.cjs');
function audit(){
 const h=createSimulation(0x71a1ce);
 h.context.check=(v,why)=>assert.ok(v,why);
 return JSON.parse(h.eval(`JSON.stringify((()=>{
  options.modes=['talk'];newGame();game.modes=DEFAULT_MODES.slice();
  const G=QuipGameplayModifiers,W=QuipGameplayWords,M=QuipGameplayModes,rows=G.rows();
  const levels=['easy','medium','hard'],methods=['talk','mime','draw','blitz','sing','yesno'];
  const settings=sanitizeModifierSettings({difficulty:'mixed',opponentChoice:true,doubleEnabled:true,doubleChance:100});
  game.teamFormat={format:'teams-2x2'};game.modifierSettings=settings;game.modifierChance=100;
  const allKeys=rows.map(r=>'modifier:v3:id:'+r.id),real=new Map(),fixed=[];
  const base=(methodId,difficulty)=>({modeId:methodId,methodId,difficulty,complications:true,memory:taskMemory});
  const ctx=Object.assign({},game); // fixed rules/method/edition for coverage witness lookup
  function prepared(method,level){
   const key=method+'/'+level;if(real.has(key))return real.get(key);
   const p=editorialPool(ctx,method,level);
   const q=base(method,level);q.card=p[0];q.blitzCards=[];
   if(method==='blitz'){
    const a=editorialPool(ctx,'talk',level),b=editorialPool(ctx,'draw',level),c=editorialPool(ctx,'mime',level);
    const sets=[a,b,c].map(x=>new Set(x.map(v=>v.id)));
    q.blitzCards=p.filter(r=>sets.every(s=>s.has(r.id))).slice(0,3);
    if(q.blitzCards.length<3)q.blitzCards=p.filter(r=>sets[0].has(r.id)&&sets[1].has(r.id)).slice(0,3);
    check(q.blitzCards.length===3,'test deck has cross-method words');q.card=q.blitzCards[0];
   }
   real.set(key,{rows:p,req:q});return real.get(key);
  }
  for(const method of methods)for(const level of levels)fixed.push(prepared(method,level).req);
  // 50,040 independent draws; mix roles, chance/tier/groups. Keep previous family
  // per stream so immediate-repeat prevention is exercised without measuring exhaustion
  // of one artificially 50,000-turn match. Real match exhaustion has separate tests.
  const stats={seed:0x71a1ce,choices:0,single:0,double:0,none:0,byMode:{},byFamily:{},byRole:{},byTier:{},byChance:{},pairHits:{}},
   bump=(o,k)=>{o[k]=(o[k]??0)+1;}, streams=new Map();
  for(let i=0;i<50040;i++){
   const ix=Math.floor(Math.random()*fixed.length),r=fixed[ix],format=i%3,rate=[10,20,100][Math.floor(i/3)%3],lvl=['party','easy','medium','hard','mixed'][Math.floor(i/9)%5];
   game.teamFormat=format===2?{format:'teams-2x2'}:null;game.awardTo=format===1?'guesser':'setter';game.modifierChance=rate;
   const disable=Math.floor(i/45)%10;
   game.modifierSettings={...settings,difficulty:lvl,doubleEnabled:i%4!==0,doubleChance:[20,100][i%2],groups:settings.groups.filter((_,k)=>disable!==k)};
   const req=i%11===0&&['talk','mime','draw','sing','yesno'].includes(r.methodId)?{...r,modeId:'secret'}:i%29===0?{...r,modeId:'approx',methodId:'approx'}:r;
   const key=[format,req.modeId,req.methodId,lvl,disable,rate].join(':');
   game.modifierRecent=streams.get(key)??[];game.taskHistory={partyId:1,seen:[]};
   const result=choosePartyModifier(game,req,Math.random);stats.choices++;bump(stats.byMode,req.modeId);
   const count=result.conditions.length;stats[['none','single','double'][count]]++;bump(stats.byChance,rate+':'+count);
   if(count===2){check(game.modifierSettings.doubleEnabled,'double disabled');bump(stats.pairHits,result.conditions.map(s=>s.id).sort().join('+'));}
   const copy=JSON.parse(JSON.stringify(result.conditions)),snap={...req,conditions:copy};
   check(G.fitsRound(game,snap,req.card,req.blitzCards),'deterministic snapshot checks including deep params');
   for(const c of copy){
    check(c.groups.length&&c.groups.every(g=>game.modifierSettings.groups.includes(g)),'disabled group');
    check(lvl==='mixed'||c.severity===(lvl==='party'?r.difficulty:lvl),'wrong tier');
    check(format===2||c.actor===(format===0?'performer':'guesser'),'wrong beneficiary');
    bump(stats.byFamily,c.family);bump(stats.byRole,c.actor);bump(stats.byTier,c.severity);
   }
   streams.set(key,result.recent);
  }
  // Separately force a reachable RNG path for each active ID using an exhausted
  // sibling history and real v8 cards (not synthetic metadata). Card/tier/group
  // gates are still enforced by BOTH the selector and the recovery validator.
  game.teamFormat={format:'teams-2x2'};game.awardTo='setter';game.modifierChance=100;game.modifierRecent=[];
  game.modifierSettings={...settings,doubleEnabled:false};const proofs={},pairProofs=[];
  const only=ids=>({partyId:1,seen:allKeys.filter(k=>!ids.includes(k.slice('modifier:v3:id:'.length)))});
  for(const row of rows){
   const prov=W.rows.includes(row)?W:M.rows.includes(row)?M:null;
   for(const method of row.modes){
    for(const level of levels){
     const x=prepared(method,level),original=x.req,context={...original,match:game,settings:game.modifierSettings};
     const witness=method==='blitz'?original.card:x.rows.find(card=>(!row.requires?.concreteObject||card.meta?.concreteObject===true)&&(!prov||prov.eligible(row,{...context,card})));
     if(!witness)continue;
     const req={...original,card:witness};
     game.taskHistory=only([row.id]);const result=choosePartyModifier(game,req,()=>0);
     if(!result.conditions.some(c=>c.id===row.id))continue;
     check(G.fitsRound(game,{...req,conditions:result.conditions},req.card,req.blitzCards),'unrestorable '+row.id);
     proofs[row.id]=[method,level,witness.id];break;
    }if(proofs[row.id])break;
   }
   check(proofs[row.id],'unreachable active ID '+row.id);
  }
  game.modifierSettings={...settings,doubleEnabled:true,doubleChance:100};
  for(const targets of G.pairs){
   const a=proofs[targets[0]],method=a[0],level=targets.includes('v2-nouns-only')?'hard':a[1],x=prepared(method,level),
    req={...x.req,card:targets.includes('v2-nouns-only')?x.rows.find(W.familiarForPair):targets.includes('g01-advert')?x.rows.find(c=>W.eligible(W.rows.find(r=>r.id==='g01-advert'),{card:c,methodId:'talk'})):x.rows.find(r=>r.id===a[2])};
   check(req.card,'no real pair card '+targets);game.taskHistory=only(targets);
   let two=null;
   for(let j=0;j<320&&!two;j++){const v=choosePartyModifier(game,req);if(v.conditions.length===2)two=v.conditions;}
   check(two&&targets.every(id=>two.some(r=>r.id===id)),'unreachable pair '+targets);
   check(G.fitsRound(game,{...req,conditions:two},req.card,req.blitzCards),'pair restoration '+targets);
   pairProofs.push({ids:two.map(c=>c.id),method,level,card:req.card.id});
  }
  return {...stats,activeRules:rows.length,reachable:Object.keys(proofs).length,witnesses:proofs,pairs:pairProofs};
 })())`));
}
if(require.main===module)console.log(JSON.stringify(audit(),null,2));
module.exports={audit};
