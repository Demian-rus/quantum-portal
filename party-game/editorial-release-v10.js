'use strict';
// CE04 appends a frozen edition and new thematic references; stored v1–9 snapshots always delegate.
// The v9 anti-repeat/weighting rules are preserved, with v10 membership and history keys.
const QuipExpansion10=(()=>{
 const d=QUIP_EXPANSION_V10,previousEdition={id:'quip',version:9,digest:QUIP_EXPANSION_V9.digest},edition={id:'quip',version:10,digest:d.digest},e=QUIP_EDITORIAL_EDITION_V2,versions=QUIP_EDITORIAL_PACK_VERSIONS_V2;
 if(d.parent!==previousEdition.digest||!/^[a-f0-9]{64}$/.test(d.digest))throw Error('Повреждена редакция словаря.');
 const old={get:getContentPack,latest:latestContentPackSelection,validate:validateGeneralCategorySelection,ref:validateEditorialReference,pin:pinEditorialSelection,pool:editorialPoolFor,record:editorialRecordForId,songs:filterSongLanguagePool,count:contentPackCount,summary:editorialCategoryCounts,avail:editorialAvailability,fast:editorialAvailabilityForCheck,config:configurableEditorialTheme,mode:pickMode,choose:chooseRememberedTask};
 const modes=['talk','mime','draw','blitz','secret'],methods=['talk','mime','draw'],stored=QuipEditorialSelection.STORED_MODES,tiers=QuipEditorialSelection.TIERS,legacy=['animals','geography','science'],empty=Object.freeze([]),clean=t=>QuipDeviceDictionary.normalize(t).replace(/ /g,'');
 const defs=new Map(QUIP_EXPANSION_V9.collections.map(c=>[c.id,{...c,ids:[...c.ids,...(d.links[c.id]||[])]}])),sets=new Map(),packs=new Map(),mixed=new Map(),idRows=new Map(),recs=new Map(),added=new Map(),ownKeys=new Set(),admissions=new Map(d.sing.map(([id,text,tier])=>[id,{text,tier}]));
 function keep(map,key,v,n){if(map.size>=n)map.delete(map.keys().next().value);map.set(key,v);return v;}
 function defPack(id,name,description,icon,n){return freezeEditorialData({id,version:4,name,description,icon,enabled:true,types:['word'],allowedModes:modes.slice(),secretMethods:methods.slice(),minCardsPerPool:1,criteria:{cardIds:[],sourcePacks:[]},unionSize:n});}
 for(const [id,text,tag,levels,secret] of d.rows){const cat=e.categories.indexOf(tag),theme=e.themes.indexOf(tag);if(cat<0||idRows.has(id)||ownKeys.has(clean(text))||!/^([0-3])([0-3])([0-3])00([0-3])0$/.test(levels)||!/[1-3]/.test(levels)||typeof secret!=='boolean')throw Error('Неверная карточка: '+id);
  const song=admissions.get(id),digits=song?levels.slice(0,3)+String(tiers.indexOf(song.tier)+1)+levels.slice(4):levels;
  const rec=Object.freeze([0,2**cat,theme<0?0:2**theme,digits,song?'ru':'']);recs.set(id,rec);
  idRows.set(id,Object.freeze({id,text,type:'word',pack:'core',categories:Object.freeze([tag]),difficulty:tiers[Number(levels.match(/[123]/)[0])-1]}));ownKeys.add(clean(text));added.set(tag,1+(added.get(tag)||0));}
 for(const c of defs.values()){const member=new Set(c.ids);if(!/^cx-[a-z0-9-]+$/.test(c.id)||member.size!==c.ids.length)throw Error('Неверный каталог: '+c.id);sets.set(c.id,member);packs.set(c.id,defPack(c.id,c.name,c.description,c.icon,member.size));}
 for(const id of legacy){const ids=new Set(QUIP_CE021_LEGACY_WORDS[id]);for(const [rid,,tag] of QUIP_EXPANSION_V8.rows)if(tag===id)ids.add(rid);for(const [rid,,tag] of QUIP_EXPANSION_V9.rows)if(tag===id)ids.add(rid);for(const r of idRows.values())if(r.categories.includes(id))ids.add(r.id);sets.set(id,ids);}
 const secretAllowed=new Map(d.rows.map(([id,,,l,s])=>[id,s]));
 const raw=s=>s?.pack||s,pin=s=>editorialSelection(s)&&s.edition?.version===10;
 const mixId=(ids,priority=null)=>'mix:'+ids.join('+')+(priority?'~'+priority:'');
 function compose(input,priority=null){const ids=[...new Set(input)].sort();if(!ids.length||ids.some(i=>!sets.has(i))||(priority&&!ids.includes(priority)))throw Error('Неизвестный состав подборок.');if(ids.length===1)return defs.has(ids[0])?{id:ids[0],version:4}:old.latest(ids[0]);return{id:mixId(ids,priority),version:4};}
 function mixture(id){
  if(typeof id!=='string'||!id.startsWith('mix:'))return null;if(mixed.has(id))return mixed.get(id);if(id.length>1800)throw Error('Слишком много подборок.');
  const [list,priority=null,...rest]=id.slice(4).split('~'),ids=list.split('+');if(rest.length||ids.length<2||compose(ids,priority).id!==id)throw Error('Некорректная комбинация подборок.');
  const union=new Set();for(const t of ids)for(const card of sets.get(t))union.add(card);
  const pack=defPack(id,'Смесь: '+ids.map(t=>name(t)).join(' + '),'Только обычные слова выбранных подборок.','◈',union.size);
  return keep(mixed,id,{ids,priority,union,pack},16);
 }
 function name(id){return defs.get(id)?.name||old.get(old.latest(id)).name;}
 function selectionInfo(s){const p=raw(s);if(p?.version!==4)return null;return packs.has(p.id)?{ids:[p.id],priority:null,union:sets.get(p.id),pack:packs.get(p.id)}:mixture(p.id);}
 const current=s=>pin(s)||(!editorialSelection(s)&&(!!selectionInfo(s)||usesEditorialV2(s)));
 function parent(s,id=selectionInfo(s)?'general':raw(s).id){
  if(pin(s))return {...s,pack:{id,version:versions[id]},edition:previousEdition};
  const snap=!selectionInfo(s)&&selectedDeviceSnapshot(s);
  return {selectionPolicyVersion:2,pack:{id,version:versions[id]},edition:previousEdition,promptRevisionVersion:1,excluded:(old.validate(s)?.excluded||[]).slice(),...(snap?{deviceDictionary:snap}:{})};
 }
 const emptySource=id=>({selectionPolicyVersion:2,pack:{id,version:versions[id]},edition:previousEdition,promptRevisionVersion:1,excluded:[]});
 validateEditorialReference=function(r){if(r?.version!==10)return old.ref(r);if(Object.keys(r).sort().join(',')!=='digest,id,version'||r.id!==edition.id||r.digest!==edition.digest)throw Error('Неизвестная редакция словаря. Сохранение защищено.');return r;};
 validateGeneralCategorySelection=function(s){if(!pin(s))return old.validate(s);validateEditorialReference(s.edition);
  if(!s.pack||Object.keys(s.pack).sort().join(',')!=='id,version')throw Error('Некорректная версия подборки.');
  if(selectionInfo(s)){if(!Array.isArray(s.excluded)||s.excluded.length||Object.hasOwn(s,'deviceDictionary'))throw Error('Недопустимый внешний словарь.');}
  else if(!Object.hasOwn(versions,s.pack.id)||s.pack.version!==versions[s.pack.id])throw Error('Неизвестная подборка.');
  return old.validate(parent(s));};
 getContentPack=function(s,registry=QUIP_CONTENT_PACKS){const i=registry===QUIP_CONTENT_PACKS&&selectionInfo(s);if(!i)return old.get(s,registry);if(editorialSelection(s)&&!pin(s))throw Error('Новая подборка недоступна старой партии.');validateGeneralCategorySelection(s);return i.pack;};
 latestContentPackSelection=function(id,registry=QUIP_CONTENT_PACKS){return registry===QUIP_CONTENT_PACKS&&(packs.has(id)||mixture(id))?{id,version:4}:old.latest(id,registry);};
 pinEditorialSelection=function(s){if(editorialSelection(s)){validateGeneralCategorySelection(s);return s;}if(selectionInfo(s))return {selectionPolicyVersion:2,pack:{id:s.id,version:4},excluded:[],edition:{...edition},promptRevisionVersion:1};const p=old.pin(s);return p.edition?.version===9&&!QuipExpansion09.selectionInfo(s)?{...p,edition:{...edition}}:p;};
 const cache=new Map(),personalCache=new WeakMap(),universe=new Map();
 // Legacy rows remain the original objects; song permissions are overlaid by ID, never by title.
 function record(id,p){if(recs.has(id))return recs.get(id);const r=old.record({contentPack:p},id),song=admissions.get(id);if(!song||!r)return r;
  const n=Object.freeze([r[0],r[1],r[2],r[3].slice(0,3)+String(tiers.indexOf(song.tier)+1)+r[3].slice(4),'ru']);recs.set(id,n);return n;}
 const songRows=new Map();
 function songRow(id,song,rec){if(idRows.has(id))return idRows.get(id);if(songRows.has(id))return songRows.get(id);
  const categories=Object.freeze(e.categories.filter((c,i)=>rec[1]&(2**i)));const row=Object.freeze({id,text:song.text,type:'word',pack:'core',categories,difficulty:song.tier});songRows.set(id,row);return row;}
 function eligibleUniverse(req,settings,mode,level,method){const key=JSON.stringify(req);if(universe.has(key))return universe.get(key);const rows=new Map();
  for(const id of Object.keys(versions))for(const r of old.pool(emptySource(id),{...settings,promptTypes:['word','phrase','idiom']},mode,level,method))if(!rows.has(r.id))rows.set(r.id,r);return keep(universe,key,rows,22);}
 const installedPools=new WeakSet(),installedRows=new WeakSet();
 function installed(rows){if(!installedPools.has(rows)){installedPools.add(rows);for(const r of rows)installedRows.add(r);}return rows;}
 editorialPoolFor=function(s,settings,mode,level,method=null){
  if(!current(s))return old.pool(s,settings,mode,level,method);if(pin(s))validateGeneralCategorySelection(s);
  const info=selectionInfo(s),p=parent(s),actual=method||mode,ordinary=['talk','mime','draw','blitz'].includes(actual);const singing=actual==='sing';if(!ordinary&&!singing)return info?empty:installed(old.pool(p,settings,mode,level,method));if(singing&&info)return empty;
  const snap=p.deviceDictionary;delete p.deviceDictionary;
  const req=editorialRequest({...p,edition:{id:'quip',version:3,digest:QUIP_CATALOG_DELTA.digest}},settings,mode,level,method);
  const key=JSON.stringify([raw(s).id,p.promptRevisionVersion??null,req]);let rows=cache.get(key);
  if(!rows){const pos=stored.indexOf(actual),ts=new Set(req.tiers.map(t=>String(tiers.indexOf(t)+1))),can=info||old.get(p).allowedModes?.includes(mode)!==false;
   const excludedMask=req.excludedCategories.reduce((mask,c)=>mask|2**e.categories.indexOf(c),0);const accept=(r,sourceOK=true)=>can&&sourceOK&&req.promptTypes.includes('word')&&(!info||info.union.has(r.id))&&!(record(r.id,p)[1]&excludedMask)&&ts.has(record(r.id,p)[3][pos])&&(mode!=='secret'||secretAllowed.get(r.id));
   if(singing){
    const base=old.pool(p,settings,mode,level,method);
    const pack=old.get(p),methodOK=(!pack.allowedModes||pack.allowedModes.includes('sing'))&&(mode!=='secret'||!pack.secretMethods||pack.secretMethods.includes('sing'));
    if(!req.languages.includes('ru')||!can||!methodOK)rows=base;
    else{const next=base.slice();for(const [id,song] of admissions){
      if(!ts.has(String(tiers.indexOf(song.tier)+1)))continue;
      const rec=record(id,p);if(!rec)throw Error('Неизвестный ID темы «Напой»: '+id);
      if(rec[1]&excludedMask)continue;
      if(p.pack.id!=='general'){const ix=e.themes.indexOf(p.pack.id);if(ix<0||!(rec[2]&2**ix))continue;}
      next.push(songRow(id,song,rec));}
     rows=Object.freeze(next);}
   }else if(info&&!req.promptTypes.includes('word'))rows=empty;
   else{const base=[];if(info){const known=eligibleUniverse(req,settings,mode,level,method);for(const id of info.union){const r=known.get(id);if(r)base.push(r);}}
    else{for(const r of old.pool(p,settings,mode,level,method))base.push(r);}
    for(const r of idRows.values())if(accept(r,info||p.pack.id==='general'||r.categories.includes(p.pack.id)))base.push(r);
    rows=Object.freeze(base);}keep(cache,key,rows,112);
  }
  // RU admissions extend the shipped catalogue; both language-filtered device song pools and ordinary device pools still belong to the pinned snapshot.
  if(info||!snap?.cards.length)return installed(rows);let c=personalCache.get(snap);if(!c)personalCache.set(snap,c=new Map());if(!c.has(key)){const reserved=singing?new Set(rows.map(r=>clean(r.text))):ownKeys;const own=old.pool({...p,deviceDictionary:snap},settings,mode,level,method).filter(r=>r.id.startsWith('user-')&&!reserved.has(clean(r.text)));keep(c,key,Object.freeze([...rows,...own]),32);}return installed(c.get(key));
 };
 editorialRecordForId=function(match,id){const s=match?.contentPack;if(!pin(s))return old.record(match,id);validateGeneralCategorySelection(s);const i=selectionInfo(s);if(i&&!i.union.has(id))return undefined;return record(id,parent(s));};
 filterSongLanguagePool=function(rows,match,m='sing'){if(!pin(match?.contentPack))return old.songs(rows,match,m);const langs=songLanguagePolicy(match);if(!langs||(m!=='sing'&&match.songLanguagePolicyVersion!==2))return rows;return rows.filter(r=>langs.includes(editorialRecordForId(match,r.id)?.[4]));};
 contentPackCount=function(s){if(!current(s))return old.count(s);if(pin(s))validateGeneralCategorySelection(s);const info=selectionInfo(s);return info?info.union.size:old.count(parent(s))+(raw(s).id==='general'?idRows.size:added.get(raw(s).id)||0);};
 editorialCategoryCounts=function(s,policy=validateGeneralCategorySelection(s)||QUIP_GENERAL_CATEGORIES_ALL){if(!current(s)||raw(s).id!=='general')return old.summary(s,policy);const prev=old.summary(parent(s),policy);return{total:prev.total+idRows.size,available:prev.available+idRows.size-policy.excluded.reduce((n,id)=>n+(added.get(id)||0),0),categories:prev.categories.map(c=>({...c,count:c.count+(added.get(c.id)||0)}))};};
 function availability(s,settings,mode,level,method=null){const rows=editorialPoolFor(s,settings,mode,level,method),minimum=mode==='blitz'?3:1;
  if(!editorialPoolCounts.has(rows))editorialPoolCounts.set(rows,new Set(rows.map(editorialTaskKey)).size);const count=editorialPoolCounts.get(rows);return {count,minimum,available:count>=minimum,reason:count>=minimum?'':getModeConfig(mode).title+': доступно '+count+', нужно '+minimum+'. Измените настройки.'};}
 editorialAvailability=function(s,...a){return selectionInfo(s)?availability(s,...a):old.avail(s,...a);};editorialAvailabilityForCheck=function(s,...a){return selectionInfo(s)?availability(s,...a):old.fast(s,...a);};
 configurableEditorialTheme=function(pack){return !!selectionInfo(pack)||old.config(pack);};
 pickMode=function(level){if(!selectionInfo(game?.contentPack)||game.modePlannerVersion==null)return old.mode(level);validateModePlan(game.modePlannerVersion,game.modePlannerState);const ms=MODE_LIST.filter(m=>game.modes.includes(m.id)&&modes.includes(m.id)&&modeAwardAvailability(m.id,game).available).map(m=>m.id);if(!ms.length)throw Error('Нет режимов для выбранной смеси.');
  const r=planMode(game.modePlannerState,{modes:ms,rewards:modeOpportunityRewards(game,ms,level),recipientIndex:awardTeamIndex(),pairStart:game.roundIndex%2===0});game.modePlannerState=r.state;return getMode(r.modeId);};
 // Each card has exactly one owner in a mixture. Rendezvous assignment uses
 // the compatible pool, favouring the smaller of overlapping subject lists.
 const partitions=new WeakMap(),memIndex=new WeakMap(),histIndex=new WeakMap(),keyCache=new WeakMap();
 function hash(text){let n=2166136261;for(let i=0;i<text.length;i++)n=Math.imul(n^text.charCodeAt(i),16777619);n^=n>>>16;n=Math.imul(n,0x45d9f3b);return (n^(n>>>16))>>>0;}
 function partition(rows,info){let by=partitions.get(rows);if(!by)partitions.set(rows,by=new Map());if(by.has(info.pack.id))return by.get(info.pack.id);
  const owners=new Map(),parts=new Map(info.ids.map(id=>[id,[]])),sizes=new Map(info.ids.map(id=>[id,0]));
  const member=(id,r)=>r.meta?.wordsOverlay===true?r.meta.wordsThemes.includes(id):sets.get(id).has(r.id);
  for(const id of info.ids)for(const r of rows)if(member(id,r))sizes.set(id,1+sizes.get(id));
  for(const r of rows){let best=null,v=Infinity;for(const id of info.ids)if(member(id,r)){const h=-Math.log((1+hash(id+'|'+r.id))/4294967297)*Math.pow(sizes.get(id),.5);if(h<v){v=h;best=id;}}if(best){parts.get(best).push(r);owners.set(r.id,best);}}
  const state={parts,owners};return keep(by,info.pack.id,state,4);
 }
 function rankOf(h){if(histIndex.has(h))return histIndex.get(h);validateHistoryKeys(h.seen);const m=new Map();h.seen.forEach((k,i)=>{m.set(k,i);if(k.startsWith('person:text:'))m.set('prompt:text:'+k.slice(12),i);});histIndex.set(h,m);return m;}
 function memoryOf(mem){if(memIndex.has(mem))return memIndex.get(mem);validateTaskMemory(mem);const m=new Map(mem.seen);for(const [k,id]of mem.seen)if(k.startsWith('person:text:')){const a='prompt:text:'+k.slice(12);m.set(a,Math.max(id,m.get(a)||0));}memIndex.set(mem,m);return m;}
 function keysOf(r){if(keyCache.has(r))return keyCache.get(r);const keys=selectionRecordKeys(r),both=r.type==='person'?[...keys,'prompt:text:'+normalizeTaskText(r.text)]:keys;if(Object.isFrozen(r))keyCache.set(r,both);return both;}
 function pickBucket(parts,priority,random){let weights=[],sum=0;for(const [id,list] of parts)if(list.length){const w=Math.pow(list.length,.18);sum+=w;weights.push([id,list,w]);}if(!sum)throw Error('Нет подходящих карточек.');
  if(weights.length>1&&priority&&weights.some(([id])=>id===priority)){const rest=weights.reduce((n,[id,,w])=>n+(id===priority?0:w),0);let item=weights.find(([id])=>id===priority);sum+=1.5*rest-item[2];item[2]=1.5*rest;}
  const roll=random()*sum;let t=0;for(const a of weights){t+=a[2];if(roll<t)return a;}return weights.at(-1);
 }
 const tailCache=new WeakMap(),pastTail=new WeakMap();
 function recent(history,mem){let now=tailCache.get(history);if(!now){now=[];for(let i=history.seen.length-1;i>=0&&now.length<2;i--){const k=history.seen[i];if(k.startsWith('prompt:id:'))now.push(k.slice(10));}tailCache.set(history,now);}
  if(now.length===2||!mem.parties.length)return now;let last=pastTail.get(mem);if(!last){last=[];for(let i=mem.seen.length-1;i>=0&&last.length<2;i--){const [k,p]=mem.seen[i];if(p===mem.parties.at(-1)&&k.startsWith('prompt:id:'))last.push(k.slice(10));}pastTail.set(mem,last);}return now.concat(last).slice(0,2);}
 function select(rows,s,h,mem,excluded=[],random=Math.random){
  if(!rows.length)throw Error('Нет подходящих карточек.');const info=selectionInfo(s),part=info&&partition(rows,info),rank=rankOf(h),past=memoryOf(mem),now=new Set(mem.parties.filter(id=>id!==h.partyId)),x=new Set(excluded.map(normalizeTaskText)),tail=recent(h,mem),recentGroups=tail.map(id=>(d.groups?.[id]||QuipExpansion09.group(id))).filter(Boolean),recentOwners=part?tail.map(id=>part.owners.get(id)):[],streak=recentOwners.length===2&&recentOwners[0]&&recentOwners[0]===recentOwners[1]?recentOwners[0]:null;
  const alias=new Set();if(x.size){for(const r of rows)if(x.has(editorialTaskKey(r)))for(const k of keysOf(r))alias.add(k);}
  const group=r=>d.groups?.[r.id]||QuipExpansion09.group(r.id)||null,blocked=r=>x.size&&(x.has(editorialTaskKey(r))||keysOf(r).some(k=>alias.has(k))),free=r=>!blocked(r)&&keysOf(r).every(k=>!rank.has(k)&&!now.has(past.get(k)));
  const from=list=>list[Math.floor(random()*list.length)],trial=()=>part?from(pickBucket(part.parts,info.priority,random)[1]):from(rows);
  let picked=null,exhausted=false,released=0;
  // Bounded rejection is unbiased conditional on eligible cards. When history
  // is dense, exactly release previous parties oldest-first, then (only if
  // every eligible card was used this party) prefer the least-recently used.
  for(let n=0;n<12;n++){const r=trial();if(free(r)){if(recentGroups.includes(group(r))&&n<3)continue;if(streak&&n<2&&part.owners.get(r.id)===streak&&random()<.45)continue;picked=r;break;}}
  if(!picked){let age=Infinity,archive=Infinity,allowed=[];for(const r of rows){if(blocked(r))continue;const keys=keysOf(r);let a=-1,b=-1;for(const k of keys){a=Math.max(a,rank.get(k)??-1);const p=past.get(k);if(now.has(p))b=Math.max(b,p);}
    if(a<age||a===age&&b<archive){age=a;archive=b;allowed=[];}if(a===age&&b===archive)allowed.push(r);}
   if(!allowed.length)throw Error('В раунде не осталось разных заданий.');exhausted=age!==-1;released=archive<0?0:mem.parties.indexOf(archive)+1;
   if(recentGroups.length&&allowed.length>1){const fresh=allowed.filter(r=>!recentGroups.includes(group(r)));if(fresh.length&&random()<.86)allowed=fresh;}
   if(part){const buckets=new Map(info.ids.map(id=>[id,[]]));for(const r of allowed){const id=part.owners.get(r.id);if(id)buckets.get(id).push(r);}picked=from(pickBucket(buckets,info.priority,random)[1]);}else picked=from(allowed);
  }
  return {record:picked,history:rememberTaskKeys(h,keysOf(picked)),theme:part?.owners.get(picked.id)||null,exhausted,released};
 }
 chooseRememberedTask=function(rows,excluded=[]){if(!pin(game?.contentPack)||(!installedPools.has(rows)&&!rows.every(r=>installedRows.has(r))))return old.choose(rows,excluded);const sel=select(rows,game.contentPack,game.taskHistory,taskMemory,excluded);game.taskHistory=sel.history;return sel.record;};
 const rememberSettings=rememberPackSettings;rememberPackSettings=function(){rememberSettings();if(!selectionInfo(options.contentPack))return;const prefs=options.packPreferences,keys=Object.keys(prefs).filter(k=>k.startsWith('mix:'));if(keys.length>16){const next={...prefs},current=raw(options.contentPack).id+'@4';for(const k of keys.filter(k=>k!==current).slice(0,keys.length-16))delete next[k];options.packPreferences=next;}};
 gameTypeCountCache=null;checkedPoolSources.splice(0,checkedPoolSources.length,...checkPoolSources());
 return Object.freeze({packs:Object.freeze([...packs.values()]),compose,selectionInfo:s=>selectionInfo(s)||QuipExpansion09.selectionInfo(s),name,select,partition,legacy:Object.freeze(legacy),size:id=>sets.get(id)?.size,group:id=>d.groups?.[id]||QuipExpansion09.group(id)||null});
})();
