'use strict';
// Append-only selection policy: a new game gets quip@6. Saved editions 1–5,
// user dictionaries on disk, round snapshots, history and scoring never migrate.
(()=>{
 const data=QUIP_QUALITY_V6,previous=Object.freeze({id:'quip',version:5,digest:QUIP_PERSONS_V5.digest});
 if(data.parent!==previous.digest)throw Error('Неверная родительская редакция контента.');
 const ref=Object.freeze({id:'quip',version:6,digest:data.digest}),e=QUIP_EDITORIAL_EDITION_V2;
 const oldPin=pinEditorialSelection,oldCheck=validateEditorialReference,oldCategory=validateGeneralCategorySelection,
  oldPool=editorialPoolFor,oldRecord=editorialRecordForId,oldSongs=filterSongLanguagePool,
  oldCount=contentPackCount,oldSummary=editorialCategoryCounts;
 const pinned=s=>editorialSelection(s)&&s.edition?.version===6;
 const current=s=>pinned(s)||(!editorialSelection(s)&&usesEditorialV2(s));
 const excluded=new Set(data.excluded),changed=new Set(data.edits.map(r=>r.id)),compounds=new Set(data.compounds);
 let privateBlock=null;
 // Keep v5's stored labels untouched; v6 compares compact Unicode keys so
 // removing the separator cannot create a second ordinary task.
 const personalKey=text=>QuipDeviceDictionary.normalize(text).replace(/ /g,'');
 function parent(s){
  if(pinned(s)){validateEditorialReference(s.edition);return {...s,edition:previous};}
  const p=baseContentPackSelection(s),snapshot=selectedDeviceSnapshot(s);
  return {selectionPolicyVersion:2,pack:{id:p.id,version:p.version},excluded:(oldCategory(s)?.excluded||[]).slice(),
   edition:previous,promptRevisionVersion:1,...(snapshot?{deviceDictionary:snapshot}:{})};
 }
 validateEditorialReference=function(r){
  if(r?.version!==6)return oldCheck(r);
  if(Object.keys(r).sort().join(',')!=='digest,id,version'||r.id!==ref.id||r.digest!==ref.digest)throw Error('Неизвестная редакция словаря. Сохранение защищено.');
  return r;
 };
 validateGeneralCategorySelection=function(s){return pinned(s)?oldCategory(parent(s)):oldCategory(s);};
 pinEditorialSelection=function(s){
  if(editorialSelection(s)){validateGeneralCategorySelection(s);return s;}
  const result=oldPin(s);return result.edition?.version===5?{...result,edition:{...ref}}:result;
 };
 let editIndex=null;
 function edits(){
  if(editIndex)return editIndex;
  const forms=QuipEditorialSelection.FORMS,records=Object.create(null),catalogs=Object.fromEntries(Object.entries(e.catalogs).map(([k,p])=>[k,{...p,ids:[]}]));
  const rows=data.edits.map(edit=>{
   const {id,text,type,categories,levels,difficulty}=edit;
   const mask=(labels,all)=>labels.reduce((n,x)=>n|(2**all.indexOf(x)),0);
   const themes=edit.catalogs.filter(c=>c!=='general');
   records[id]=Object.freeze([forms.indexOf(type),mask(categories,e.categories),mask(themes,e.themes),levels,'']);
   for(const c of edit.catalogs)catalogs[c].ids.push(id);
   // Preserve the original source shape and attached metadata (equivalence,
   // provenance, etc.) when only wording or reviewed tier is corrected.
   const old=(!id.startsWith('cq01-')&&PARTY_CARDS.find(r=>r.id===id))||{id,type,pack:'core',categories};
   return Object.freeze({...old,text,difficulty});
  });
  return editIndex=Object.freeze({records,index:QuipEditorialSelection.createIndex({...e,version:6,sourceDigest:data.parent,digest:data.digest,catalogs,records},rows)});
 }
 const builtins=new Map();
 function cache(map,key,value,limit){if(map.size>=limit)map.delete(map.keys().next().value);map.set(key,value);return value;}
 function allowedPersonal(row){
  // A local card remains editable and is stored verbatim (also in snapshots).
  // Only selection for the *current* ordinary pool is limited.
  const text=row.text,n=QuipQualityWords.count(text);
  // Builtins changed or removed before this device is synced win at every tier.
  privateBlock??=new Set([...data.blockedPersonal,...data.edits.map(e=>e.text)].map(personalKey));
  return !privateBlock.has(personalKey(text))&&n>=1&&n<=2&&!/[\p{Cf}\p{Cc}]/u.test(text)&&QuipQualityWords.compounds(text).every(w=>compounds.has(w));
 }
 editorialPoolFor=function(s,settings,mode,level,method=null){
  if(!current(s))return oldPool(s,settings,mode,level,method);
  const p=parent(s),actual=method||mode;
  // Special categories retain original object identities, order, metadata and
  // eligibility, including the language policy and any pinned personal cards.
  if(!['talk','mime','draw','blitz'].includes(actual))return oldPool(p,settings,mode,level,method);
  const req=editorialRequest({...p,edition:{id:'quip',version:3,digest:QUIP_CATALOG_DELTA.digest}},settings,mode,level,method);
  const snapshot=p.deviceDictionary; delete p.deviceDictionary;
  const key=JSON.stringify([p.promptRevisionVersion??null,req]);let base=builtins.get(key);
  if(!base){
   const inherit=oldPool(p,settings,mode,level,method);
   const rows=inherit.filter(row=>!excluded.has(row.id)&&!changed.has(row.id));
   if(changed.size)rows.push(...edits().index.pool(req));
   base=cache(builtins,key,Object.freeze(rows),128);
  }
  if(!snapshot?.cards.length)return base;
  let cacheForSnapshot=personal.get(snapshot);
  if(!cacheForSnapshot)personal.set(snapshot,cacheForSnapshot=new Map());
  if(!cacheForSnapshot.has(key)){
   const names=new Set(base.map(r=>personalKey(r.text)));
   const own=deviceIndex(snapshot).pool(req).filter(r=>{const key=personalKey(r.text);if(!allowedPersonal(r)||names.has(key))return false;names.add(key);return true;});
   cache(cacheForSnapshot,key,Object.freeze([...base,...own]),64);
  }
  return cacheForSnapshot.get(key);
 };
 const personal=new WeakMap();
 editorialRecordForId=function(match,id){
  if(!pinned(match?.contentPack))return oldRecord(match,id);
  const p=parent(match.contentPack);if(excluded.has(id))return undefined;
  return (changed.has(id)?edits().records[id]:undefined)??oldRecord({...match,contentPack:p},id);
 };
 filterSongLanguagePool=function(pool,match,m){return oldSongs(pool,pinned(match?.contentPack)?{...match,contentPack:parent(match.contentPack)}:match,m);};
 contentPackCount=function(pack){
  if(!current(pack))return oldCount(pack);
  if(pinned(pack))validateGeneralCategorySelection(pack);
  return data.counts[baseContentPackSelection(pack).id];
 };
 const summaries=new Map();
 editorialCategoryCounts=function(s,policy=validateGeneralCategorySelection(s)||QUIP_GENERAL_CATEGORIES_ALL){
  if(!current(s)||baseContentPackSelection(s).id!=='general')return oldSummary(s,policy);
  if(pinned(s))validateGeneralCategorySelection(s);
  generalCategoryPolicy(policy);
  const blocked=policy.excluded.reduce((n,id)=>n|(2**e.categories.indexOf(id)),0);
  if(!summaries.has(blocked)){
   let available=0;const counts=e.categories.map(()=>0);
   for(const [mask,n] of data.categoryMasks){if(!(blocked&mask))available+=n;
    for(let i=0;i<counts.length;i++)if(mask&(2**i))counts[i]+=n;}
   cache(summaries,blocked,{total:data.counts.general,available,categories:e.categories.map((id,i)=>({id,name:QUIP_GENERAL_CATEGORY_LABELS[id]||id,count:counts[i],enabled:!policy.excluded.includes(id)}))},32);
  }
  return summaries.get(blocked);
 };
 // The v5 wrapper delegates custom category previews to the current selector.
 // Invalidate only the transient menu cache, never any persisted state.
 gameTypeCountCache=null;
 checkedPoolSources.splice(0,checkedPoolSources.length,...checkPoolSources());
})();
