'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),cp=require('node:child_process');
const {v5root}=require('./_contracts/quality01-historical.cjs');
const root=path.resolve(__dirname,'..'),{createSimulation:simulate,seededRandom}=require('../scripts/game-simulation.cjs'),get=(h,e)=>JSON.parse(h.eval('JSON.stringify('+e+')'));
const createSimulation=(seed,store,sourceRoot=v5root())=>simulate(seed,store,sourceRoot);
const read=f=>fs.readFileSync(path.join(root,f),'utf8'),sum=b=>crypto.createHash('sha256').update(b).digest('hex');
const setup="Object.assign(options,{modes:['yesno','secret'],difficulty:'medium',rounds:16,finishType:'rounds',awardTo:'guesser',dice:false,complications:true,modifierChance:40,riskRounds:false});";
function v4root(t){
 // Same immutable application chain up through edition 4, without either v5 script.
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'quip-before-persons-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const html=fs.readFileSync(path.join(v5root(),'index.html'),'utf8').replace(/^  <script src="\.\/(?:editorial-release-v5|catalog-persons-v5)\.js\?v=1" defer><\/script>\n/gm,'');
 assert(!html.includes('src="./editorial-release-v5'));fs.writeFileSync(path.join(dir,'index.html'),html);
 for(const [,name]of html.matchAll(/<script src="\.\/([^?"/]+\.js)(?:\?[^" ]*)?" defer><\/script>/g))fs.symlinkSync(path.join(v5root(),name),path.join(dir,name));
 return dir;
}
test('v5 compiles exactly 742 reviewed stable IDs, binds the v4 digest, and never rewrites historical people or game rules',()=>{
 cp.execFileSync(process.execPath,[path.join(root,'scripts/final-persons-build.cjs'),'--check']);
 const h=createSimulation(87),src=JSON.parse(read('content/ge01/core-person-reserve.json')),edits=JSON.parse(read('content/ge01/person-v5-decisions.json')),dec=new Map(edits.map(x=>[x.id,x]));
 const data=get(h,'QUIP_PERSONS_V5');assert.equal(data.rows.length,742);assert.equal(data.parent,h.eval('QUIP_CATALOG_DELTA_V4.digest'));
 assert.equal(data.digest,sum(JSON.stringify([data.parent,data.rows])));
 assert.deepEqual(data.rows,src.map(r=>{const e=dec.get(r.id)||{};const row=[r.id,e.text??r.text,e.category??r.category,'0000'+(e.tier??r.prospectiveYesnoTier)+'00'];if(e.equivalenceKey)row.push(e.equivalenceKey);return row;}));
 for(const [name,digest]of Object.entries({'catalog-delta-v4.js':'fd39133a1e200d0ef4a5a6a311dca9254cba5d4136d46a93c1a7d41e3fa9fb36','editorial-release-v4.js':'f13d0de8616b370bb5234882c8ff97ba1b6d4cd1373b40263b17fbf64f7d2ffa','curated-people.js':'434ce7b9c0a6eeb900d93e1c23e47469e851642c79c7cf0407dc517443f6313a','content/cards/legacy-person.json':'c4d1e6cb0d7432d406b00e20e2196dd17daf6fdaf1f039df5d6070072b5997b8'}))assert.equal(sum(read(name)),digest,name);
 const rule=get(h,"getModeConfig('yesno')");assert.equal(rule.kind,'people');assert.equal(rule.cardType,'people');assert.equal(rule.rule,'Загадывающий видит персонажа и отвечает на вопросы соперника только «да», «нет» или «не знаю». Отгадывающий должен назвать персонажа.');
});
test('all 742 are actually reachable in their tier and allowed themes in both direct and Secret Yes-No only; v4 ordering and history keys survive',()=>{
 const h=createSimulation(88);h.eval(setup+'newGame();');
 const r=get(h,`(()=>{const data=QUIP_PERSONS_V5,v4={...game.contentPack,edition:{id:'quip',version:4,digest:data.parent}},rows=new Map(data.rows.map(x=>[x[0],x])),seen=new Set();let checks=0;
 const policy={...game,taskDifficultyPolicy:QuipEditorialSelection.preferences({version:1,choices:Object.fromEntries(QuipEditorialSelection.MODES.map(m=>[m,m==='secret'?'method':'general']))}),songLanguagePolicyVersion:2,songLanguages:['ru','en']};
 for(const theme of ['general',...QUIP_EDITORIAL_EDITION_V2.themes])for(const tier of QuipEditorialSelection.TIERS){
  const pk={id:theme,version:QUIP_EDITORIAL_PACK_VERSIONS_V2[theme]},old={...v4,pack:pk},now={...game.contentPack,pack:pk};
  for(const [mode,method] of [...QuipEditorialSelection.STORED_MODES.map(m=>[m,null]),...QuipEditorialSelection.METHODS.map(m=>['secret',m])]){
   const actual=method||mode,rule=QUIP_EDITORIAL_EDITION_V2.catalogs[theme],allow=rule.allowedModes.includes(mode)&&rule.allowedModes.includes(actual);
   const previous=editorialPoolFor(old,policy,mode,tier,method),pool=editorialPoolFor(now,policy,mode,tier,method);
   if(previous.some((r,i)=>r!==pool[i]))throw Error('Historical prefix re-created or reordered: '+theme+'/'+mode+'/'+method+'/'+tier);
   const add=pool.slice(previous.length),want=actual!=='yesno'||!allow?[]:data.rows.filter(x=>(theme==='general'||x[2]===theme)&&+x[3][4]===QuipEditorialSelection.TIERS.indexOf(tier)+1);
   if(JSON.stringify(add.map(r=>r.id))!==JSON.stringify(want.map(x=>x[0])))throw Error('Wrong additions '+theme+'/'+mode+'/'+method+'/'+tier);
   for(const row of add){const a=rows.get(row.id);if(row.type!=='person'||row.text!==a[1]||editorialRecordForId({...policy,contentPack:now},row.id)[3]!==a[3]||editorialRecordForId({...policy,contentPack:old},row.id)!==undefined||!taskRecordKeys(row).includes('person:id:'+row.id))throw Error(row.id);seen.add(row.id);}
   checks++;
  }
 }
 for(const cat of Object.keys(data.categories))for(const tier of QuipEditorialSelection.TIERS)for(const mode of ['yesno','secret']){
  const pool=editorialPoolFor({...game.contentPack,excluded:[cat]},policy,mode,tier,mode==='secret'?'yesno':null);
  if(pool.some(r=>rows.get(r.id)?.[2]===cat))throw Error('Category leak '+cat);
 }
 return [seen.size,checks,editorialCategoryCounts(game.contentPack).total-editorialCategoryCounts(v4).total,game.contentPack.edition.version];})()`);
 assert.deepEqual(r,[742,144,742,5]);
 assert.equal(h.eval('contentPackCount(game.contentPack)'),h.eval('gameTypeCountSnapshot().general'));
 h.eval("writeGeneralCategoryPreferences(['cinema','science'])");assert.equal(h.eval('gameTypeCountSnapshot().general'),h.eval('editorialCategoryCounts(game.contentPack,readGeneralCategoryPreferences().policy).available'));
});
test('frozen v4 duel RAW remains byte-exact and seeded subsequent rolls match on the new reader; unknown v5 digest protects the original bytes',t=>{
 const old=createSimulation(191,new Map(),v4root(t));old.eval(setup+'newGame();roll();game.dice=true;persist()');assert.equal(old.eval('game.contentPack.edition.version'),4);
 const raw=old.storage.get('iskra-party:v1');
 // The exact v5 release still checks its original migration, and the live
 // candidate must also read that genuine v4 fixture without moving its edition.
 for(const sourceRoot of [v5root(),root]){
  const store=new Map(old.storage),before=createSimulation(191,new Map(old.storage),v4root(t)),now=createSimulation(51,store,sourceRoot);
  assert.equal(store.get('iskra-party:v1'),raw);assert.equal(before.eval('JSON.stringify(game)'),old.eval('JSON.stringify(game)'));assert.equal(now.eval('JSON.stringify(game)'),old.eval('JSON.stringify(game)'));
  // The menu is a preview of *new* parties; opening it must never move a saved party forward.
  assert.equal(now.eval('gameTypeCountSnapshot().general'),now.eval('editorialCategoryCounts(latestGeneralPackSelection()).total'));assert.equal(now.eval('game.contentPack.edition.version'),4);assert.equal(store.get('iskra-party:v1'),raw);
  const s=7771;for(const sim of [before,now]){sim.context.rng=seededRandom(s);sim.eval("var calls=0;Math.random=()=>{calls++;return rng()};");}
  for(let i=0;i<32;i++)assert.equal(before.eval('JSON.stringify([rollOutcome(),game.taskHistory,calls])'),now.eval('JSON.stringify([rollOutcome(),game.taskHistory,calls])'));
  const corrupted=JSON.parse(raw);corrupted.game.contentPack.edition={id:'quip',version:5,digest:'0'.repeat(64)};const invalid=' '+JSON.stringify(corrupted)+'\n';store.set('iskra-party:v1',invalid);
  const stop=createSimulation(9,store,sourceRoot);assert.equal(stop.eval('storageBlocked'),true);stop.eval('persist();newGame()');assert.equal(store.get('iskra-party:v1'),invalid);
 }
});
test('v4 team snapshots validate unchanged and new 1x1 / 2x2 rounds reach and remember new people in both game modes',t=>{
 const old=createSimulation(33,new Map(),v4root(t));old.eval(setup+`QuipTeamsEngine.install();var rec=QuipTeamsEngine.createRecord({...options,awardTo:'setter'},[['Ася','Лев'],['Валя','Юра']],{id:'person-release-four-team',random:Math.random});options=rec.options;game=rec.game;taskMemory=rec.taskMemory;game.current=rollOutcome();game.phase='task';`);
 const raw=' '+old.eval('JSON.stringify({...rec,game,taskMemory})')+'\n';for(const sourceRoot of [v5root(),root]){const now=createSimulation(13,undefined,sourceRoot);now.context.recordRaw=raw;now.eval('QuipTeamsEngine.install()');assert.equal(now.eval('QuipTeamsEngine.validateRecordJSON(recordRaw)'),true);assert.equal(now.context.recordRaw,raw);}
 for(const team of [false,true]){
  const h=createSimulation(711+Number(team));h.context.team=team;h.eval(setup+`if(team){QuipTeamsEngine.install();var rec=QuipTeamsEngine.createRecord({...options,awardTo:'setter'},[['Ася','Лев'],['Валя','Юра']],{id:'person-release-five-team',random:Math.random});options=rec.options;game=rec.game;taskMemory=rec.taskMemory;persist=()=>true;commitReviewState=(next,mem=taskMemory)=>{QuipTeamsEngine.validateRecord({...rec,game:next,taskMemory:mem});game=next;taskMemory=mem;return true;};}else newGame();game.dice=false;`);
  assert.equal(h.eval('game.contentPack.edition.version'),5);const modes=new Set(),ids=new Set();
  for(let turn=0;turn<16;turn++){
   h.eval("handleAction('roll')");const c=get(h,'game.current');assert.equal(c.methodId,'yesno');assert(!ids.has(c.cardId));ids.add(c.cardId);
   if(c.cardId.startsWith('person-93')){modes.add(c.modeId);assert(h.eval('game.taskHistory.seen.includes("person:id:"+game.current.cardId)'));}
   if(team)assert.equal(h.eval('QuipTeamsEngine.validateRecord({...rec,game,taskMemory})'),true);
   h.eval("handleAction('toggle-word');if(game.phase==='countdown')beginAutomaticRound();else handleAction('start-timer');handleAction('correct-now');");
   assert.equal(h.eval('game.roundIndex'),turn+1);
  }
  assert.deepEqual([...modes].sort(),['secret','yesno']);h.eval("handleAction('confirm-results')");assert.equal(h.eval('game.phase'),'results');assert(h.eval('taskMemory.seen.some(x=>x[0].startsWith("person:id:person-93"))'));
 }
});
test('pinned device people remain last, no live fallthrough and no duplicate if a v4 custom label becomes builtin in v5',()=>{
 const h=createSimulation(89);
 h.eval(`var person=QUIP_PERSONS_V5.rows[0],tier=QuipEditorialSelection.TIERS[+person[3][4]-1],up=text=>deviceDictionary().save({text,type:'person',categories:['everyday'],themes:[],modes:Object.fromEntries(QuipDeviceDictionary.MODES.map(m=>[m,m==='yesno'?tier:null])),comment:'',language:'',number:null});
 var first=up(person[1]),second=up('ПРОВЕРОЧНЫЙ СКАЗОЧНЫЙ АРХИВАРИУС');deviceDictionary().setEnabled(true);`+setup+`newGame();var pool=(s)=>editorialPoolFor(s,game,'yesno',tier);var old={...game.contentPack,edition:{id:'quip',version:4,digest:QUIP_PERSONS_V5.parent}};var none={...game.contentPack};delete none.deviceDictionary;`);
 assert.equal(h.eval("pool(old).find(r=>r.text===person[1]).id"),h.eval('first.id'));assert.equal(h.eval("pool(game.contentPack).filter(r=>r.text===person[1]).length"),1);assert.equal(h.eval("pool(game.contentPack).find(r=>r.text===person[1]).id"),h.eval('person[0]'));
 assert.equal(h.eval('pool(game.contentPack).at(-1).id'),h.eval('second.id'));assert(!h.eval('pool(none).some(r=>r.id===second.id)'));
 h.eval("var other=tier==='medium'?'easy':'medium',m=Object.fromEntries(QuipDeviceDictionary.MODES.map(m=>[m,m==='yesno'?other:null]));deviceDictionary().save({...first,modes:m},first.id);newGame()");
 assert.equal(h.eval("editorialPoolFor(game.contentPack,game,'yesno',other).some(r=>r.text===person[1])"),false,'A duplicate custom card cannot bypass the builtin person tier');
});
