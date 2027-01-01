'use strict';
// Sparse overlay integration. Historical pinned selections WITHOUT the new
// field never consult today's live words store; a tournament pins it once.
const QuipWordsRuntime=(()=>{
 const W=QuipWordsModel,D=QuipDeviceDictionary,old={validate:validateGeneralCategorySelection,pin:pinEditorialSelection,pool:editorialPoolFor,record:editorialRecordForId,available:editorialAvailability,fast:editorialAvailabilityForCheck,count:contentPackCount,categories:editorialCategoryCounts,choose:chooseRememberedTask};
 let baseRows=null,pendingBase=null,store=null,preview=null,cache=new WeakMap(),rowCache=new WeakMap(),aliases=new WeakMap();
 const wordsStore=()=>store||(store=W.createStore(localStorage));
 const legacy=()=>deviceDictionary().read(),strip=s=>{if(!s||!Object.hasOwn(s,'wordsOverlay'))return s;const {wordsOverlay,...rest}=s;return rest;};
 async function loadCatalog(){
  if(baseRows)return baseRows;if(pendingBase)return pendingBase;
  pendingBase=(async()=>{if(typeof DecompressionStream!=='function')throw Error('Браузер не поддерживает автономный индекс слов.');const bytes=Uint8Array.from(atob(QUIP_WORDS_CATALOG_GZIP),c=>c.charCodeAt(0)),json=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text(),raw=JSON.parse(json);if(raw.length!==QUIP_WORDS_META.total||new Set(raw.map(r=>r[0])).size!==raw.length)throw Error('Повреждён индекс слов.');baseRows=Object.freeze(raw.map(W.rowFromCompact));return baseRows;})();try{return await pendingBase;}finally{pendingBase=null;}
 }
 async function catalog(){return W.combined(await loadCatalog(),legacy(),wordsStore().read());}
 function invalidate(){preview=null;cache=new WeakMap();if(typeof gameTypeCountCache!=='undefined')gameTypeCountCache=null;}
 function liveSnapshot(){
  const raw=localStorage.getItem(W.KEY);if(raw===null)return null;const deviceRaw=localStorage.getItem(D.KEY);if(preview&&preview.raw===raw&&preview.deviceRaw===deviceRaw)return preview.snapshot;
  const snapshot=wordsStore().pin(legacy());if(snapshot)W.validateSnapshot(snapshot);preview={raw,deviceRaw,snapshot};return snapshot;
 }
 function snapshot(s){
  if(editorialSelection(s)){if(!Object.hasOwn(s,'wordsOverlay'))return null;const p=W.validateSnapshot(s.wordsOverlay);if(p.edition!==s.edition?.digest)throw Error('Правки относятся к другой редакции.');return p;}
  return s&&(QuipExpansion10.selectionInfo(s)||usesEditorialV2(s))?liveSnapshot():null;
 }
 validateGeneralCategorySelection=function(s){if(!Object.hasOwn(s||{},'wordsOverlay'))return old.validate(s);if(!editorialSelection(s)||s.edition?.version!==10)throw Error('Неизвестный формат закреплённых правок.');snapshot(s);return old.validate(strip(s));};
 pinEditorialSelection=function(s){
  if(editorialSelection(s)){validateGeneralCategorySelection(s);return s;}
  const result=old.pin(s),p=liveSnapshot();return p&&result.edition?.version===10?{...result,wordsOverlay:p}:result;
 };
 function membership(s,c){
  const pack=s.pack||s,id=pack.id;if(id==='general')return c.general;
  const info=QuipExpansion10.selectionInfo(s);if(info)return info.ids.some(t=>c.themes.includes(t));
  return c.themes.includes(id);
 }
 function permitted(s,settings,mode,level,method,c){
  const actual=mode==='secret'?method:mode,pack=getContentPack(strip(s));
  if(!membership(s,c)||!actual||!c.modes[actual]||!W.allowed(c.type,actual,c.text))return false;
  if(pack.allowedModes&&(!pack.allowedModes.includes(mode)||!pack.allowedModes.includes(actual))||mode==='secret'&&(!c.secret.includes(actual)||pack.secretMethods&&!pack.secretMethods.includes(actual)))return false;
  if((s.pack||s).id!=='general'&&pack.types&&!pack.types.includes(c.type))return false;
  if(!QuipEditorialSelection.tiersFor(settings.taskDifficultyPolicy,mode,level,mode==='secret'?actual:null).includes(c.modes[actual]))return false;
  const types=mode==='blitz'?['word']:(settings.promptTypes||['word','phrase','idiom']);if(['talk','mime','draw','blitz'].includes(actual)&&!types.includes(c.type))return false;
  if(actual==='sing'&&!(songLanguagePolicy(settings)||['ru','en']).includes(c.language))return false;
  const excluded=old.validate(strip(s))?.excluded||[];if(c.categories.some(x=>excluded.includes(x)))return false;
  return true;
 }
 function overlayRows(p){if(!rowCache.has(p))rowCache.set(p,new Map(p.entries.map(e=>{const r=W.runtimeRow(e);if(e.base)aliases.set(r,e.base);return [e.id,r];})));return rowCache.get(p);}
 editorialPoolFor=function(s,settings,mode,level,method=null){
  const p=snapshot(s);if(!p)return old.pool(s,settings,mode,level,method);const base=old.pool(strip(s),settings,mode,level,method),actual=mode==='secret'?method:mode;
  let c=cache.get(p);if(!c){c=new WeakMap();cache.set(p,c);}let by=c.get(base);if(!by){by=new Map();c.set(base,by);}
  const key=JSON.stringify([s.pack||s,s.excluded||[],settings.promptTypes||[],settings.taskDifficultyPolicy||null,songLanguagePolicy(settings),mode,level,method]);if(by.has(key))return by.get(key);
  const records=overlayRows(p),patched=new Set(p.entries.map(e=>e.id)),rows=base.filter(r=>!patched.has(r.id)),seen=new Set(rows.map(r=>D.normalize(r.text||r.question)));
  for(const e of p.entries){if(!permitted(s,settings,mode,level,method,e.card))continue;const row=records.get(e.id),name=D.normalize(row.text||row.question);
   // New own cards must not create duplicates in an eligible pool. Built-in
   // historical same-text entries remain distinct and history still deduplicates.
   if(e.origin==='personal'&&seen.has(name))continue;rows.push(row);seen.add(name);}
  const result=Object.freeze(rows);if(by.size>=64)by.delete(by.keys().next().value);by.set(key,result);return result;
 };
 editorialRecordForId=function(match,id){const p=snapshot(match.contentPack),e=p?.entries.find(x=>x.id===id);if(e)return W.tuple(e);return old.record(match.contentPack===strip(match.contentPack)?match:{...match,contentPack:strip(match.contentPack)},id);};
 function avail(s,settings,mode,level,method=null){const rows=editorialPoolFor(s,settings,mode,level,method),minimum=Math.max(getContentPack(strip(s)).minCardsPerPool||1,mode==='blitz'?3:1),count=new Set(rows.map(editorialTaskKey)).size;return {count,minimum,available:count>=minimum,reason:count>=minimum?'':getModeConfig(mode).title+': доступно '+count+', нужно '+minimum+'. Измените настройки.'};}
 editorialAvailability=function(s,...args){return snapshot(s)?avail(s,...args):old.available(s,...args)};
 editorialAvailabilityForCheck=function(s,...args){return snapshot(s)?avail(s,...args):old.fast(s,...args)};
 contentPackCount=function(s){const p=snapshot(s),n=old.count(strip(s));if(!p)return n;return n+p.entries.reduce((delta,e)=>{const a=e.origin==='builtin'&&membership(s,e.base),b=membership(s,e.card);return delta+(b?1:0)-(a?1:0);},0)};
 editorialCategoryCounts=function(s,policy=validateGeneralCategorySelection(s)||QUIP_GENERAL_CATEGORIES_ALL){
  const base=old.categories(strip(s),policy),p=snapshot(s);if(!p||(s.pack||s).id!=='general')return base;const excluded=policy.excluded,counts=new Map(base.categories.map(c=>[c.id,c.count]));let total=base.total,available=base.available;
  for(const e of p.entries){if(e.origin==='builtin'&&e.base.general){total--;if(!e.base.categories.some(c=>excluded.includes(c)))available--;for(const c of e.base.categories)counts.set(c,(counts.get(c)||0)-1);}if(e.card.general){total++;if(!e.card.categories.some(c=>excluded.includes(c)))available++;for(const c of e.card.categories)counts.set(c,(counts.get(c)||0)+1);}}
  return {...base,total,available,categories:base.categories.map(c=>({...c,count:Math.max(0,counts.get(c.id)||0)}))};
 };
 // The v10 ranking algorithm already accounts for history, recent parties,
 // and collection priority. Reuse it for overlay pools; no new scoring/RNG.
 chooseRememberedTask=function(rows,excluded=[]){if(!game||!snapshot(game.contentPack))return old.choose(rows,excluded);const sel=QuipExpansion10.select(rows,game.contentPack,game.taskHistory,taskMemory,excluded);game.taskHistory=sel.history;return sel.record;};
 // Protect the original text/identity during renaming across new parties.
 const oldKeys=taskRecordKeys;
 taskRecordKeys=function(row){const keys=oldKeys(row);const original=aliases.get(row);if(original){const text=normalizeTaskText(original.text),domain=original.type==='number'?'question':original.type==='person'?'person':'prompt';for(const k of [domain+':text:'+text,domain+':id:'+row.id,'prompt:text:'+text])if(!keys.includes(k))keys.push(k);}return keys;};
 // Preserve all v135 cached-source guards; the new wrappers are explicit.
 if(typeof checkedPoolSources!=='undefined')checkedPoolSources.splice(0,checkedPoolSources.length,...checkPoolSources());
 function exportJSON(){const payload={kind:'quip-words',version:1,legacy:legacy(),local:wordsStore().read()};return JSON.stringify({...payload,digest:D.hash(payload)},null,2);}
 function merge(raw,base){
  if(typeof raw!=='string'||raw.length>W.MAX_STORE+D.MAX_BYTES+100000)throw Error('Слишком большой файл.');
  const doc=JSON.parse(raw);let incoming,local;
  if(doc.kind==='quip-device-dictionary'&&doc.version===1){incoming=doc.data;local=W.fresh();}
  else{const {digest,...payload}=doc;if(doc.kind!=='quip-words'||doc.version!==1||D.hash(payload)!==digest)throw Error('Неизвестный формат или повреждённая копия.');incoming=doc.legacy;local=doc.local;}
  D.validate(incoming,deviceDictionaryEnvironment());W.validate(local);
  const a=legacy(),b=wordsStore().read(),before=W.combined(base,a,b);
  function add(target,source,key){let count=0;for(const e of source){const old=target.find(x=>x[key]===e[key]);if(old){if(D.canonical(old)!==D.canonical(e))throw Error('Конфликт '+key+': '+e[key]+'. Сначала экспортируйте текущие данные.');}else{target.push(e);count++;}}return count;}
  let n=add(a.cards,incoming.cards,'id')+add(a.drafts,incoming.drafts,'id')+add(b.patches,local.patches,'id')+add(b.personal,local.personal,'id')+add(b.drafts,local.drafts,'id');
  for(const g of local.groups){const old=b.groups.find(x=>x.id===g.id);if(!old){if(b.groups.some(x=>W.normal(x.name)===W.normal(g.name)))throw Error('Категория «'+g.name+'» уже существует с другим ID.');b.groups.push(g);n++;}else{if(old.name!==g.name)throw Error('Конфликт названия категории: '+g.name);const merged=[...new Set([...old.ids,...g.ids])];n+=merged.length-old.ids.length;old.ids=merged;}}
  // Keep the most recent receipt for an existing queue key; never replace a
  // confirmed current receipt with an older queued status.
  for(const q of incoming.queue){const old=a.queue.find(x=>x.key===q.key);if(!old){a.queue.push(q);n++;}else if(!old.remote&&q.remote){Object.assign(old,q);n++;}}
  for(const c of a.cards){const key=D.hash(c);if(!a.queue.some(q=>q.key===key)){a.queue.push({key,card:c,state:'queued',attempts:0,nextAttemptAt:0,error:'',remote:null});n++;}}
  if(a.cards.length+b.personal.length>W.MAX_PERSONAL)throw Error('Превышен лимит личных карточек.');
  D.validate(a,deviceDictionaryEnvironment());W.validate(b);
  const after=W.combined(base,a,b);
  for(const [name,ids] of after.names){const unique=[...new Set(ids)];if(unique.length<2)continue;const existing=new Set(before.names.get(name)||[]);if(unique.some(id=>!existing.has(id)))throw Error('Дубликат: '+after.byId.get(unique[0]).card.text+'. Импорт не изменил данные.');}
  return {a,b,n};
 }
 async function previewImport(raw){const r=merge(raw,await loadCatalog());return 'Проверено. Новых записей: '+r.n+'. Существующие данные не будут перезаписаны.';}
 async function importJSON(raw){const base=await loadCatalog();return wordsStore().lock(()=>{const {a,b,n}=merge(raw,base);if(!n)return 0;const originals=[[D.KEY,localStorage.getItem(D.KEY)],[W.KEY,localStorage.getItem(W.KEY)]];try{deviceDictionary().write(()=>a);wordsStore().write(()=>b);}catch(e){for(const [k,v] of originals){if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}invalidate();throw e;}invalidate();return n;});}
 return Object.freeze({async setGroups(id,groups){return wordsStore().setGroups(id,groups,await loadCatalog(),legacy);},exportJSON,previewImport,importJSON,store:wordsStore,loadCatalog,catalog,legacy,invalidate,snapshot,strip,membership,permitted,async save(input,id,opts){const r=await wordsStore().save(input,id,await loadCatalog(),legacy,opts);invalidate();return r;},async restore(id){const r=await wordsStore().restore(id);invalidate();return r;},async removePersonal(id){const r=await wordsStore().removePersonal(id);invalidate();return r;},async setEnabled(value){return wordsStore().lock(()=>{const r=deviceDictionary().setEnabled(!!value);invalidate();return r;});}});
})();
