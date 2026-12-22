'use strict';
// Append-only release. Keep all v1/v2/v3 pools, their order, and saved snapshots
// on the original reader. Only previews of current packs and newly pinned games opt in.
(()=>{
 const data=QUIP_CATALOG_DELTA_V4, priorData=QUIP_CATALOG_DELTA;
 const parentRef=Object.freeze({id:'quip',version:3,digest:priorData.digest});
 const ref=Object.freeze({id:'quip',version:4,digest:data.digest});
 const isPinned=s=>editorialSelection(s)&&s.edition?.version===4;
 const use=s=>isPinned(s)||(!editorialSelection(s)&&usesEditorialV2(s));
 const oldPin=pinEditorialSelection,oldValidate=validateEditorialReference,oldCategory=validateGeneralCategorySelection;
 const oldPool=editorialPoolFor,oldRecord=editorialRecordForId,oldFilter=filterSongLanguagePool;
 const oldSummary=editorialCategoryCounts,oldCount=contentPackCount;
 function asParent(s){
  if(isPinned(s))return {...s,edition:parentRef};
  const pack=baseContentPackSelection(s);
  return {selectionPolicyVersion:2,pack:{id:pack.id,version:pack.version},excluded:(oldCategory(s)?.excluded||[]).slice(),edition:parentRef,promptRevisionVersion:1};
 }
 validateEditorialReference=function(r){
  if(r?.version!==4)return oldValidate(r);
  if(Object.keys(r).sort().join(',')!=='digest,id,version'||r.id!==ref.id||r.digest!==ref.digest)throw Error('Неизвестная редакция словаря. Сохранение защищено.');
  return r;
 };
 validateGeneralCategorySelection=function(s){
  if(!isPinned(s))return oldCategory(s);
  validateEditorialReference(s.edition);return oldCategory(asParent(s));
 };
 pinEditorialSelection=function(s){
  // If passed an already-pinned historical selection, do not advance its edition.
  if(editorialSelection(s)){validateGeneralCategorySelection(s);return s;}
  const result=oldPin(s);return result.edition?.version===3?{...result,edition:{...ref}}:result;
 };
 let delta=null;
 function build(){
  const e=QUIP_EDITORIAL_EDITION_V2,{FORMS,TIERS}=QuipEditorialSelection;
  const rows=[],records=Object.create(null),prior=getCatalogDelta().records;
  const catalogs=Object.fromEntries(Object.entries(e.catalogs).map(([k,p])=>[k,{...p,ids:[]}]));
  for(const [id,text,tag,levels,lang='',answer,note,unit=''] of data.rows){
   const prefix=id.split('-')[0],type=prefix==='approx'?'number':prefix,i=e.categories.indexOf(tag),t=e.themes.indexOf(tag);
   if(i<0||!['word','phrase','idiom','song','number'].includes(type)||!/^\d{7}$/.test(levels)||levels[4]!=='0'||e.records[id]||prior[id]||records[id])throw Error('Invalid v4 entry '+id);
   const tier=TIERS[Number(type==='number'?levels[6]:type==='song'?levels[3]:levels.match(/[123]/)?.[0])-1];
   if(!tier)throw Error('Unreachable v4 entry '+id);
   records[id]=Object.freeze([FORMS.indexOf(type),2**i,t<0?0:2**t,levels,lang]);
   catalogs.general.ids.push(id);if(t>=0)catalogs[tag].ids.push(id);
   const common={id,difficulty:tier,categories:Object.freeze([tag])};
   rows.push(Object.freeze(type==='number'?{...common,question:text,answer,unit,note,source:'catalog-v4',pack:'approx-catalog-v4'}:{...common,text,type,pack:type==='song'?'music':'core'}));
  }
  return {index:QuipEditorialSelection.createIndex({...e,version:4,sourceDigest:priorData.digest,digest:data.digest,catalogs,records},rows),records};
 }
 const extra=()=>delta??=build(), pools=new Map(), personal=new WeakMap(), summaries=new Map();
 function remember(map,key,value,limit){if(map.size>=limit)map.delete(map.keys().next().value);map.set(key,value);return value;}
 editorialPoolFor=function(s,settings,mode,level,method=null){
  if(!use(s))return oldPool(s,settings,mode,level,method);
  if(isPinned(s))validateEditorialReference(s.edition);
  const parent=asParent(s),snapshot=selectedDeviceSnapshot(s);
  // Device rows must come last. Do not select, merge or cache the live device
  // dictionary when a real saved party has no pinned device dictionary.
  delete parent.deviceDictionary;
  const request=editorialRequest(parent,settings,mode,level,method),key=JSON.stringify([parent.promptRevisionVersion??null,request]);
  let base=pools.get(key);
  if(!base){
   const inherited=oldPool(parent,settings,mode,level,method);
   const additions=(method||mode)==='yesno'||!data.rows.length?[]:extra().index.pool(request);
   base=remember(pools,key,additions.length?Object.freeze([...inherited,...additions]):inherited,128);
  }
  if(!snapshot?.cards.length)return base;
  let cache=personal.get(snapshot);if(!cache)personal.set(snapshot,cache=new Map());
  if(!cache.has(key)){
   const names=new Set(base.map(r=>QuipDeviceDictionary.normalize(r.text||r.question)));
   const own=deviceIndex(snapshot).pool(request).filter(r=>!names.has(QuipDeviceDictionary.normalize(r.text||r.question)));
   remember(cache,key,Object.freeze([...base,...own]),64);
  }
  return cache.get(key);
 };
 editorialRecordForId=function(match,id){
  if(!isPinned(match?.contentPack))return oldRecord(match,id);
  validateEditorialReference(match.contentPack.edition);
  return oldRecord({...match,contentPack:asParent(match.contentPack)},id)??extra().records[id];
 };
 filterSongLanguagePool=function(pool,match,mode='sing'){
  if(!isPinned(match?.contentPack))return oldFilter(pool,match,mode);
  const langs=songLanguagePolicy(match);if(!langs||(mode!=='sing'&&match.songLanguagePolicyVersion!==2))return pool;
  return pool.filter(row=>langs.includes(editorialRecordForId(match,row.id)?.[4]));
 };
 contentPackCount=function(pack){return oldCount(pack)+(use(pack)?data.counts[pack.id]||0:0);};
 editorialCategoryCounts=function(s,policy=validateGeneralCategorySelection(s)||QUIP_GENERAL_CATEGORIES_ALL){
  if(!use(s)||baseContentPackSelection(s).id!=='general')return oldSummary(s,policy);
  if(isPinned(s))validateEditorialReference(s.edition);
  const parent=oldSummary(asParent(s),policy),key=JSON.stringify(policy.excluded.slice().sort());
  if(summaries.has(key))return summaries.get(key);
  const categories=parent.categories.map(c=>({...c,count:c.count+(data.categories[c.id]||0)}));
  const excluded=policy.excluded.reduce((n,id)=>n+(data.categories[id]||0),0);
  return remember(summaries,key,{categories,total:parent.total+data.counts.general,available:parent.available+data.counts.general-excluded},32);
 };
 // The v3 minimum predicate checks selector identities; register the now-installed
 // production selector. Later monkey-patches still force the full-count fallback.
 checkedPoolSources.splice(0,checkedPoolSources.length,...checkPoolSources());
})();
