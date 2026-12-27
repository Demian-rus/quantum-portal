'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict'),test=require('node:test');
const words=require('../quality01-words.js'),{source,root}=require('../scripts/quality01-source.cjs'),{compile,output,loadInputs,validateText}=require('../scripts/quality01-build.cjs');
const {v5root,v6root}=require('./_contracts/quality01-historical.cjs'),{createSimulation,seededRandom}=require('../scripts/game-simulation.cjs');
const sim=(seed,store=new Map())=>createSimulation(seed,store,v6root()),read=(s,code)=>JSON.parse(s.eval('JSON.stringify('+code+')'));
test('one Unicode tokenizer: function words count; typographic hyphens, marks, punctuation, invisible and numeric boundaries',()=>{
 for(const [text,expected]of [
  ['Велосипед',1],['   «Морской   конёк»…',2],['диван-кровать',1],['человек‐паук',1],['северо‑запад',1],
  ['Хлеб — на столе',3],['дом-на-краю',1],['кто из них',3],['не то и не это',5],['всё, что есть',3],
  ['а\u200Bб/в',3],['е\u0308лка и лес',3],['чай\u00A0и\u202Fлёд',3],['Формула 1',2],['A&B_C',3],['123, 456',2],['‒«»!',0]
 ])assert.equal(words.count(text),expected,text);
 const approved=new Set(['северо-запад']);
 assert.deepEqual(validateText({id:'i',text:'СЕВЕРО‑ЗАПАД',type:'word'},approved),[]);
 assert.match(validateText({id:'i',text:'ДОМ-НА-КРАЮ',type:'word'},approved)[0].message,/unreviewed-compound/);
 assert(validateText({id:'i',text:'СВЕ\u200BТ',type:'word'},approved).some(x=>x.message==='invisible-control'));
 assert.match(validateText({id:'i',text:'ТРИ И БОЛЬШЕ',type:'pretend-special'},approved)[0].message,/unregistered-form/);
 for(const type of ['song','number','person'])assert.deepEqual(validateText({id:'i',text:'ПРИМЕР ПОЛНОГО ДЛИННОГО ИМЕНИ',type},approved),[]);
});
test('every previously shipped edition, frozen person/song/question metadata and source data still match their original published bytes',()=>{
 const {ref}=require('./_contracts/quality01-historical.cjs');
 const frozen=['cards.js','approx-questions.js','content-packs.js','catalog-delta.js','catalog-delta-v4.js','catalog-persons-v5.js','editorial-edition.js','editorial-edition-v2.js','editorial-release-v2.js','editorial-release-v4.js','editorial-release-v5.js','prompt-revisions.js','device-dictionary.js','content/manifest.json','content/baseline-lock.json','content/cards/','content/questions/','content/packs/','content/ge01/'];
 // New files may be added by later editions; compare every tracked v5 member.
 // Use Git's stored blob digest; UTF-8 input is not reserialized or normalized.
 const args=['ls-tree','-r','-z',ref,'--',...frozen],records=cp.execFileSync('git',args,{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
 assert(records.length>100);const hash=require('node:crypto').createHash;
 for(const entry of records){const [,blob,file]=/^100644 blob ([0-9a-f]{40})\t(.+)$/u.exec(entry);const b=fs.readFileSync(path.join(root,file));
  assert.equal(hash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),blob,file);}
});
test('source universe includes theme-only IDs, reviewed reclassifications and the shipped prompt revision; release archive is reversible',()=>{
 const s=source(),inputs=loadInputs(),{data,active,ledger,pending}=output(s,inputs);
 assert.equal(s.rows.length,20571);assert.equal(s.rows.filter(r=>r.catalogs.includes('general')).length,20334);
 assert(s.rows.some(r=>!r.catalogs.includes('general')));assert(s.rows.some(r=>r.catalogs.length!==r.declaredCatalogs.length));assert(s.rows.some(r=>r.type==='person'&&!r.id.startsWith('person-')));
 assert.equal(s.rows.find(r=>r.id==='idiom-000083').text,'НАШЛА КОСА НА КАМЕНЬ');
 const byId=new Map(s.rows.map(r=>[r.id,r])),old=new Set(data.excluded),all=new Set(active.map(a=>a.id));
 assert.equal(old.size,ledger.length);assert.equal(all.size,active.length);
 assert.equal(all.size+old.size,s.rows.length+inputs.replacements.length);
 for(const a of ledger){const r=byId.get(a.id);assert(!all.has(a.id));for(const key of Object.keys(r))assert.deepEqual(a[key],r[key],a.id+' '+key);assert(a.reason);assert.deepEqual(Object.keys(a.modeTiers).length,[...r.levels].filter(ch=>ch!=='0').length);}
 assert.deepEqual(ledger.filter(a=>a.decision==='pending-entity-review'),pending);assert(pending.length>0);
 const map=new Map(active.map(a=>[a.id,a]));for(const r of inputs.replacements){
  const n=map.get('cq01-'+r.id);assert.equal(n.replaces,r.id);assert.equal(n.text,r.after);assert(!all.has(r.id));
  assert.equal(ledger.find(i=>i.id===r.id).replacementId,n.id);
 }
 for(const r of s.rows)if(!words.ordinary(r.type))assert.deepEqual(map.get(r.id),r);
 assert.deepEqual(active.flatMap(r=>validateText(r,inputs.approved)),[]);
});
test('compiler refuses invented hyphen/spacing, duplicates across all types, rewrites to protected records and unknown source data',()=>{
 const row={id:'phrase-fixture',text:'ОТКРЫТЬ ШКАФ НОГОЙ',type:'phrase',categories:['general'],catalogs:['general'],declaredCatalogs:['general'],levels:'2220000',difficulty:'medium',source:'fixture'};
 const p={...row,type:'person',id:'protected',text:'КСЕНОФОНТ МЕДНЫЙ КОЛОКОЛЬЧИК',levels:'0000200'},s={parent:'0'.repeat(64),rows:[row,p],categories:['general'],catalogs:['general']},a=new Set();
 const rep={id:row.id,before:row.text,after:'ШАРНИРНЫЙ ЯЩИЧЕК',type:'phrase'};
 const got=compile(s,[],a,[rep]);assert.equal(got.ledger[0].replacementId,'cq01-phrase-fixture');assert.equal(got.active[0].id,'cq01-phrase-fixture');
 for(const after of ['ОТКРЫТЬШКАФНОГОЙ','ОТКРЫТЬ-ШКАФ-НОГОЙ','КСЕНОФОНТМЕДНЫЙ КОЛОКОЛЬЧИК','ЭТО ТРИ СЛОВА','']){
  assert.throws(()=>compile(s,[],a,[{...rep,after}]),undefined,after);
 }
 assert.throws(()=>compile(s,[],a,[rep,rep]));assert.throws(()=>compile(s,[],a,[{...rep,id:p.id,before:p.text}]));
 assert.throws(()=>compile(s,[{id:p.id,before:p.text,action:'exclude',reason:'invalid forced exception'}],a));
 assert.throws(()=>compile(s,[{id:row.id,before:'STALE',action:'exclude',reason:'stale source'}],a));
});
test('v6 filtering is opt-in: v5 saved duel restored byte-for-byte, seeded future rolls unchanged; invalid digest remains protected',()=>{
 const old=createSimulation(711,new Map(),v5root());
 old.eval("Object.assign(options,{modes:['talk'],promptTypes:['phrase','idiom'],dice:false});newGame();roll();game.dice=true;persist()");
 const raw=old.storage.get('iskra-party:v1');assert(raw);assert.equal(old.eval('game.contentPack.edition.version'),5);
 const store=new Map(old.storage),now=sim(29,store);assert.equal(store.get('iskra-party:v1'),raw);
 assert.equal(now.eval('JSON.stringify(game)'),old.eval('JSON.stringify(game)'));
 const seen=[];
 for(const a of [old,now]){a.context.rng=seededRandom(8671);a.eval('var cqCalls=0;Math.random=()=>{cqCalls++;return rng()};');}
 for(let i=0;i<32;i++){const code='JSON.stringify([rollOutcome(),game.taskHistory,cqCalls])',a=old.eval(code),b=now.eval(code);assert.equal(b,a);seen.push(JSON.parse(a)[0]);}
 assert(seen.some(c=>words.count(c.word)>2),'old v5 still deliberately draws its own archived long prompts');
 const bad=JSON.parse(raw);bad.game.contentPack.edition={id:'quip',version:6,digest:'0'.repeat(64)};
 const invalid=' '+JSON.stringify(bad)+'\n';store.set('iskra-party:v1',invalid);
 const blocked=sim(97,store);assert(blocked.eval('storageBlocked'));blocked.eval('newGame();persist()');assert.equal(store.get('iskra-party:v1'),invalid);
 const fresh=sim(87);fresh.eval("options.modes=['talk'];newGame();");assert.equal(fresh.eval('game.contentPack.edition.version'),6);
 assert.equal(fresh.eval('gameTypeCountSnapshot().general'),fresh.eval('editorialCategoryCounts(game.contentPack).total'));
});
test('v6 and v5 keep device storage and pinned snapshots intact; long personal ordinary prompts cannot reappear in v6',()=>{
 const s=sim(12);
 s.eval(`var cqCustom='ПОГЛАДИТЬ ПРИДУМАННОГО ЕНОТА';var cqCard=deviceDictionary().save({text:cqCustom,type:'phrase',categories:['everyday'],themes:[],modes:Object.fromEntries(QuipDeviceDictionary.MODES.map(m=>[m,m==='talk'?'easy':null])),comment:'',language:'',number:null});deviceDictionary().setEnabled(true);
 Object.assign(options,{modes:['talk'],difficulty:'easy',promptTypes:['phrase'],dice:false});newGame();var cqBefore=JSON.stringify(game.contentPack.deviceDictionary),cqOld={...game.contentPack,edition:{id:'quip',version:5,digest:QUIP_QUALITY_V6.parent}};`);
 assert.equal(s.eval("editorialPoolFor(cqOld,game,'talk','easy').some(r=>r.id===cqCard.id)"),true);
 assert.equal(s.eval("editorialPoolFor(game.contentPack,game,'talk','easy').some(r=>r.id===cqCard.id)"),false);
 assert.equal(s.eval("JSON.stringify(game.contentPack.deviceDictionary)===cqBefore&&deviceDictionary().read().cards.some(c=>c.id===cqCard.id)"),true);
});
test('all 144 live pools equal immutable v5 minus ledger plus exactly the reviewed rows of the matching form, theme, mode and tier',()=>{
 const s=sim(107),result=read(s,`(()=>{
 const latest=pinEditorialSelection(latestGeneralPackSelection()),opts={...options,taskDifficultyPolicy:QuipEditorialSelection.preferences({version:1,choices:Object.fromEntries(QuipEditorialSelection.MODES.map(m=>[m,m==='secret'?'method':'general']))}),
  promptTypes:['word','phrase','idiom'],songLanguagePolicyVersion:2,songLanguages:['ru','en']};
 const data=QUIP_QUALITY_V6,oldOrEdited=new Set([...data.excluded,...data.edits.map(x=>x.id)]),seen=new Set();let checks=0;
 for(const [theme,version]of Object.entries(QUIP_EDITORIAL_PACK_VERSIONS_V2)){
  const s={...latest,pack:{id:theme,version}},v5={...s,edition:{id:'quip',version:5,digest:data.parent}},allowed=QUIP_EDITORIAL_EDITION_V2.catalogs[theme].allowedModes;
  for(const [mode,method] of [...QuipEditorialSelection.STORED_MODES.map(m=>[m,null]),...QuipEditorialSelection.METHODS.map(m=>['secret',m])])for(const [i,tier] of QuipEditorialSelection.TIERS.entries()){
   const actual=method||mode,idx=QuipEditorialSelection.STORED_MODES.indexOf(actual),old=editorialPoolFor(v5,opts,mode,tier,method),current=editorialPoolFor(s,opts,mode,tier,method);
   const keep=old.filter(r=>!oldOrEdited.has(r.id));
   for(let j=0;j<keep.length;j++)if(keep[j]!==current[j])throw Error('Historical object/order drift '+theme+'/'+mode+'/'+tier+'/'+j);
   const add=allowed.includes(mode)&&allowed.includes(actual)?data.edits.filter(r=>r.catalogs.includes(theme)&&+r.levels[idx]===i+1):[];
   if(current.length!==keep.length+add.length)throw Error('Size mismatch '+theme+'/'+mode+'/'+tier+': '+current.length+'/'+(keep.length+add.length));
   for(let j=0;j<add.length;j++){
    const row=current[keep.length+j],entry=add[j],rec=editorialRecordForId({contentPack:s},row.id);
    if(row.id!==entry.id||row.text!==entry.text||rec[3]!==entry.levels||QuipEditorialSelection.FORMS[rec[0]]!==entry.type)throw Error('Mismatched reviewed row '+entry.id);
    seen.add(row.id);
   }
   checks++;
  }
 }
 return {checks,seen:seen.size,total:data.edits.length};
})()`);assert.equal(result.checks,144);assert(result.seen>0&&result.seen<=result.total);
});
test('v6 refuses compact-spacing duplicates without deleting either private authoring record or its historical snapshot',()=>{
 const s=sim(23);
 s.eval(`var cqEntry=QUIP_QUALITY_V6.edits.find(r=>r.id.startsWith('cq01-')&&r.catalogs.includes('general')&&r.levels[0]==='1'&&/^[А-ЯЁ]+ [А-ЯЁ]+$/.test(r.text));var cqCompact=cqEntry.text.replace(/ /g,'');
 var cqAdd=(text,type)=>deviceDictionary().save({text,type,categories:['everyday'],themes:[],modes:Object.fromEntries(QuipDeviceDictionary.MODES.map(m=>[m,m==='talk'?'easy':null])),comment:'',language:'',number:null});
 var cqMerged=cqAdd(cqCompact,'word'),cqLocalFirst=cqAdd('ЗОЛОТИСТАЯ СКАЗОЧКА','phrase'),cqLocalSecond=cqAdd('ЗОЛОТИСТАЯСКАЗОЧКА','word');deviceDictionary().setEnabled(true);
 Object.assign(options,{modes:['talk'],difficulty:'easy',promptTypes:['word','phrase','idiom'],dice:false});newGame();
 var cqV5={...game.contentPack,edition:{id:'quip',version:5,digest:QUIP_QUALITY_V6.parent}},cqSave=JSON.stringify(game.contentPack.deviceDictionary),cqDeviceBytes=localStorage.getItem('kvip:device-dictionary:v1'),cqPool=sel=>editorialPoolFor(sel,game,'talk','easy');`);
 assert(s.eval('cqPool(game.contentPack).some(r=>r.id===cqEntry.id)'));
 assert(!s.eval('cqPool(game.contentPack).some(r=>r.id===cqMerged.id)'));
 assert.equal(s.eval('cqPool(game.contentPack).filter(r=>[cqLocalFirst.id,cqLocalSecond.id].includes(r.id)).length'),1);
 assert(s.eval('cqPool(cqV5).some(r=>r.id===cqMerged.id)'));
 assert.equal(s.eval('cqPool(cqV5).filter(r=>[cqLocalFirst.id,cqLocalSecond.id].includes(r.id)).length'),2);
 assert(s.eval("JSON.stringify(game.contentPack.deviceDictionary)===cqSave&&localStorage.getItem('kvip:device-dictionary:v1')===cqDeviceBytes"));
});
