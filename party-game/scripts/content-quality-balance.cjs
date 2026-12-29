'use strict';
// QA only. Enumerate the actual shipped selector, not word-list heuristics. CLI:
// node party-game/scripts/content-quality-balance.cjs [--edition=5] [--games]
const assert=require('node:assert/strict'), crypto=require('node:crypto');
const {createSimulation}=require('./game-simulation.cjs');
const {count}=require('../quality01-words.js');
function matrix(edition=null,sourceRoot){
 const h=createSimulation(19820624,new Map(),sourceRoot); h.context.requestedEdition=edition;
 h.context.fingerprint=ids=>crypto.createHash('sha256').update(JSON.stringify(ids)).digest('hex');
 return JSON.parse(h.eval(`newGame(); JSON.stringify((()=>{
 const {MODES,STORED_MODES,METHODS,TIERS}=QuipEditorialSelection;
 const choices=Object.fromEntries(MODES.map(m=>[m,m==='secret'?'method':'general']));
 const opts={...game,modes:[...MODES],awardTo:'guesser',promptTypes:['word','phrase','idiom'],songLanguagePolicyVersion:2,songLanguages:['ru','en'],taskDifficultyPolicy:QuipEditorialSelection.preferences({version:1,choices})};
 const tierTriplet=()=>Array.from({length:3},()=>null),summary={};let ed;
 for(const name of ['general',...QUIP_EDITORIAL_EDITION_V2.themes]){
  let s=pinEditorialSelection(latestContentPackSelection(name));if(requestedEdition===5)s={...s,edition:{id:'quip',version:5,digest:QUIP_PERSONS_V5.digest}};
  if(requestedEdition!==null && requestedEdition!==s.edition.version)throw Error('Unknown requested edition');ed=s.edition;
  const cells={},unions={},unique=new Map(),types={},secretMethods={},small=[],scope={...opts,contentPack:s};
  const get=(slot,tier)=>{if(slot==='secret'){let methods=editorialSecretMethods(s,scope,tier);secretMethods[tier]=methods;return methods.flatMap(method=>editorialPoolFor(s,scope,'secret',tier,method));} return editorialPoolFor(s,scope,slot,tier);};
  const inspect=(pool)=>{let distinct=new Map(pool.map(row=>[row.id,row]));const labels=new Set([...distinct.values()].map(r=>taskRecordKeys(r)[1]));return {rows:distinct.size,labels:labels.size,sha256:fingerprint([...distinct.keys()])};};
  for(const mode of MODES){const modeAll=new Map();cells[mode]=tierTriplet();for(const [i,tier] of TIERS.entries()){
    const pool=get(mode,tier);for(const row of pool){modeAll.set(row.id,row);unique.set(row.id,row);}
    const bits=inspect(pool),minimum=Math.max(QUIP_EDITORIAL_EDITION.catalogs[name].minimum,mode==='blitz'?3:1);bits.available=mode==='secret'?secretMethods[tier].length>0:editorialAvailability(s,scope,mode,tier).available;bits.minimum=minimum;cells[mode][i]=bits;
    if(bits.available&&mode!=='secret')small.push({mode,tier,n:bits.rows});
   }unions[mode]=inspect([...modeAll.values()]);}
  let themes=Object.fromEntries(METHODS.map(m=>[m,TIERS.map(t=>secretMethods[t].includes(m)?editorialPoolFor(s,scope,'secret',t,m).length:0)]));
  small.sort((a,b)=>a.n-b.n||a.mode.localeCompare(b.mode)||a.tier.localeCompare(b.tier));
  const {mode,tier,n}=small[0];const pool=get(mode,tier),mem=freshTaskMemory(),state=startTaskHistory(mem);let history=state.history;
  let previous=new Set(),firstRepeat=null,firstRepeatHasFree=false;
  for(let turn=1;turn<=n+1;turn++){
   const sel=selectHistoryRecord(pool,history,state.memory);const keys=taskRecordKeys(sel.record),repeated=keys.some(k=>previous.has(k));
   if(repeated){firstRepeat=turn;firstRepeatHasFree=pool.some(r=>taskRecordKeys(r).every(k=>!previous.has(k)));if(!sel.exhausted||firstRepeatHasFree)throw Error('Premature repeat');break;}
   for(const k of keys)previous.add(k);history=sel.history;
  }
  if(!firstRepeat)throw Error('Forced exhaustion not observed');
  for(const row of unique.values()){let t=row.question?'number':row.type;types[t]=(types[t]||0)+1;}
  const def={...scope,taskDifficultyPolicy:game.taskDifficultyPolicy,songLanguages:game.songLanguages};
  const categoryCounts=name==='general'?Object.fromEntries(editorialCategoryCounts(s).categories.map(x=>[x.id,x.count])):null;
  const forms={};for(const form of ['word','phrase','idiom']){const f={...scope,promptTypes:[form]};forms[form]=Object.fromEntries(['talk','mime','draw'].map(m=>[m,TIERS.map(t=>editorialPoolFor(s,f,m,t).length)]));}
  summary[name]={edition:s.edition.version,runtimePackCounter:contentPackCount(s),selectorUniqueAcrossRawPools:unique.size,types,categoryCounts,ordinaryByRequestedForm:forms,tiers:[...TIERS],cells,unions,secretMethods,secretMethodCounts:themes,defaultBlitz:editorialPoolFor(s,def,'blitz','easy').length,
   exhaustionProbe:{mode,tier,ids:n,firstRepeatedSelection:firstRepeat,stillUnusedEligible:firstRepeatHasFree}};
 }
 return {edition:ed,policy:'Built-ins only, all basic forms, no category exclusions, both song languages, round-linked tiers, Secret by compatible method; cells within an axis overlap. defaultBlitz uses actual shipped preferences. No cross-party history for probes.',catalogs:summary};
 })())`));
}
function games({rejectedIds=[],sourceRoot}={}){
 const rejected=new Set(rejectedIds),out=[];
 for(const team of [false,true]){
  const h=createSimulation(team?777:888,new Map(),sourceRoot);h.context.team=team;
  h.eval(`const policy={...options,modes:DEFAULT_MODES.slice(),awardTo:team?'setter':'guesser',rounds:100,finishType:'rounds',difficulty:'mixed',complications:true,modifierChance:40,riskRounds:true,dice:false};
   if(team){QuipTeamsEngine.install();var record=QuipTeamsEngine.createRecord(policy,[['Лев','Соня'],['Валя','Юра']],{id:'quality-balance-soak',random:Math.random});options=record.options;game=record.game;taskMemory=record.taskMemory;persist=()=>true;
    commitReviewState=(next,mem=taskMemory)=>{QuipTeamsEngine.validateRecord({...record,game:next,taskMemory:mem});game=next;taskMemory=mem;return true;};}else{options=policy;newGame();}game.dice=false;`);
  const edition=h.eval('game.contentPack.edition.version'),modes={},ids=new Set(),labels=new Set();let draws=0,repeatIds=0,repeatTexts=0,shortDraws=0,replacementDraws=0;
  for(let i=0;i<100;i++){h.context.turn=i;h.eval(`handleAction('roll')`);
   const curr=JSON.parse(h.eval(`JSON.stringify({mode:game.current.modeId,method:game.current.methodId,ids:game.current.blitzCardIds||[game.current.cardId],raw:game.current.blitzWords||[game.current.word],texts:(game.current.blitzWords||[game.current.word]).map(normalizeTaskText)})`));
   modes[curr.mode]=(modes[curr.mode]||0)+1;assert.equal(curr.ids.length,curr.texts.length);
   if(['talk','mime','draw','blitz'].includes(curr.method)){shortDraws+=curr.raw.length;if(edition===6)for(const text of curr.raw)assert(count(text)>=1&&count(text)<=2,'Long/empty ordinary draw: '+text);}
   for(const [j,id] of curr.ids.entries()){assert.ok(id,'Card/number missing id');if(id.startsWith('cq01-'))replacementDraws++; assert(!rejected.has(id),'Archived ID: '+id);if(ids.has(id))repeatIds++;if(labels.has(curr.texts[j]))repeatTexts++;ids.add(id);labels.add(curr.texts[j]);draws++;}
   h.eval(`if(game.current.modeId==='approx'){handleAction('reveal-approx');handleAction('award-'+['a','b','both','none'][turn%4]);}else{if(typeof gpBriefPending==='function'&&gpBriefPending(game.current)){if(game.current.conditions.some(c=>c.mechanic==='opponent-letter'&&!c.params.selected))handleAction('gp-letter-0');handleAction('gp-brief-done');if(gpBriefPending(game.current)||game.current.visible)throw Error('Incorrect public handoff');}handleAction('toggle-word');if(game.phase==='countdown')beginAutomaticRound();else handleAction('start-timer');if(game.current.modeId==='blitz'){if(turn%2===0)handleAction('blitz-skip');for(let j=0;j<(turn%5===0?2:3);j++)handleAction('blitz-correct');if(game.phase==='play')handleAction('finish-early');handleAction(turn%5===0?'no':'yes');}else handleAction(turn%5===0?'wrong-now':'correct-now');}`);
   assert.equal(h.eval('game.roundIndex'),i+1);
   if(i===46){const snap=h.eval('JSON.stringify([game.matchId,game.scores,game.roundIndex,game.history,game.taskHistory])');if(team)h.eval('var restored=JSON.parse(JSON.stringify({...record,game,taskMemory}));QuipTeamsEngine.validateRecord(restored);game=restored.game;taskMemory=restored.taskMemory');else h.eval('restoreSession();game.dice=false');assert.equal(h.eval('JSON.stringify([game.matchId,game.scores,game.roundIndex,game.history,game.taskHistory])'),snap);}
  }
  h.eval("handleAction('confirm-results')");assert.equal(h.eval('game.phase'),'results');const expected=['talk','mime','draw','sing','yesno','secret','blitz','approx'].filter(id=>!(team&&h.eval('game.teamModePolicyVersion===1')&&id==='approx'));assert.deepEqual(Object.keys(modes).sort(),expected.sort());assert.equal(repeatIds,0);assert.equal(repeatTexts,0);
  out.push({format:team?'2x2':'1x1',edition:h.eval('game.contentPack.edition.version'),turns:100,draws,replacementDraws,ordinaryDrawsChecked:edition===6?shortDraws:0,uniqueIDs:ids.size,repeatIds,repeatTexts,modes,round47Restored:true});
 }return out;
}
// These are descriptors, not certification of every possible game or every taste.
// A single party may draw from overlapping cells; never add the eight mode totals.
function compare(before,after){
 const reductions=[],lost=[],largestFormChanges=[],change=(a,b)=>a?Math.round((b-a)*1000/a)/10:null;
 for(const [name,old] of Object.entries(before.catalogs)){
  const now=after.catalogs[name];for(const [mode,rows] of Object.entries(old.cells))rows.forEach((v,i)=>{
   const n=now.cells[mode][i],pct=change(v.rows,n.rows),tier=old.tiers[i];
   if(pct!==null&&pct<=-20)reductions.push({catalog:name,mode,tier,before:v.rows,after:n.rows,percent:pct});
   if(v.available&&!n.available)lost.push({catalog:name,mode,tier});
  });
  for(const [form,modes] of Object.entries(old.ordinaryByRequestedForm))for(const [mode,levels] of Object.entries(modes))levels.forEach((n,i)=>{
   const afterN=now.ordinaryByRequestedForm[form][mode][i],pct=change(n,afterN);
   if(n>=5&&pct!==null&&pct<=-20)largestFormChanges.push({catalog:name,form,mode,tier:old.tiers[i],before:n,after:afterN,percent:pct});
  });
 }
 return {flagAtPercent:-20,poolsDroppingAtLeast20Percent:reductions,formerlyViableNowUnavailable:lost,formPoolsDroppingAtLeast20Percent:largestFormChanges};
}
if(require.main===module){
 const args=process.argv.slice(2),src=process.env.QUIP_QA_SOURCE_ROOT,ver=args.find(s=>s.startsWith('--edition='));
 let out=matrix(ver?Number(ver.split('=')[1]):null,src);
 if(args.includes('--games')){
  let rejectedIds=[];if(out.edition.version===6)rejectedIds=require('../content/quality01/archive.json').map(r=>r.id);
  out.seededGames=games({sourceRoot:src,rejectedIds});
 }
 if(args.includes('--comparison')){
  const {ref,v5root}=require('../tests/_contracts/quality01-historical.cjs');
  const before=matrix(5,v5root());if(args.includes('--games'))before.seededGames=games({sourceRoot:v5root()});
  const raw=require('../content/quality01/archive.json'),{source}=require('./quality01-source.cjs');
  const lineage=Object.fromEntries(Object.keys(out.catalogs).map(c=>{const membership=source().rows.filter(r=>r.catalogs.includes(c)),archived=raw.filter(r=>r.catalogs.includes(c));return[c,{previousMembership:membership.length,archived:archived.length,replacedByFreshID:archived.filter(r=>r.replacementId).length,notReplaced:archived.filter(r=>!r.replacementId).length,reportedCandidateMembership:out.catalogs[c].runtimePackCounter}]}));
  out={predecessorCommit:ref,before,after:out,delta:compare(before,out),lineage};
 }console.log(JSON.stringify(out,null,2));
}
module.exports={matrix,games,compare};
