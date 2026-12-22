'use strict';
// Append-only person edition. The v4 chain owns every previously pinned match.
// Do not modify the legacy Yes-No pack, its records or the underlying game rules.
(()=>{
 const data=QUIP_PERSONS_V5,v4=Object.freeze({id:'quip',version:4,digest:QUIP_CATALOG_DELTA_V4.digest});
 if(data.parent!==v4.digest)throw Error('Неверная родительская редакция словаря персон.');
 const ref=Object.freeze({id:'quip',version:5,digest:data.digest}),isV5=s=>editorialSelection(s)&&s.edition?.version===5;
 const current=s=>isV5(s)||(!editorialSelection(s)&&usesEditorialV2(s));
 const oldPin=pinEditorialSelection,oldCheck=validateEditorialReference,oldCategory=validateGeneralCategorySelection;
 const oldPool=editorialPoolFor,oldRecord=editorialRecordForId,oldSongs=filterSongLanguagePool,oldSummary=editorialCategoryCounts,oldCount=contentPackCount;
 function parent(s){
  if(isV5(s)){validateEditorialReference(s.edition);return {...s,edition:v4};}
  // A setup preview has no pinned dictionary; the caller handles the live snapshot separately.
  const p=baseContentPackSelection(s);return {selectionPolicyVersion:2,pack:{id:p.id,version:p.version},excluded:(oldCategory(s)?.excluded||[]).slice(),edition:v4,promptRevisionVersion:1};
 }
 validateEditorialReference=function(r){
  if(r?.version!==5)return oldCheck(r);
  if(Object.keys(r).sort().join(',')!=='digest,id,version'||r.id!==ref.id||r.digest!==ref.digest)throw Error('Неизвестная редакция словаря. Сохранение защищено.');
  return r;
 };
 validateGeneralCategorySelection=function(s){return isV5(s)?oldCategory(parent(s)):oldCategory(s);};
 pinEditorialSelection=function(s){
  if(editorialSelection(s)){validateGeneralCategorySelection(s);return s;}
  const pack=oldPin(s);return pack.edition?.version===4?{...pack,edition:{...ref}}:pack;
 };
 let people;
 function extra(){
  if(people)return people;
  const e=QUIP_EDITORIAL_EDITION_V2,forms=QuipEditorialSelection.FORMS,tiers=QuipEditorialSelection.TIERS;
  const labels=new Set(),rows=[],records=Object.create(null),catalogs=Object.fromEntries(Object.entries(e.catalogs).map(([k,p])=>[k,{...p,ids:[]}]));
  for(const [id,text,tag,levels,equivalenceKey] of data.rows){
   const cat=e.categories.indexOf(tag),theme=e.themes.indexOf(tag);
   if(cat<0||!/^person-93\d{4}$/.test(id)||!/^0000[123]00$/.test(levels)||records[id])throw Error('Invalid v5 person '+id);
   labels.add(QuipDeviceDictionary.normalize(text));
   records[id]=Object.freeze([forms.indexOf('person'),2**cat,theme<0?0:2**theme,levels,'']);
   catalogs.general.ids.push(id);if(theme>=0)catalogs[tag].ids.push(id);
   rows.push(Object.freeze({id,text,type:'person',difficulty:tiers[Number(levels[4])-1],categories:Object.freeze([tag]),pack:'people',
    ...(equivalenceKey?{meta:Object.freeze({equivalenceKey})}:{})}));
  }
  return people=Object.freeze({labels,records:Object.freeze(records),index:QuipEditorialSelection.createIndex({...e,version:5,sourceDigest:v4.digest,digest:ref.digest,catalogs,records},rows)});
 }
 const builtins=new Map(),personal=new WeakMap(),summaries=new Map();
 function keep(map,key,value,limit){if(map.size>=limit)map.delete(map.keys().next().value);map.set(key,value);return value;}
 editorialPoolFor=function(s,settings,mode,level,method=null){
  if(!current(s))return oldPool(s,settings,mode,level,method);
  if((mode==='secret'?method:mode)!=='yesno')return oldPool(isV5(s)?parent(s):s,settings,mode,level,method);
  const p=parent(s),snapshot=selectedDeviceSnapshot(s);delete p.deviceDictionary;
  // v3 first introduced this round-tier/filter request; v4 uses the same builder.
  const request=editorialRequest({...p,edition:{id:'quip',version:3,digest:QUIP_CATALOG_DELTA.digest}},settings,mode,level,method);
  const key=JSON.stringify([p.promptRevisionVersion??null,request]);let base=builtins.get(key);
  if(!base){const inherited=oldPool(p,settings,mode,level,method),added=extra().index.pool(request);
   base=keep(builtins,key,added.length?Object.freeze([...inherited,...added]):inherited,128);}
  if(!snapshot?.cards.length)return base;
  let cache=personal.get(snapshot);if(!cache)personal.set(snapshot,cache=new Map());
  if(!cache.has(key)){const texts=new Set(base.map(r=>QuipDeviceDictionary.normalize(r.text||r.question)));
   const own=deviceIndex(snapshot).pool(request).filter(r=>{const key=QuipDeviceDictionary.normalize(r.text||r.question);return !texts.has(key)&&!extra().labels.has(key);});
   keep(cache,key,Object.freeze([...base,...own]),64);}
  return cache.get(key);
 };
 editorialRecordForId=function(match,id){
  if(!isV5(match?.contentPack))return oldRecord(match,id);
  const p=parent(match.contentPack);return extra().records[id]??oldRecord({...match,contentPack:p},id);
 };
 filterSongLanguagePool=function(pool,match,mode='sing'){return oldSongs(pool,isV5(match?.contentPack)?{...match,contentPack:parent(match.contentPack)}:match,mode);};
 contentPackCount=function(pack){
  if(isV5(pack)){const resolved=getContentPack(parent(pack));return oldCount(resolved)+(data.counts[resolved.id]||0);}
  return oldCount(pack)+(current(pack)?data.counts[pack.id]||0:0);
 };
 editorialCategoryCounts=function(s,policy=validateGeneralCategorySelection(s)||QUIP_GENERAL_CATEGORIES_ALL){
  if(!current(s)||baseContentPackSelection(s).id!=='general')return oldSummary(s,policy);
  const from=oldSummary(parent(s),policy),key=JSON.stringify(policy.excluded.slice().sort());
  if(summaries.has(key))return summaries.get(key);
  const categories=from.categories.map(c=>({...c,count:c.count+(data.categories[c.id]||0)}));
  const excluded=policy.excluded.reduce((n,id)=>n+(data.categories[id]||0),0);
  return keep(summaries,key,{categories,total:from.total+data.counts.general,available:from.available+data.counts.general-excluded},32);
 };
 // The menu's category-filter branch predates editorial deltas. Count the same
 // edition/category policy actually used when a new game starts, not just v1 rows.
 const priorMenuCounts=gameTypeCountSnapshot;
 gameTypeCountSnapshot=function(){
  const result=priorMenuCounts(),prefs=readGeneralCategoryPreferences(),latest=latestGeneralPackSelection();
  if(prefs.problem||!prefs.policy.excluded.length||!current(latest))return result;
  return {...result,general:editorialCategoryCounts(latest,prefs.policy).available};
 };
 checkedPoolSources.splice(0,checkedPoolSources.length,...checkPoolSources());
})();
