'use strict';
// GAMEPLAY 01. V3 is opt-in per MATCH, never inferred from an installed PWA version.
// Snapshots are plain JSON and validated without random draws or creating new tasks.
const QUIP_G01_GROUPS=Object.freeze(['letters','speech','story','gestures','draw','blitz','sing','guesser']);
function sanitizeModifierSettings(raw){
 const s=raw&&typeof raw==='object'?raw:{};
 return {difficulty:['party','easy','medium','hard','mixed'].includes(s.difficulty)?s.difficulty:'party',
  groups:Array.isArray(s.groups)?QUIP_G01_GROUPS.filter(id=>s.groups.includes(id)):QUIP_G01_GROUPS.slice(),
  doubleEnabled:s.doubleEnabled===true,doubleChance:Number.isFinite(s.doubleChance)?Math.max(0,Math.min(100,Math.round(s.doubleChance/5)*5)):20,
  opponentChoice:s.opponentChoice===true};
}
function gameplayModifiersEnabled(s){return s?.complications===true&&(!Array.isArray(s.modifierSettings?.groups)||s.modifierSettings.groups.length>0);}
const QuipGameplayModifiers=(()=>{
 const levels=['easy','medium','hard'],modeGroup={mime:'gestures',draw:'draw',blitz:'blitz',sing:'sing'};
 // Only these pairs may coexist, in either order. The pair is not an extra bonus.
 const pairs=Object.freeze([
  ['g01-initial-one','v2-hands-still'],['v2-no-r','v2-nouns-only'],['gp-mime-loop','v2-neutral-face'],
  ['v2-straight','v2-other-hand'],['g01-advert','gp-guess-three']
 ].map(Object.freeze));
 const noParams=Object.freeze({}),story=new Set(['v2-first-person','v2-analogy','v2-use-only','v2-negation']);
 const difficultyOf=(settings,level)=>settings.difficulty==='party'?level:settings.difficulty;
 const team=m=>m.teamFormat?.format==='teams-2x2'||m.teamProjectionVersion===1;
 const roleOK=(m,actor)=>team(m)||(m.awardTo==='guesser'?actor==='guesser':actor==='performer');
 const owner=new Map(),registry=new Map();let initialized=false;
 function init(){
  if(initialized)return;
  for(const old of QUIP_MODIFIERS_V2.filter(x=>x.enabled)){
   const row={...old,groups:old.actor==='guesser'?['guesser']:old.id==='v2-no-r'?['letters']:story.has(old.id)?['story']:
     old.modes.some(m=>m==='talk'||m==='blitz')?['speech']:[]};
   registry.set(row.id,row);
  }
  for(const provider of [QuipGameplayWords,QuipGameplayModes]){
   for(const row of provider.rows){
    if(owner.has(row.id)||!row.family||!Array.isArray(row.groups)||!row.groups.every(g=>QUIP_G01_GROUPS.includes(g))||
       !['performer','guesser'].includes(row.actor)||!levels.includes(row.severity)||!Array.isArray(row.modes))throw Error('Invalid G01 catalog: '+row.id);
    registry.set(row.id,row);owner.set(row.id,provider);
   }
  }
  initialized=true;
 }
 const effectiveGroups=(row,ctx)=>[...new Set([...row.groups,...(modeGroup[ctx.methodId]?[modeGroup[ctx.methodId]]:[])])];
 function eligible(row,ctx){
  if(ctx.modeId==='approx'||!row.modes.includes(ctx.methodId)||!roleOK(ctx.match,row.actor))return false;
  const tier=difficultyOf(ctx.settings,ctx.difficulty);
  if(tier!=='mixed'&&tier!==row.severity||!effectiveGroups(row,ctx).every(g=>ctx.settings.groups.includes(g)))return false;
  if(row.mechanic==='opponent-letter'&&(!ctx.settings.opponentChoice||!team(ctx.match)))return false;
  if(row.requires?.concreteObject&&!ctx.card?.meta?.concreteObject)return false;
  const provider=owner.get(row.id);return !provider||provider.eligible(row,ctx);
 }
 function context(match,request){
  const meta=request.card?.id&&editorialSelection(match.contentPack)?editorialRecordForId(match,request.card.id):null;
  const tier=meta?.[3]?.[QuipEditorialSelection.STORED_MODES.indexOf(request.methodId)];
  const cardTier=levels[Number(tier)-1]??request.card?.difficulty??request.difficulty;
  return {...request,cardTier,match,settings:match.modifierSettings??sanitizeModifierSettings(),blitzCards:request.blitzCards??[]};
 }
 const empty=match=>({modifier:null,conditions:[],recent:match.modifierRecent,taskHistory:match.taskHistory});
 function combined(conditions){return conditions.map(x=>x.text).join(' · ');}
 function chance(random){const x=random();if(!Number.isFinite(x)||x<0||x>=1)throw Error('Invalid V3 modifier RNG');return x;}
 function randomOneOf(array,random){return array[Math.floor(chance(random)*array.length)];}
 function legacyMaterialize(row){
  return {text:row.text,criterion:row.criterion,params:noParams,...(row.alternative?{alternative:{...row.alternative}}:{})};
 }
 function materialize(row,ctx,random){
  const provider=owner.get(row.id),v=provider?provider.materialize(row,ctx,random):legacyMaterialize(row);
  if(!v)return null;
  return {id:row.id,family:row.family,actor:row.actor,severity:row.severity,groups:effectiveGroups(row,ctx),
   mechanic:row.mechanic||null,text:v.text,criterion:v.criterion,params:v.params||{},...(v.alternative?{alternative:v.alternative}:row.alternative?{alternative:row.alternative}:{})};
 }
 function keys(row){return ['modifier:v3:id:'+row.id,...(row.id.startsWith('v2-')?['modifier:v2:id:'+row.id]:[])];}
 // Choose a family first, not a row: ten letter variants must not be ten times as likely.
 // Current exact rule IDs are never repeated in ordinary turns. Secret may free the
 // oldest compatible ID when exhausted. Old parties are released oldest first.
 function choose(rows,ctx,history,recent,random,mandatory){
  if(!rows.length)return null;
  const ranks=new Map(history.seen.map((k,i)=>[k,i])),age=r=>Math.max(...keys(r).map(k=>ranks.get(k)??-1));
  let available=rows.filter(r=>age(r)===-1);
  if(!available.length){
   if(!mandatory)return null;
   const oldest=Math.min(...rows.map(age));available=rows.filter(r=>age(r)===oldest);
  }
  const memory=ctx.memory;
  if(memory?.seen?.length){
   const past=new Map(memory.seen),parties=memory.parties.filter(id=>id!==history.partyId);
   for(let n=0;n<=parties.length;n++){
    const block=new Set(parties.slice(n)),left=available.filter(r=>keys(r).every(k=>!block.has(past.get(k))));
    if(left.length){available=left;break;}
   }
  }
  const last=recent.length?recent.at(-1).turnFamilies??[recent.at(-1).family]:[];
  const freshFamily=available.filter(r=>!last.includes(r.family));if(freshFamily.length)available=freshFamily;
  const families=new Map();for(const r of available){if(!families.has(r.family))families.set(r.family,[]);families.get(r.family).push(r);}
  return randomOneOf(randomOneOf([...families.values()],random),random);
 }
 function samePair(a,b){return pairs.some(p=>p.includes(a)&&p.includes(b)&&a!==b);}
 function pairOK(a,b,ctx){
  if(!samePair(a.id,b.id)||a.family===b.family)return false;
  if([a,b].some(r=>r.id==='v2-nouns-only')&&(!QuipGameplayWords.familiarForPair(ctx.card)||ctx.difficulty!=='hard'))return false;
  if(a.actor!==b.actor&&!team(ctx.match))return false;
  // Do not pair two conditions if the substitute accessible action conflicts.
  return true;
 }
 function pairParamsOK(a,b){
  const noR=[a,b].find(r=>r.id==='v2-no-r');
  return !noR||noR.params?.letters?.join('')==='Р';
 }
 function select(match,request,random=Math.random){
  if(!gameplayModifiersEnabled(match)||request.complications===false||request.modeId==='approx')return empty(match);
  if(request.modeId!=='secret'&&chance(random)*100>=match.modifierChance)return empty(match);
  init();
  const ctx=context(match,request),pool=[...registry.values()].filter(r=>eligible(r,ctx)),mandatory=request.modeId==='secret';
  const one=choose(pool,ctx,match.taskHistory,match.modifierRecent,random,mandatory);
  if(!one)return empty(match);
  const primary=materialize(one,ctx,random);if(!primary)return empty(match);
  const conditions=[primary];let hist=rememberTaskKeys(match.taskHistory,keys(one));
  if(ctx.settings.doubleEnabled&&ctx.settings.doubleChance>0&&chance(random)*100<ctx.settings.doubleChance){
   const two=choose(pool.filter(r=>pairOK(one,r,ctx)),ctx,hist,match.modifierRecent,random,mandatory);
   if(two){const secondary=materialize(two,ctx,random);if(secondary&&pairParamsOK(primary,secondary)){conditions.push(secondary);hist=rememberTaskKeys(hist,keys(two));}}
  }
  const turnFamilies=conditions.map(s=>s.family);
  const recent=[...match.modifierRecent,...conditions.map(s=>({id:s.id,key:normalizeModifierText(s.text),family:s.family,turnFamilies}))].slice(-5);
  return {modifier:{id:primary.id,text:combined(conditions)},conditions,recent,taskHistory:hist};
 }
 function matchesSnapshot(row,ctx,snap){
  if(!row||!eligible(row,ctx)||!snap||snap.actor!==row.actor||snap.family!==row.family||snap.severity!==row.severity||
    JSON.stringify(snap.groups)!==JSON.stringify(effectiveGroups(row,ctx))||snap.mechanic!==(row.mechanic||null))return false;
  const provider=owner.get(row.id);
  if(provider){
   if(JSON.stringify(snap.alternative)!==JSON.stringify(row.alternative)||!provider.validateSnapshot(row,ctx,snap))return false;
   return true;
  }
  const expected=legacyMaterialize(row);
  return snap.text===expected.text&&snap.criterion===expected.criterion&&JSON.stringify(snap.params)==='{}'&&
   JSON.stringify(snap.alternative)===JSON.stringify(expected.alternative);
 }
 function fitsRound(match,c,card,blitzCards=[]){
  if(!Array.isArray(c.conditions)||c.conditions.length>2)return false;
  if(!c.conditions.length)return true;
  if(!gameplayModifiersEnabled(match)||c.modeId==='approx')return false;
  init();const ctx=context(match,{modeId:c.modeId,methodId:c.methodId,difficulty:c.difficulty,card,blitzCards});
  if(!c.conditions.every(s=>matchesSnapshot(registry.get(s?.id),ctx,s)))return false;
  if(c.conditions.length===2){
   const [a,b]=c.conditions;
   if(!ctx.settings.doubleEnabled||!ctx.settings.doubleChance||!pairOK(a,b,ctx)||!pairParamsOK(a,b))return false;
  }
  return true;
 }
 function validateRound(match,c,card,blitzCards=[]){
  const phase=c===match.current?match.phase:c===match.reviewSuspendedRound?.current?match.reviewSuspendedRound.phase:null;
  if(!QuipGameplayModes.validBlitzProgress(c))throw Error('Некорректная очередь Блица');
  const needsHandoff=c.conditions?.some(x=>x.actor==='guesser'||x.mechanic==='opponent-letter');
  if(needsHandoff&&!c.ruleBriefed&&(c.visible||['countdown','play','judge'].includes(phase))||
     c.ruleBriefed&&c.conditions.some(x=>x.mechanic==='opponent-letter'&&!x.params.selected))throw Error('Нарушена передача телефона');
  if(c.modifierVersion!==3||!Array.isArray(c.conditions)||typeof c.ruleBriefed!=='boolean'||!fitsRound(match,c,card,blitzCards)||
    c.complication!==combined(c.conditions)||c.complicationId!==(c.conditions[0]?.id??null)||
    c.basePoints!==rewardForRound(match,c.modeId,c.difficulty)||c.points!==rewardForRound(match,c.modeId,c.difficulty,c.conditions.length>0)||
    c.modifierPoints!==c.points-c.basePoints)throw Error('Некорректный снимок усложнений v3');
  return true;
 }
 function chooseLetter(c,letter){
  const index=c.conditions.findIndex(x=>x.mechanic==='opponent-letter');
  if(index<0||c.ruleBriefed||c.conditions[index].params.selected!==null)return false;
  const updated=QuipGameplayWords.chooseLetter(c.conditions[index],letter);if(!updated)return false;
  c.conditions[index]=updated;c.complication=combined(c.conditions);return true;
 }
 return Object.freeze({select,fitsRound,validateRound,chooseLetter,pairs,
  rows:()=>{init();return [...registry.values()];},
  pool:(match,request)=>{if(!gameplayModifiersEnabled(match)||request.modeId==='approx')return [];init();const ctx=context(match,request);return [...registry.values()].filter(r=>eligible(r,ctx));}});
})();
