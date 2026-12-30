'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve(__dirname,'..'),d=require('../content/expansion04/reviewed-source.json'),p=require('../content/expansion03/reviewed-source.json');
const {compile}=require('../scripts/expansion04-build.cjs'),{createSimulation}=require('../scripts/game-simulation.cjs');
const fold=s=>(s||'').normalize('NFKC').replace(/[\u0300\u0301]/gu,'').toLowerCase().replace(/ё/gu,'е').replace(/[^\p{L}\p{N}]+/gu,'');
test('CE04 compiler rejects duplicate IDs, newly introduced non-Russian tracks and first releases outside 1995–2015',()=>{
 const result=compile(d,p);assert.equal(fs.readFileSync(path.join(dir,'catalog-expansion-v10.js'),'utf8'),result.file);
 assert.throws(()=>compile({...d,parent:'0'.repeat(64)},p));assert.throws(()=>compile({...d,rows:[...d.rows.slice(1),d.rows[1]]},p));
 const t=d.tracks[0];assert(t);for(const wrong of [{year:1994},{year:2016},{language:'en'}])assert.throws(()=>compile({...d,tracks:[{...t,...wrong},...d.tracks.slice(1)]},p));
});
test('CE04 actual general/38 collections, per-mode exact growth, strict historical edition, Russian/English/combined song filters',()=>{
 const sim=createSimulation(298);sim.context.source=d;const out=JSON.parse(sim.eval(`newGame();(()=>{
  const before={...game.contentPack,edition:{id:'quip',version:9,digest:QUIP_EXPANSION_V9.digest}},after=game.contentPack;
  const opts={...game,promptTypes:['word','phrase','idiom'],songLanguagePolicyVersion:2,songLanguages:['ru','en'],taskDifficultyPolicy:QuipEditorialSelection.preferences({version:1,choices:Object.fromEntries(QuipEditorialSelection.MODES.map(m=>[m,m==='secret'?'method':'general']))})},tiers=['easy','medium','hard'],modes=QuipEditorialSelection.STORED_MODES;
  const fresh=new Map(source.rows.map(r=>[r[0],r])),singers=new Map(source.sing.map(r=>[r[0],r])),prevIds=new Map(),nextIds=new Map(),single=new Set(),problems=[];
  const fail=(v)=>{if(problems.length<12)problems.push(v);};
  const pools=[...modes.map(m=>[m,null]),...['talk','mime','draw','sing','yesno'].map(m=>['secret',m])];
  for(const [m,md] of pools)for(const t of tiers){const act=md||m,ix=modes.indexOf(act),sing=act==='sing';
   for(const langs of sing?[['ru'],['en'],['ru','en']]:[['ru','en']]){const settings={...opts,songLanguages:langs},a=editorialPoolFor(before,settings,m,t,md),b=editorialPoolFor(after,settings,m,t,md);
    const ai=new Set(a.map(r=>r.id)),bi=new Set(b.map(r=>r.id)),intended=new Set();
    if(sing){if(langs.includes('ru'))for(const [id,,tier] of source.sing)if(tier===t)intended.add(id);}
    else if(['talk','mime','draw','blitz'].includes(act)){for(const [id,,,digits,secret] of source.rows)if((m!=='secret'||secret)&&digits[ix]===String(tiers.indexOf(t)+1))intended.add(id);}
    for(const id of intended)if(ai.has(id)||!bi.has(id))fail('not a new admission '+m+'/'+act+'/'+t+'/'+langs+' '+id);
    for(const id of ai)if(!bi.has(id))fail('lost older admission: '+id);
    if(JSON.stringify(a)!==JSON.stringify(b.filter(r=>ai.has(r.id))))fail('older pool changed or reordered: '+m+'/'+act+'/'+t+'/'+langs);
    if(sing){const av=editorialAvailability(after,settings,m,t,md);if(av.count!==bi.size||!av.available)fail('wrong availability '+m+'/'+act+'/'+langs);}
    for(const id of bi)if(!ai.has(id)&&!intended.has(id))fail('undeclared admission: '+id);if(b.length!==bi.size)fail('same ID twice within one pool: '+m+'/'+act+'/'+t);
    for(const r of a)prevIds.set(r.id,r);for(const r of b)nextIds.set(r.id,r);
   }
   for(const r of editorialPoolFor(after,{...opts,promptTypes:['word']},m,t,md))if(r.type==='word')single.add(r.id);
  }
  for(const [id,word] of fresh)if(nextIds.get(id)?.text!==word[1]||prevIds.has(id)||!single.has(id))fail('inactive/duplicate/wrong label '+id);
  for(const [id,text,tier] of source.sing){const r=nextIds.get(id),rec=editorialRecordForId(game,id);if(!r||r.text!==text||r.type!=='word'||rec?.[3][3]!==String(tiers.indexOf(tier)+1)||rec?.[4]!=='ru')fail('wrong label/language/tier for '+id);}
  const oldSongs=new Set();for(const t of tiers)for(const r of editorialPoolFor(before,opts,'sing',t))oldSongs.add(r.id);
  for(const {id} of source.tracks)if(!singers.has(id)&&!oldSongs.has(id))fail('track references a non-playable topic '+id);
  const links=[];for(const k of [...QuipExpansion10.legacy,...QuipExpansion10.packs.map(p=>p.id)]){
   const old=QuipExpansion09.size(k),next=QuipExpansion10.size(k),legacy=QuipExpansion10.legacy.includes(k),expected=legacy?source.rows.filter(r=>r[2]===k).length:(source.links[k]||[]).length;
   if(next-old!==expected)fail('wrong collection delta '+k);const target=QuipExpansion10.compose([k]),selection=legacy?{...after,pack:target}:pinEditorialSelection(target);
   const priorSelection=legacy?{...before,pack:QuipExpansion09.compose([k])}:pinEditorialSelection(QuipExpansion09.compose([k]));
   if(getContentPack(selection).id!==k||contentPackCount(selection)!==contentPackCount(priorSelection)+expected)fail('bad pack count/ref '+k);
   const ids=new Set(),direct=[...(source.links[k]||[]),...source.rows.filter(r=>r[2]===k).map(r=>r[0])];
   if(direct.length){for(const [m,md] of pools)for(const t of tiers)for(const r of editorialPoolFor(selection,opts,m,t,md))ids.add(r.id);for(const id of direct)if(!ids.has(id))fail('theme links not playable: '+k+'/'+id);}
   links.push([k,old,next]);
  }
  return JSON.stringify({problems,before:prevIds.size,after:nextIds.size,single:single.size,counters:[contentPackCount(before),contentPackCount(after)],versions:[before.edition.version,after.edition.version],links,oldText:[...prevIds.values()].map(r=>r.text||r.question)});
 })()`));
 assert.deepEqual(out.problems,[]);assert.deepEqual([out.before,out.after,out.single],[26270,30000,20079]);assert.deepEqual(out.counters,[26270,30000]);assert.deepEqual(out.versions,[9,10]);assert.equal(out.links.length,38);
 const previous=new Set(out.oldText.map(fold));for(const [,word] of d.rows)assert(!previous.has(fold(word)),'Existing playable label: '+word);
});
test('CE04 isolated RU-only «Напой» duel plays 100 unrepeated turns and presents per-method difficulty',()=>{
 const sim=createSimulation(301);sim.context.source=d;const out=JSON.parse(sim.eval(`(()=>{
  Object.assign(options,{modes:['sing'],modeSettings:{sing:{songLanguages:['ru']}},rounds:100,finishType:'rounds',difficulty:'mixed',complications:false,riskRounds:false,dice:false});
  newGame();if(!game||game.songLanguages.join()!=='ru'||game.contentPack.edition.version!==10)throw Error('New RU-only party failed');
  const ids=new Set(),words=new Set(),examples=[],newTopics=new Map(source.sing.map(r=>[r[0],r])),seenNew=[];for(let i=0;i<100;i++){
   handleAction('roll');const c=game.current,rec=editorialRecordForId(game,c.cardId),label=taskCardDifficulty(game,c),word=normalizeTaskText(c.word);
   if(c.modeId!=='sing'||rec?.[4]!=='ru'||!label||ids.has(c.cardId)||words.has(word))throw Error('Invalid/repeated singing task at '+i+': '+c.cardId);
   ids.add(c.cardId);words.add(word);if(newTopics.has(c.cardId)){const [,txt,tier]=newTopics.get(c.cardId);if(c.word!==txt||label!==tier)throw Error('Wrong actual card: '+c.cardId);seenNew.push([c.cardId,c.word,label]);}
   if(examples.length<5)examples.push([c.cardId,c.word,label]);handleAction('toggle-word');if(game.phase==='countdown')beginAutomaticRound();else handleAction('start-timer');handleAction(i%5===0?'wrong-now':'correct-now');
   if(game.roundIndex!==i+1)throw Error('Uncommitted turn: '+i);
  }return JSON.stringify({turns:game.roundIndex,unique:ids.size,phase:game.phase,examples,newCount:seenNew.length,examplesNew:seenNew.slice(0,8)});
 })()`));assert.deepEqual([out.turns,out.unique,out.phase],[100,100,'review']);if(d.sing.length>=25)assert(out.newCount>0);
 console.log('SING_100',JSON.stringify(out));
 const selection=JSON.parse(sim.eval(`(()=>{const rows=editorialPoolFor(game.contentPack,{...game,songLanguages:['ru']},'sing','easy').slice(0,7);if(rows.length!==7)throw Error('too few eligible songs');let hist={...game.taskHistory,seen:[]};const ids=[];for(let i=0;i<8;i++){const draw=QuipExpansion10.select(rows,game.contentPack,hist,{...taskMemory,parties:[],seen:[]},[],()=>0);if(draw.exhausted!==(i===7))throw Error('wrong exhaustion flag '+i);ids.push(draw.record.id);hist=draw.history;}return JSON.stringify(ids)})()`));assert.equal(new Set(selection.slice(0,7)).size,7);assert(selection.slice(0,7).includes(selection[7]));
});
test('CE04 device song snapshots keep unreserved labels in all six direct/Secret language routes',()=>{
 const sim=createSimulation(420);
 const ordinary=d.rows.find(r=>r[0]==='cx04-000044'),admission=d.sing.find(r=>r[0]==='cx04-000004');
 assert.equal(ordinary?.[1],'КОЛОТУШКА');assert(!d.sing.some(r=>r[0]===ordinary[0]));assert.deepEqual(admission,['cx04-000004','БРИЛЛИАНТ','medium']);
 sim.context.deviceEdge={ordinary:ordinary[1],admission:admission[1]};
 const result=JSON.parse(sim.eval(`(()=>{
  const modes=Object.fromEntries(QuipDeviceDictionary.MODES.map(m=>[m,m==='sing'?'medium':null]));
  const input={type:'song',categories:['everyday'],themes:[],modes,comment:'',number:null};
  const ru=deviceDictionary().save({...input,text:deviceEdge.ordinary,language:'ru'}),en=deviceDictionary().save({...input,text:deviceEdge.admission,language:'en'});
  const uniqueRu=deviceDictionary().save({...input,text:'СИГНАЛ КОСМИЧЕСКОЙ ОРАНЖЕРЕИ',language:'ru'}),uniqueEn=deviceDictionary().save({...input,text:'WINTER RADIO SIGNAL FOR TEST',language:'en'});
  deviceDictionary().setEnabled(true);options.modes=['sing'];options.difficulty='medium';writeTaskDifficultyPreference('sing','medium');newGame();
  const p10=game.contentPack,p9={...p10,edition:{id:'quip',version:9,digest:QUIP_EXPANSION_V9.digest}};if(p10.edition.version!==10)throw Error('wrong new edition');
  const receipts=[];
  for(const langs of [['ru'],['en'],['ru','en']])for(const method of [null,'sing']){
   const mode=method?'secret':'sing',settings={...game,songLanguagePolicyVersion:2,songLanguages:langs,taskDifficultyPolicy:QuipEditorialSelection.preferences({version:1,choices:Object.fromEntries(QuipEditorialSelection.MODES.map(m=>[m,m==='secret'?'method':'general']))})};
   const old=editorialPoolFor(p9,settings,mode,'medium',method),next=editorialPoolFor(p10,settings,mode,'medium',method),filtered=filterSongLanguagePool(next,{...settings,contentPack:p10},mode);
   const expectedOld=[...(langs.includes('ru')?[ru.id,uniqueRu.id]:[]),...(langs.includes('en')?[en.id,uniqueEn.id]:[])].sort();
   const expectedNew=expectedOld.filter(id=>!(langs.includes('ru')&&id===en.id));
   const ids=rows=>rows.filter(r=>r.meta?.deviceCardId).map(r=>r.id).sort(),byId=new Map(next.map(r=>[r.id,r]));
   const edgeRows=next.filter(r=>[deviceEdge.ordinary,deviceEdge.admission].includes(r.text));
   receipts.push({mode,langs,expectedOld,expectedNew,old:ids(old),next:ids(next),filtered:ids(filtered),sameBuiltins:old.filter(r=>!r.meta?.deviceCardId).every(r=>JSON.stringify(byId.get(r.id))===JSON.stringify(r)),edgeRows:edgeRows.map(r=>[r.text,r.id,r.type]),uniqueEdges:new Set(edgeRows.map(r=>r.text)).size===edgeRows.length,oldOrdinaryIdPresent:byId.has('cx04-000044'),correctPersonalRecords:next.filter(r=>r.meta?.deviceCardId).every(r=>{const record=editorialRecordForId({...settings,contentPack:p10},r.id);return record?.[3][3]==='2'&&langs.includes(record[4])&&record[4]===r.meta.language;})});
  }
  return JSON.stringify(receipts);
 })()`));
 assert.equal(result.length,6);
 for(const row of result){const ruAllowed=row.langs.includes('ru');assert.deepEqual(row.old,row.expectedOld);assert.deepEqual(row.next,row.expectedNew);assert.deepEqual(row.filtered,row.expectedNew);assert(row.sameBuiltins&&row.uniqueEdges&&row.correctPersonalRecords);assert(!row.oldOrdinaryIdPresent);assert.equal(row.edgeRows.some(r=>r[0]===ordinary[1]&&r[1].startsWith('user-')),ruAllowed);assert(row.edgeRows.some(r=>r[0]===admission[1]&&(ruAllowed?r[1]===admission[0]:r[1].startsWith('user-'))));}
});
