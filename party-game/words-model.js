'use strict';
// WORDS 01: local edits are versioned, sparse and independent of shipped content.
// The old device dictionary remains in place for historical parties, drafts and queue.
const QuipWordsModel=(()=>{
 const D=QuipDeviceDictionary,KEY='kvip:words-local:v1',LOCK='kvip:words-writes:v1',VERSION=1,MAX_PERSONAL=500,MAX_EDITS=500,MAX_STORE=1000000,MAX_SNAPSHOT=240000;
 const MODES=D.MODES.slice(),METHODS=['talk','mime','draw','sing','yesno'],TIERS=D.TIERS,FORMS=D.FORMS,CAT=Object.keys(QUIP_WORDS_META.cats),THEMES=Object.keys(QUIP_WORDS_META.themes),baseEdition=QUIP_WORDS_META.edition;
 const clone=v=>JSON.parse(JSON.stringify(v)),normal=D.normalize,plain=o=>{D.canonical(o);return o},fail=m=>{throw Error('Слова: '+m)},fresh=()=>({version:1,revision:0,patches:[],personal:[],drafts:[],groups:[{id:'mine',name:'Мои слова',ids:[]}]});
 const exact=(o,keys)=>{if(!o||Array.isArray(o)||Object.keys(o).sort().join('|')!==keys.slice().sort().join('|'))fail('Неизвестный формат данных.');};
 const bytes=v=>JSON.stringify(v).length;
 function str(x,n,empty=false){if(typeof x!=='string'||x.length>n||!empty&&!x.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(x))fail('Проверьте текст и длину поля.');return x;}
 function list(x,k,n,empty=true){if(!Array.isArray(x)||x.length>n||!empty&&!x.length||new Set(x).size!==x.length||x.some(v=>!k.includes(v)))fail('Проверьте категории и подборки.');return x;}
 const allowed=(type,mode,text)=>mode==='sing'?['song','word'].includes(type):mode==='yesno'?['person','word','phrase'].includes(type):D.allowed(type,mode,text);
 function cleanCard(v,{draft=false,historical=false}={}){
  plain(v);exact(v,['text','type','categories','themes','modes','secret','language','comment','number','general','meta','source']);
  const c=clone(v);str(c.text,240,draft);if(!draft){c.text=c.text.trim().replace(/\s+/gu,' ');if(!normal(c.text))fail('Введите буквы или цифры.');}
  if(!FORMS.includes(c.type)||!draft&&c.type==='word'&&/\s/u.test(c.text))fail('Выберите подходящий тип задания.');
  list(c.categories,CAT,30,draft);list(c.themes,THEMES,THEMES.length,true);
  exact(c.modes,MODES);for(const m of MODES)if(c.modes[m]!==null&&(!TIERS.includes(c.modes[m])||!draft&&!allowed(c.type,m,c.text)))fail('Несовместимый режим: '+m);
  if(!draft&&!Object.values(c.modes).some(Boolean))fail('Включите хотя бы один режим.');
  list(c.secret,METHODS,5,true);if(!draft&&c.secret.some(m=>!c.modes[m]))fail('Секретка использует только включённые способы.');
  if(!['','ru','en'].includes(c.language)||(!draft&&(c.modes.sing!==null?!['ru','en'].includes(c.language):c.language!=='')))fail('Укажите язык «Напой».');
  str(c.comment,600,true);str(c.source,120,true);if(typeof c.general!=='boolean')fail('Некорректная принадлежность общему набору.');
  if(c.meta!==null){if(!c.meta||Array.isArray(c.meta)||typeof c.meta!=='object'||bytes(c.meta)>20000)fail('Некорректные метаданные.');}
  if(c.number!==null){exact(c.number,['answer','unit','source','checks']);for(const [k,max] of Object.entries({answer:50,unit:80,source:500,checks:600}))str(c.number[k],max,draft||historical&&['unit','checks'].includes(k));
    if(!draft&&(!/^-?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/u.test(c.number.answer.replace(/^−/,'-'))||!Number.isFinite(Number(c.number.answer.replace(/^−/,'-').replace(',','.')))||(!/^https:\/\/[^\s<>]+$/i.test(c.number.source)&&!(historical&&['calculation','catalog-v4'].includes(c.number.source)))||(!historical&&c.number.checks.length<12)))fail('Проверьте числовой ответ, единицу, HTTPS-источник и описание проверки (от 12 символов).');
  }
  if(!draft&&(c.type==='number')!==(c.number!==null))fail('Числовые поля относятся только к числовому вопросу.');
  return c;
 }
 const sourceId=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9-]{0,100}$/i.test(id),personalId=id=>typeof id==='string'&&/^local-word-[a-f0-9-]{16,64}$/.test(id);
 function baseInfo(r){return {edition:r.origin==='builtin'?baseEdition.digest:'',revision:r.origin==='legacy'?r.revision:0,text:r.card.text,type:r.card.type,categories:r.card.categories.slice(),themes:r.card.themes.slice(),general:r.card.general};}
 function checkBase(b){
  exact(b,['edition','revision','text','type','categories','themes','general']);str(b.edition,64,true);if(b.edition&&!/^[a-f0-9]{64}$/.test(b.edition)||!Number.isSafeInteger(b.revision)||b.revision<0||!FORMS.includes(b.type)||typeof b.general!=='boolean')fail('Некорректная ссылка на оригинал.');str(b.text,240);list(b.categories,CAT,30,true);list(b.themes,THEMES,THEMES.length);return b;
 }
 function checkEntry(e,personal=false){
  exact(e,['id','origin','revision','base','card']);if(!sourceId(e.id)||!Number.isSafeInteger(e.revision)||e.revision<1||(personal?e.origin!=='personal'||!personalId(e.id)||e.base!==null:!['builtin','legacy'].includes(e.origin)||!e.base))fail('Некорректная карточка.');if(e.base)checkBase(e.base);cleanCard(e.card,{historical:e.origin==='builtin'});return e;
 }
 function validate(s){
  plain(s);if(!Object.hasOwn(s,'groups'))s.groups=fresh().groups;
  exact(s,['version','revision','patches','personal','drafts','groups']);if(s.version!==1||!Number.isSafeInteger(s.revision)||s.revision<0||!Array.isArray(s.patches)||s.patches.length>MAX_EDITS||!Array.isArray(s.personal)||s.personal.length>MAX_PERSONAL||!Array.isArray(s.drafts)||s.drafts.length>MAX_PERSONAL||bytes(s)>MAX_STORE)fail('Неизвестная версия или превышён лимит локального словаря.');
  const ids=new Set(),names=new Set();for(const e of [...s.patches,...s.personal]){checkEntry(e,e.origin==='personal');if(ids.has(e.id))fail('Повтор ID.');ids.add(e.id);if(e.origin==='personal'){const n=normal(e.card.text);if(names.has(n))fail('Повтор личного задания.');names.add(n);}}
  if(!Array.isArray(s.groups)||s.groups.length>100||!s.groups.length)fail('Проверьте личные категории.');
  const groupIds=new Set(),groupNames=new Set();for(const g of s.groups){exact(g,['id','name','ids']);if(g.id!=='mine'&&!/^words-group-[a-f0-9-]{16,64}$/.test(g.id)||groupIds.has(g.id))fail('Повреждён ID категории.');str(g.name,60);const name=normal(g.name);if(!name||groupNames.has(name)||g.id==='mine'&&g.name!=='Мои слова'||!Array.isArray(g.ids)||g.ids.length>30237+MAX_PERSONAL||new Set(g.ids).size!==g.ids.length||g.ids.some(id=>!sourceId(id)))fail('Повреждена личная категория.');groupIds.add(g.id);groupNames.add(name);}if(!groupIds.has('mine'))fail('Отсутствует категория «Мои слова».');
  const draftIds=new Set();for(const d of s.drafts){if(!Object.hasOwn(d,'groups'))d.groups=[];exact(d,['id','editingId','input','groups']);list(d.groups,[...groupIds],100);if(!/^words-draft-[a-f0-9-]{16,64}$/.test(d.id)||draftIds.has(d.id)||d.editingId!==null&&!sourceId(d.editingId))fail('Повреждён черновик.');draftIds.add(d.id);cleanCard(d.input,{draft:true});}
  return s;
 }
 function rowFromCompact(a){
  const [id,text,type,categories,modes,secret,themes,language,source,comment,number,general,meta]=a;
  // All historical source records are immutable; the projection only describes their current playable permissions.
  return {id,origin:'builtin',revision:0,card:{text,type,categories:[...categories],themes:[...themes],modes:Object.fromEntries(MODES.map(m=>[m,modes[m]??null])),secret:METHODS.filter(m=>secret[m]),language:language||'',comment:comment||'',number:number?{answer:String(number.answer),unit:String(number.unit),source:String(number.source),checks:String(number.checks)}:null,general:!!general,meta:meta||null,source}};
 }
 function legacyRow(x){const id=x.type==='number'?'approx-'+x.id:x.id;return {id,origin:'legacy',revision:x.version,card:{text:x.text,type:x.type,categories:x.categories.slice(),themes:x.themes.slice(),modes:{...x.modes},secret:METHODS.filter(m=>x.modes[m]),language:x.language,comment:x.comment,number:x.number?{...x.number}:null,general:true,meta:{deviceCardId:x.id},source:'device-v1'}};}
 function baseCompatible(e,base){return !!base&&e.origin===base.origin&&D.canonical(e.base)===D.canonical(baseInfo(base));}
 function combined(base,legacy,s){
  const originals=new Map([...base,...legacy.cards.map(legacyRow)].map(r=>[r.id,r])),patches=new Map(s.patches.map(e=>[e.id,e])),rows=[];
  for(const r of originals.values()){const e=patches.get(r.id);if(e&&baseCompatible(e,r))rows.push({...e,original:r.card.text,changed:true});else if(e)rows.push({...e,original:r.card.text,changed:true,conflict:'Оригинал изменился. Сохраните изменения поверх текущего оригинала или верните оригинал.'});else rows.push({...r,changed:false});patches.delete(r.id);}
  for(const e of patches.values())rows.push({...e,original:e.base.text,changed:true,conflict:'Оригинал удалён из каталога. Изменения сохранены; можно создать отдельную личную карточку или вернуть оригинал.'});
  for(const e of s.personal)rows.push({...e,changed:false});const names=new Map();for(const r of rows){const k=normal(r.card.text);if(!names.has(k))names.set(k,[]);names.get(k).push(r.id);if(r.original&&normal(r.original)!==k){const n=normal(r.original);if(!names.has(n))names.set(n,[]);names.get(n).push(r.id);}}
  for(const r of rows)if(r.origin==='personal'&&names.get(normal(r.card.text)).some(id=>id!==r.id))r.conflict='Новое совпадение в каталоге. Переименуйте личную карточку; данные сохранены.';
  const byId=new Map(rows.map(x=>[x.id,x])),groups=(s.groups||fresh().groups).map(g=>({...g,members:new Set([...g.ids.filter(id=>byId.has(id)),...(g.id==='mine'?rows.filter(r=>r.origin!=='builtin').map(r=>r.id):[])])}));
  return {rows,byId,originals,names,groups,duplicate(text,self=null){const n=normal(text),own=byId.get(self);if(own&&n===normal(own.card.text)&&!own.conflict)return [];return [...new Set(names.get(n)||[])].filter(id=>id!==self).map(id=>byId.get(id));}};
 }
 function createStore(storage,{uuid=()=>globalThis.crypto.randomUUID(),lock=fn=>globalThis.navigator?.locks?.request?navigator.locks.request(LOCK,{mode:'exclusive'},fn):Promise.reject(Error('Слова: браузер не поддерживает безопасную синхронизацию вкладок. Запись отключена; просмотр и экспорт доступны.'))}={}){
  let cache=null;function read(){const raw=storage.getItem(KEY);if(cache?.raw===raw)return clone(cache.value);try{const value=raw===null?fresh():validate(JSON.parse(raw));cache={raw,value};return clone(value);}catch(e){fail('Хранилище повреждено. Исходные данные не изменены. '+e.message);}}
  function write(action){const old=storage.getItem(KEY),next=action(read());next.revision++;validate(next);const raw=JSON.stringify(next);if(storage.getItem(KEY)!==old)fail('Данные изменились в другой вкладке. Повторите действие.');try{storage.setItem(KEY,raw);if(storage.getItem(KEY)!==raw)throw Error('readback');}catch(e){if(storage.getItem(KEY)===raw)try{if(old===null)storage.removeItem(KEY);else storage.setItem(KEY,old);}catch{}fail('Не удалось сохранить. Освободите место, исходные данные защищены.');}cache=null;return read();}
  async function save(input,id,base,readLegacy,{expectedRevision=null,draftId=null,groups=null}={}){return lock(()=>{let saved;write(s=>{const legacy=readLegacy(),idx=combined(base,legacy,s),r=id?idx.byId.get(id):null;if(id&&!r)fail('Карточка удалена.');if(r&&expectedRevision!==null&&r.revision!==expectedRevision)fail('Карточка изменена в другой вкладке. Сохраните черновик и откройте заново.');
    const c=cleanCard(input,{historical:r?.origin==='builtin'&&D.canonical(r.card.number)===D.canonical(input.number)});const duplicates=idx.duplicate(c.text,id);if(duplicates.length)fail('«'+duplicates[0].card.text+'» уже есть в словаре. Откройте карточку.');
    // Recognisable traits and song examples belong to the unchanged semantic source;
    // a renamed concept or changed type must not inherit unrelated evidence.
    if(r&& (normal(c.text)!==normal(r.card.text)||c.type!==r.card.type))c.meta=null;
    if(!id){if(s.personal.length+legacy.cards.length>=MAX_PERSONAL)fail('Лимит личного словаря: 500 карточек.');saved={id:'local-word-'+uuid(),origin:'personal',revision:1,base:null,card:{...c,general:true,source:'local'}};s.personal.push(saved);}
    else if(r.origin==='personal'){saved={id,origin:'personal',revision:r.revision+1,base:null,card:{...c,general:true,source:'local'}};s.personal=s.personal.map(x=>x.id===id?saved:x);}
    else{const original=idx.originals.get(id);if(!original)fail('Оригинал исчез. Создайте личную карточку или снимите изменение.');const previous=s.patches.find(x=>x.id===id);saved={id,origin:original.origin,revision:(previous?.revision||0)+1,base:baseInfo(original),card:{...c,general:original.card.general,source:original.card.source}};s.patches=s.patches.filter(x=>x.id!==id).concat(saved);}
    if(groups!==null){list(groups,s.groups.map(g=>g.id),100);for(const g of s.groups){if(groups.includes(g.id)&&!g.ids.includes(saved.id)&&!(g.id==='mine'&&saved.origin!=='builtin'))g.ids.push(saved.id);else if(!groups.includes(g.id))g.ids=g.ids.filter(x=>x!==saved.id);}}
    if(draftId)s.drafts=s.drafts.filter(d=>d.id!==draftId);return s;});return clone(saved);});}
  function restore(id){return lock(()=>write(s=>{s.patches=s.patches.filter(e=>e.id!==id);return s;}));}
  function removePersonal(id){return lock(()=>write(s=>{s.personal=s.personal.filter(e=>e.id!==id);for(const g of s.groups)g.ids=g.ids.filter(x=>x!==id);return s;}));}
  function saveDraft(input,editingId,id=null,groups=[]){return lock(()=>{let draft;write(s=>{draft={id:id||'words-draft-'+uuid(),editingId,input:cleanCard(input,{draft:true}),groups:groups.filter(g=>s.groups.some(x=>x.id===g))};s.drafts=s.drafts.filter(d=>d.id!==draft.id).concat(draft);return s;});return draft;});}
  function createGroup(name){return lock(()=>{let g;write(s=>{name=str(name,60).trim().replace(/\s+/gu,' ');if(!normal(name)||s.groups.some(x=>normal(x.name)===normal(name)))fail('Категория с таким названием уже есть.');g={id:'words-group-'+uuid(),name,ids:[]};s.groups.push(g);return s;});return clone(g);});}
  function renameGroup(id,name){return lock(()=>write(s=>{const g=s.groups.find(x=>x.id===id);if(!g||id==='mine')fail('Нельзя изменить эту категорию.');name=str(name,60).trim().replace(/\s+/gu,' ');if(!normal(name)||s.groups.some(x=>x.id!==id&&normal(x.name)===normal(name)))fail('Категория с таким названием уже есть.');g.name=name;return s;}));}
  function removeGroup(id){return lock(()=>write(s=>{if(id==='mine')fail('Категорию «Мои слова» нельзя удалить.');s.groups=s.groups.filter(g=>g.id!==id);for(const d of s.drafts)d.groups=(d.groups||[]).filter(g=>g!==id);return s;}));}
  function setGroups(id,groups,base,readLegacy){return lock(()=>write(s=>{const r=combined(base,readLegacy(),s).byId.get(id);if(!r)fail('Карточка не найдена.');list(groups,s.groups.map(g=>g.id),100);for(const g of s.groups){if(groups.includes(g.id)&&!g.ids.includes(id)&&!(g.id==='mine'&&r.origin!=='builtin'))g.ids.push(id);else if(!groups.includes(g.id))g.ids=g.ids.filter(x=>x!==id);}return s;}));}
  function removeDraft(id){return lock(()=>write(s=>{s.drafts=s.drafts.filter(d=>d.id!==id);return s;}));}
  function pin(legacy){const s=read(),legacyMap=new Map(legacy.cards.map(c=>{const r=legacyRow(c);return[r.id,r];})),edits=s.patches.filter(e=>e.origin==='builtin'?e.base.edition===baseEdition.digest:legacy.enabled&&baseCompatible(e,legacyMap.get(e.id)));const own=legacy.enabled?s.personal:[];const entries=[...edits,...own];if(!entries.length)return null;const p={version:1,edition:baseEdition.digest,revision:s.revision,entries};if(bytes(p)>MAX_SNAPSHOT)fail('Слишком много локальных правок для безопасного снимка партии. Сократите личные карточки или верните часть оригиналов.');return {...p,digest:D.hash(p)};}
  return Object.freeze({read,write,save,restore,removePersonal,saveDraft,removeDraft,createGroup,renameGroup,removeGroup,setGroups,pin,original:()=>storage.getItem(KEY),lock});
 }
 const checked=new WeakSet();function validateSnapshot(s){
  if(checked.has(s))return s;plain(s);exact(s,['version','edition','revision','entries','digest']);if(s.version!==1||s.edition!==baseEdition.digest||!Number.isSafeInteger(s.revision)||s.revision<0||!Array.isArray(s.entries)||s.entries.length>MAX_EDITS+MAX_PERSONAL||bytes(s)>MAX_SNAPSHOT+100)fail('Неизвестный или слишком большой снимок партии.');const ids=new Set();for(const e of s.entries){checkEntry(e,e.origin==='personal');if(e.origin==='builtin'&&e.base.edition!==s.edition)fail('Правка относится к другой редакции.');if(ids.has(e.id))fail('Повтор ID в снимке.');ids.add(e.id);}const {digest,...payload}=s;if(D.hash(payload)!==digest)fail('Снимок локальных правок повреждён.');freezeEditorialData(s);checked.add(s);return s;
 }
 function runtimeRow(e){const c=e.card,difficulty=Object.values(c.modes).find(Boolean),meta={...(c.meta||{}),wordsOverlay:true,wordsThemes:c.themes.slice(),...(e.base?{wordsOriginal:e.base.text,wordsOriginalType:e.base.type}:{}),...(c.language?{language:c.language}:{})};const row={id:e.id,type:c.type,pack:'words-local',categories:c.categories.slice(),difficulty,meta};return freezeEditorialData(c.type==='number'?{...row,question:c.text,answer:c.number.answer,unit:c.number.unit,source:c.number.source,note:c.number.checks}:{...row,text:c.text});}
 function tuple(e){const c=e.card,mask=c.categories.reduce((v,k)=>v+2**QUIP_EDITORIAL_EDITION_V2.categories.indexOf(k),0);return [QuipEditorialSelection.FORMS.indexOf(c.type),mask,0,QuipEditorialSelection.STORED_MODES.map(m=>c.modes[m]?TIERS.indexOf(c.modes[m])+1:0).join(''),c.language];}
 return Object.freeze({KEY,LOCK,MAX_STORE,MAX_PERSONAL,MAX_SNAPSHOT,baseEdition,normal,allowed,cleanCard,rowFromCompact,legacyRow,combined,baseInfo,validate,fresh,createStore,validateSnapshot,runtimeRow,tuple});
})();
