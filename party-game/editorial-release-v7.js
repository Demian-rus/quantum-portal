'use strict';
// CE02: ordinary v7 content and explicit ID memberships. All earlier matches
// are routed back to their own edition, without touching saved snapshots.
const QuipExpansion07=(()=>{
 const data=QUIP_EXPANSION_V7,edition=QUIP_EDITORIAL_EDITION_V2,versions=QUIP_EDITORIAL_PACK_VERSIONS_V2;
 if(data.parent!==QUIP_QUALITY_V6.digest||!/^[0-9a-f]{64}$/.test(data.digest))throw Error('Неверная редакция подборок.');
 const v6=Object.freeze({id:'quip',version:6,digest:data.parent}),v7=Object.freeze({id:'quip',version:7,digest:data.digest});
 const wordModes=Object.freeze(['talk','mime','draw','secret','blitz']),methods=Object.freeze(['talk','mime','draw']);
 const empty=Object.freeze([]),wordTypes=Object.freeze(['word']),packs=new Map(),sets=new Map(),newRows=[],records=new Map(),forbiddenSecret=new Set(),newKeys=new Set(),tags=new Map();
 const normal=t=>QuipDeviceDictionary.normalize(t).replace(/ /g,'');
 for(const [id,text,tag,levels,secret=false] of data.rows){
  const c=edition.categories.indexOf(tag),t=edition.themes.indexOf(tag);
  if(!/^cx02-\d{6}$/.test(id)||records.has(id)||!/^\p{Script=Cyrillic}+(?:-\p{Script=Cyrillic}+)*$/u.test(text)||c<0||!/^([0-3])([0-3])([0-3])00([0-3])0$/.test(levels)||!/[123]/.test(levels)||typeof secret!=='boolean'||newKeys.has(normal(text)))throw Error('Неверная карточка CE02: '+id);
  records.set(id,Object.freeze([0,2**c,t<0?0:2**t,levels,'']));
  newRows.push(Object.freeze({id,text,type:'word',pack:'core',categories:Object.freeze([tag]),difficulty:QuipEditorialSelection.TIERS[Number(levels.match(/[123]/)[0])-1]}));
  if(!secret)forbiddenSecret.add(id);newKeys.add(normal(text));tags.set(tag,(tags.get(tag)||0)+1);
 }
 for(const entry of data.collections){
  const {id,name,description,icon,ids}=entry,mask=new Set(ids);
  if(!/^cx-[a-z0-9-]+$/.test(id)||packs.has(id)||!name||!description||!icon||!Array.isArray(ids)||mask.size!==ids.length||!ids.length)throw Error('Неверная подборка: '+id);
  const pack=freezeEditorialData({id,version:1,name,description,icon,enabled:true,types:wordTypes,allowedModes:wordModes,secretMethods:methods,minCardsPerPool:1,criteria:{cardIds:ids,sourcePacks:[]}});
  sets.set(id,mask);packs.set(id,pack);
 }
 const pinned=s=>editorialSelection(s)&&s.edition?.version===7;
 const rawPack=s=>s?.pack||s;
 const virtual=s=>{const b=rawPack(s);return b?.version===1&&packs.has(b.id);};
 const current=s=>pinned(s)||(!editorialSelection(s)&&(virtual(s)||usesEditorialV2(s)));
 const base=(id,excluded=[],revision=1)=>({selectionPolicyVersion:2,pack:{id,version:versions[id]},excluded,edition:v6,...(revision==null?{}:{promptRevisionVersion:revision})});
 function parent(s){
  const id=virtual(s)?'general':rawPack(s).id;
  if(pinned(s)){const {pack:_,...rest}=s;return {...rest,edition:v6,pack:{id,version:versions[id]}};}
  const snapshot=virtual(s)?null:selectedDeviceSnapshot(s);
  return {...base(id,(validateGeneralCategorySelection(s)?.excluded||[]).slice()),...(snapshot?{deviceDictionary:snapshot}:{})};
 }
 const oldGet=getContentPack,oldLatest=latestContentPackSelection,oldCheck=validateEditorialReference,oldCategory=validateGeneralCategorySelection,oldPin=pinEditorialSelection,oldPool=editorialPoolFor,oldRecord=editorialRecordForId,oldSongs=filterSongLanguagePool,oldCount=contentPackCount,oldSummary=editorialCategoryCounts;
 validateEditorialReference=function(r){
  if(r?.version!==7)return oldCheck(r);
  if(Object.keys(r).sort().join(',')!=='digest,id,version'||r.id!==v7.id||r.digest!==v7.digest)throw Error('Неизвестная редакция словаря. Сохранение защищено.');
  return r;
 };
 validateGeneralCategorySelection=function(s){
  if(!pinned(s))return oldCategory(s);
  validateEditorialReference(s.edition);
  if(!s.pack||Object.keys(s.pack).sort().join(',')!=='id,version')throw Error('Неизвестная версия подборки.');
  if(virtual(s)){
   if(Object.hasOwn(s,'deviceDictionary')||!Array.isArray(s.excluded)||s.excluded.length)throw Error('Некорректная закреплённая подборка.');
  }else if(!Object.hasOwn(versions,s.pack?.id)||versions[s.pack.id]!==s.pack.version)throw Error('Неизвестная версия подборки.');
  return oldCategory(parent(s));
 };
 getContentPack=function(s,registry=QUIP_CONTENT_PACKS){
  if(registry===QUIP_CONTENT_PACKS&&virtual(s)){
   if(editorialSelection(s)&&!pinned(s))throw Error('Подборка отсутствует в закреплённой редакции.');
   validateGeneralCategorySelection(s);return packs.get(rawPack(s).id);
  }
  return oldGet(s,registry);
 };
 latestContentPackSelection=function(id,registry=QUIP_CONTENT_PACKS){return registry===QUIP_CONTENT_PACKS&&packs.has(id)?{id,version:1}:oldLatest(id,registry);};
 pinEditorialSelection=function(s){
  if(editorialSelection(s)){validateGeneralCategorySelection(s);return s;}
  if(virtual(s)){getContentPack(s);return {selectionPolicyVersion:2,pack:{id:s.id,version:1},excluded:[],edition:{...v7},promptRevisionVersion:1};}
  const pin=oldPin(s);return pin.edition?.version===6?{...pin,edition:{...v7}}:pin;
 };
 const pools=new Map(),legacyByTier=new Map(),ownPools=new WeakMap();
 function put(map,key,v,limit=96){if(map.size>=limit)map.delete(map.keys().next().value);map.set(key,v);return v;}
 function oldUniverse(req,settings,level){
  // Some valid v6 IDs exist only in the Animals/Geography/Science catalog.
  // Read through the published selector, preserving reviewed labels/tiers.
  const key=JSON.stringify(req);
  if(legacyByTier.has(key))return legacyByTier.get(key);
  const rows=new Map();
  for(const id of Object.keys(versions)){
   const selection=base(id);
   // A historic one-word phrase is still a word in a word-only collection.
   for(const r of oldPool(selection,{...settings,promptTypes:['word','phrase','idiom']},req.mode,level,req.method))if(!rows.has(r.id))rows.set(r.id,r);
  }
  return put(legacyByTier,key,rows,24);
 }
 editorialPoolFor=function(s,settings,mode,level,method=null){
  if(!current(s))return oldPool(s,settings,mode,level,method);
  if(pinned(s))validateGeneralCategorySelection(s);
  const themed=virtual(s),id=rawPack(s).id,actual=method||mode,p=parent(s),snapshot=p.deviceDictionary;
  const ordinary=['talk','mime','draw','blitz'].includes(actual);
  if(!ordinary)return themed?empty:oldPool(p,settings,mode,level,method);
  const q=editorialRequest({...p,edition:{id:'quip',version:3,digest:QUIP_CATALOG_DELTA.digest}},settings,mode,level,method);delete p.deviceDictionary;
  const key=JSON.stringify([id,p.promptRevisionVersion??null,q]);let result=pools.get(key);
  if(!result){
   const tiers=q.tiers.map(t=>String(QuipEditorialSelection.TIERS.indexOf(t)+1)),pos=QuipEditorialSelection.STORED_MODES.indexOf(actual),tagged=sets.get(id);
   const supports=themed||getContentPack(p).allowedModes?.includes(mode)!==false;
   const more=supports&&q.promptTypes.includes('word')?newRows.filter(r=>(themed?tagged.has(r.id):id==='general'||r.categories.includes(id))&&!q.excludedCategories.includes(r.categories[0])&&tiers.includes(records.get(r.id)[3][pos])&&(mode!=='secret'||!forbiddenSecret.has(r.id))):[];
   if(themed){
    const from=oldUniverse(q,settings,level),list=[];
    for(const id of tagged){const r=from.get(id);if(q.promptTypes.includes('word')&&r&&/^\p{Script=Cyrillic}+(?:-\p{Script=Cyrillic}+)*$/u.test(r.text))list.push(r);}
    result=Object.freeze(list.concat(more));
   }else{
    const before=oldPool(p,settings,mode,level,method);result=more.length?Object.freeze(before.concat(more)):before;
   }
   put(pools,key,result,192);
  }
  if(themed||!snapshot?.cards.length)return result;
  let cache=ownPools.get(snapshot);if(!cache)ownPools.set(snapshot,cache=new Map());
  if(!cache.has(key)){
   const withOwn=oldPool({...p,deviceDictionary:snapshot},settings,mode,level,method);
   const local=withOwn.filter(r=>r.id.startsWith('user-')&&!newKeys.has(normal(r.text)));
   put(cache,key,Object.freeze([...result,...local]),64);
  }
  return cache.get(key);
 };
 editorialRecordForId=function(match,id){
  const s=match?.contentPack;if(!pinned(s))return oldRecord(match,id);
  validateGeneralCategorySelection(s);
  if(virtual(s)&&!sets.get(s.pack.id).has(id))return undefined;
  return records.get(id)||oldRecord({...match,contentPack:parent(s)},id);
 };
 filterSongLanguagePool=function(rows,match,mode='sing'){return oldSongs(rows,pinned(match?.contentPack)?{...match,contentPack:parent(match.contentPack)}:match,mode);};
 contentPackCount=function(s){
  if(!current(s))return oldCount(s);
  if(pinned(s))validateGeneralCategorySelection(s);
  if(virtual(s))return sets.get(rawPack(s).id).size;
  const id=rawPack(s).id;return QUIP_QUALITY_V6.counts[id]+(id==='general'?newRows.length:tags.get(id)||0);
 };
 editorialCategoryCounts=function(s,policy=validateGeneralCategorySelection(s)||QUIP_GENERAL_CATEGORIES_ALL){
  if(!current(s)||rawPack(s).id!=='general')return oldSummary(s,policy);
  if(pinned(s))validateGeneralCategorySelection(s);
  const previous=oldSummary(parent(s),policy);
  return {total:previous.total+newRows.length,available:previous.available+newRows.length-policy.excluded.reduce((n,id)=>n+(tags.get(id)||0),0),categories:previous.categories.map(c=>({...c,count:c.count+(tags.get(c.id)||0)}))};
 };
 const oldAvail=editorialAvailability,oldFast=editorialAvailabilityForCheck;
 function availability(s,settings,mode,level,method=null){
  if(!getContentPack(s).allowedModes.includes(mode))return {available:false,count:0,minimum:1,reason:'В этой подборке нет заданий для режима «'+getModeConfig(mode).title+'».'};
  const rows=editorialPoolFor(s,settings,mode,level,method),minimum=mode==='blitz'?3:1;
  if(!editorialPoolCounts.has(rows))editorialPoolCounts.set(rows,new Set(rows.map(editorialTaskKey)).size);
  const count=editorialPoolCounts.get(rows);return {available:count>=minimum,count,minimum,reason:count>=minimum?'':getModeConfig(mode).title+': доступно '+count+', нужно '+minimum+'. Измените сложность или подборку.'};
 }
 editorialAvailability=function(s,...a){return virtual(s)?availability(s,...a):oldAvail(s,...a);};
 editorialAvailabilityForCheck=function(s,...a){return virtual(s)?availability(s,...a):oldFast(s,...a);};
 const oldConfig=configurableEditorialTheme;
 configurableEditorialTheme=function(pack){return packs.get(pack.id)===pack||oldConfig(pack);};
 // The existing round planner expects a v1 catalog key. Only the new word
 // collections use their own declared modes; all reward math and sequencing
 // still use the same planner as standard play.
 const oldPick=pickMode;
 pickMode=function(level){
  if(!virtual(game?.contentPack)||game.modePlannerVersion==null)return oldPick(level);
  validateModePlan(game.modePlannerVersion,game.modePlannerState);
  const pack=getContentPack(game.contentPack),modes=MODE_LIST.filter(m=>game.modes.includes(m.id)&&pack.allowedModes.includes(m.id)&&modeAwardAvailability(m.id,game).available).map(m=>m.id);
  if(!modes.length)throw Error('Не выбрано ни одного режима подборки.');
  const planned=planMode(game.modePlannerState,{modes,rewards:modeOpportunityRewards(game,modes,level),recipientIndex:awardTeamIndex(),pairStart:game.roundIndex%2===0});
  game.modePlannerState=planned.state;return getMode(planned.modeId);
 };
 gameTypeCountCache=null;checkedPoolSources.splice(0,checkedPoolSources.length,...checkPoolSources());
 return Object.freeze({packs:Object.freeze([...packs.values()]),isCollection:virtual});
})();
