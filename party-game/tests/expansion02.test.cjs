'use strict';
// Exercise the shipped HTML loaders, actual collection selectors and match paths.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const {v7root}=require('./_contracts/quality01-historical.cjs');
const {createSimulation:simulate}=require('../scripts/game-simulation.cjs');
const createSimulation=(seed,store,source=v7root())=>simulate(seed,store,source);
const {normalizeExpansion,hunks}=require('./_contracts/expansion02/shell.cjs'),{games}=require('../scripts/content-quality-balance.cjs');
const root=path.resolve(__dirname,'..'),base='7eb089f66ef2e234868d7bd0cd96fe7f89cfe868';
test('exact v125 shell deltas only; every extra byte stays visible to historic guards',()=>{
 for(const file of ['index.html','sw.js']){const now=require('./_contracts/expansion021/shell.cjs').undo(fs.readFileSync(path.join(root,file),'utf8')),was=cp.execFileSync('git',['show',base+':party-game/'+file],{cwd:root,encoding:'utf8'});assert.equal(normalizeExpansion(now),was,file);
 for(const h of hunks.filter(h=>h.file===file)){if(h.after.includes('#VERIFIED'))continue;assert(now.includes(h.after));assert.notEqual(normalizeExpansion(now.replace(h.after,()=>h.after+'/* unapproved */')),was);}}
});
test('every word-only pack reaches exactly its declared IDs, not even Secret/Blitz or exhausted pools import from outside',()=>{
 const h=createSimulation(38323);h.context.check=(condition,note)=>assert(condition,note);
 h.eval(`newGame();const data7=QUIP_EXPANSION_V7;const choices=Object.fromEntries(QuipEditorialSelection.MODES.map(m=>[m,m==='secret'?'method':'general']));
 const settings={...game,awardTo:'guesser',promptTypes:['word'],modes:['talk','mime','draw','blitz','secret'],taskDifficultyPolicy:QuipEditorialSelection.preferences({version:1,choices})};
 const own7=new Map(data7.rows.map(r=>[r[0],r]));
 for(const c of data7.collections){
  const selection=pinEditorialSelection({id:c.id,version:1}),members=new Set(c.ids),observed=new Set(),s={...settings,contentPack:selection};let smallest=null;
  check(contentPackCount(selection)===members.size,c.name+' count');check(selection.edition.version===7,c.id);
  for(const tier of ['easy','medium','hard'])for(const [mode,method] of [['talk',null],['mime',null],['draw',null],['blitz',null],['secret','draw'],['secret','talk'],['secret','mime'],['sing',null],['yesno',null],['approx',null],['secret','yesno'],['secret','sing']]){
   const rows=editorialPool(s,mode,tier,method),special=['sing','yesno','approx'].includes(method||mode);
   if(special){check(rows.length===0,c.name+' special '+(method||mode));continue;}
   const present=new Set();for(const r of rows){check(members.has(r.id),r.id+' outside '+c.id);check(!present.has(r.id),'duplicate '+r.id);present.add(r.id);observed.add(r.id);
    if(own7.has(r.id)){const row=own7.get(r.id);check(row[3][QuipEditorialSelection.STORED_MODES.indexOf(method||mode)]===String(1+QuipEditorialSelection.TIERS.indexOf(tier)),r.id+' wrong tier');if(mode==='secret')check(row[4]!==false,r.id+' no Secret approval');}}
   const viable=editorialAvailability(selection,s,mode,tier,method);check(viable.available===(rows.length>=(mode==='blitz'?3:1)),c.name+'/'+mode+'/'+tier);
   if(rows.length&&(!smallest||rows.length<smallest.length))smallest=rows;
  }
  for(const id of members)check(observed.has(id),c.id+' unreachable '+id);
  if(smallest){const used=new Set(),state=startTaskHistory(freshTaskMemory());for(let n=0;n<=smallest.length;n++){
   const sel=selectHistoryRecord(smallest,state.history,state.memory);state.history=sel.history;check(members.has(sel.record.id),c.id+' exhaustion contamination');
   if(n<smallest.length)check(!sel.exhausted&&!used.has(sel.record.id),c.id+' premature repetition');else check(sel.exhausted,c.id+' expected exhaustion');used.add(sel.record.id);}}
  const specials=['approx','sing','yesno'];for(const m of specials)check(!packModeAvailability(selection,s,m).available,c.id+' UI enabled '+m);
  const oldGame=game;game={...s,finishType:'score',scores:[10,10],roundIndex:8,targetScore:10};check(!nextTiebreakQuestion()&&!beginTiebreak(),c.id+' foreign tie question');game=oldGame;
 }`);
});
test('new edition rejects incorrect versions and nested selectors, historical snapshots survive unchanged',()=>{
 const h=createSimulation(6643);h.eval(`var sel7=pinEditorialSelection(latestGeneralPackSelection()),other7=pinEditorialSelection({id:'cx-new-year',version:1});`);
 for(const m of ['{...sel7,edition:{...sel7.edition,digest:"0".repeat(64)}}','{...sel7,pack:{...sel7.pack,extra:1}}','{...sel7,edition:{...sel7.edition,version:99}}','{...other7,deviceDictionary:{}}','{...other7,pack:{...other7.pack,version:2}}','{...other7,excluded:["science"]}','{...other7,edition:{id:"quip",version:6,digest:QUIP_QUALITY_V6.digest}}']){
  assert.throws(()=>h.eval('validateGeneralCategorySelection('+m+')'));
 }
 const {v6root}=require('./_contracts/quality01-historical.cjs'),store=new Map(),old=createSimulation(777,store,v6root());
 old.eval("options.dice=false;options.modes=['talk'];newGame();roll();game.dice=true;persist()");const prior=store.get('iskra-party:v1'),snap=old.eval('JSON.stringify(game)');
 const restored=createSimulation(778,store);assert.equal(restored.eval('JSON.stringify(game)'),snap);assert.equal(store.get('iskra-party:v1'),prior);
});
test('v7 standard: two full 100-turn matches, protected special modes and restoration in round 47',()=>{
 const out=games({sourceRoot:v7root()});for(const g of out){assert.equal(g.edition,7);assert.equal(g.turns,100);assert.equal(g.repeatTexts,0);assert.equal(g.uniqueIDs,g.draws);assert.equal(g.round47Restored,true);assert.equal(Object.keys(g.modes).length,8);}
});
test('New Year 2x2 and duel: 100 turns, all five modes, Blitz, task memory, risk and restore; no silent change of source',()=>{
 for(const team of [false,true]){
  const h=createSimulation(team?777:888);h.context.team=team;h.context.check=(a,msg)=>assert(a,msg);
  h.eval(`const packId='cx-new-year',cards=new Set(QUIP_EXPANSION_V7.collections.find(p=>p.id===packId).ids),accepted=(row)=>check(cards.has(row),String(row)+' not a member');
   const modes=['talk','mime','draw','blitz','secret'],policy={...options,contentPack:{id:packId,version:1},modes,promptTypes:['word'],awardTo:team?'setter':'guesser',rounds:100,finishType:'rounds',difficulty:'mixed',complications:true,modifierChance:40,riskRounds:true,dice:false};
   // Standard tier preferences may be changed by the owner; test this pack at
   // all tiers without requiring every subset to have three hard Blitz cards.
   const pref=QuipEditorialSelection.preferences();localStorage.setItem(QUIP_TASK_DIFFICULTY_KEY,JSON.stringify({version:1,choices:{...pref.choices,blitz:'all'}}));
   if(team){QuipTeamsEngine.install();var record7=QuipTeamsEngine.createRecord(policy,[['Ира','Лев'],['Лена','Юра']],{id:'holiday-expansion-game',random:Math.random});options=record7.options;game=record7.game;taskMemory=record7.taskMemory;persist=()=>true;
    commitReviewState=(next,mem=taskMemory)=>{QuipTeamsEngine.validateRecord({...record7,game:next,taskMemory:mem});game=next;taskMemory=mem;return true;};}else{options=policy;newGame();}
   const checkRound=()=>{check(game.contentPack.pack.id===packId,'save dropped pack');for(const id of game.current.blitzCardIds||[game.current.cardId])accepted(id);if(game.current.modeId==='blitz')check(new Set(game.current.blitzCardIds).size===3,'blitz repeat inside hand');};
   const seenModes=new Set(),ends=new Set(),draws=new Set();let repeats=0,verifiedExhaustions=0;game.dice=false;
   const actualRoll=selectHistoryRecord;
   selectHistoryRecord=function(pool,history,memory,opts={}){
    const was=new Set(history.seen),excluded=new Set(opts.excludedKeys||[]),out=actualRoll(pool,history,memory,opts),keys=opts.keysFor||selectionRecordKeys;
    if(out.record&&keys(out.record).some(k=>was.has(k))){check(out.exhausted,'unmarked repeated selection');check(!pool.some(r=>keys(r).every(k=>!excluded.has(k)&&!was.has(k))),'repeated while a distinct eligible row remained');verifiedExhaustions++;}
    return out;
   };`);
  for(let turn=0;turn<100;turn++){h.context.n=turn;h.eval(`handleAction('roll');checkRound();seenModes.add(game.current.modeId);if(game.current.methodId)ends.add(game.current.methodId);var rr=game.current;for(const id of rr.blitzCardIds||[rr.cardId]){if(draws.has(id))repeats++;draws.add(id);}
   
   handleAction('toggle-word');if(game.phase==='countdown')beginAutomaticRound();else handleAction('start-timer');
   if(rr.modeId==='blitz'){if(n%2===0){handleAction('blitz-skip');checkRound();}
    for(let i=0;i<3;i++)handleAction('blitz-correct');handleAction('yes');}else handleAction(n%5===0?'wrong-now':'correct-now');
   check(game.roundIndex===n+1,'round did not advance: '+n);
   if(n===46){const snap=JSON.stringify([game.matchId,game.scores,game.history,game.taskHistory,game.contentPack]);if(team){const copy=JSON.parse(JSON.stringify({...record7,game,taskMemory}));QuipTeamsEngine.validateRecord(copy);game=copy.game;taskMemory=copy.taskMemory;}else{restoreSession();game.dice=false;}check(JSON.stringify([game.matchId,game.scores,game.history,game.taskHistory,game.contentPack])===snap,'restore differs');}`);}
  const report=JSON.parse(h.eval(`handleAction('confirm-results');check(game.phase==='results','no final');JSON.stringify({format:team?'2x2':'1x1',turns:game.roundIndex,risk:game.history.filter(r=>r.risk).length,modes:[...seenModes],methods:[...ends],distinct:draws.size,repeats,verifiedExhaustions})`));assert.equal(report.modes.length,5);assert(report.risk>0);console.log('CX02 holiday soak',JSON.stringify(report));
 }
});
test('v7 base selectors are append-only for all 4 original catalogs; untouched pools keep object identity, order, and eligibility',()=>{
 const h=createSimulation(18);h.context.check=(a,s)=>assert(a,s);
 h.eval(`newGame();const d=QUIP_EXPANSION_V7,rowsById=new Map(d.rows.map(r=>[r[0],r])),pref=QuipEditorialSelection.preferences({version:1,choices:Object.fromEntries(QuipEditorialSelection.MODES.map(m=>[m,m==='secret'?'method':'general']))});const rules={...game,taskDifficultyPolicy:pref,promptTypes:['word','phrase','idiom']};
 for(const id of Object.keys(QUIP_EDITORIAL_PACK_VERSIONS_V2)){
  const s=pinEditorialSelection(latestContentPackSelection(id)),p={...s,edition:{id:'quip',version:6,digest:QUIP_QUALITY_V6.digest}};check(contentPackCount(s)===contentPackCount(p)+d.rows.filter(r=>id==='general'||r[2]===id).length,id+' counts');
  for(const tier of ['easy','medium','hard'])for(const [mode,method] of [['talk',null],['mime',null],['draw',null],['blitz',null],['secret','draw'],['secret','talk'],['secret','mime'],['sing',null],['yesno',null],['approx',null],['secret','yesno'],['secret','sing']]){
   const old=editorialPoolFor(p,rules,mode,tier,method),now=editorialPoolFor(s,rules,mode,tier,method),special=['sing','yesno','approx'].includes(method||mode);
   if(special)check(now===old,id+'/'+(method||mode)+' original special objects');else{check(now.length>=old.length,id+' shrinking pool');for(let i=0;i<old.length;i++)check(now[i]===old[i],id+' revised old row, '+i);
   for(const r of now.slice(old.length))check(rowsById.has(r.id)&&(id==='general'||rowsById.get(r.id)[2]===id),'unapproved entry '+r.id);}
  }
 }`);
});
test('every one of 31 nonempty mode combinations, every round tier, both score recipients and each custom theme',()=>{
 const h=createSimulation(38323);h.context.check=(a,s)=>assert(a,s);
 const runs=h.eval(`newGame();(()=>{let n=0;const mm=['talk','mime','draw','blitz','secret'],tiers=['easy','medium','hard'],pref=QuipEditorialSelection.preferences({version:1,choices:Object.fromEntries(QuipEditorialSelection.MODES.map(m=>[m,m==='secret'?'method':'general']))});
 for(const c of QUIP_EXPANSION_V7.collections){const pack=pinEditorialSelection({id:c.id,version:1});
  for(const tier of tiers){const common={...game,contentPack:pack,difficulty:tier,promptTypes:['word'],taskDifficultyPolicy:pref},avail=new Map();
   for(const m of mm.filter(m=>m!=='secret'))avail.set(m,editorialPoolFor(pack,common,m,tier).length>=(m==='blitz'?3:1));const secret=new Map();
   for(const method of ['talk','mime','draw']){const rows=editorialPoolFor(pack,common,'secret',tier,method);secret.set(method,!!rows.length&&(getV2ModifierPool(method,tier,common).length>0||rows.every(card=>getV2ModifierPool(method,tier,common,{card}).length>0)));}
   for(let mask=1;mask<32;mask++){const modes=mm.filter((m,i)=>mask&(1<<i)),explicit=modes.filter(m=>['talk','mime','draw'].includes(m)),methods=explicit.length?explicit:['talk','mime','draw'];
    const expected=modes.every(m=>m==='secret'?methods.some(k=>secret.get(k)):avail.get(m));
    for(const awardTo of ['setter','guesser']){const r=checkEditorialPack(pack,{...common,modes,awardTo});check(r.available===expected,c.id+' '+tier+' '+modes.join('/')+' '+awardTo+': '+r.problems);if(!expected)check(r.problems.length>0,'unavailable without message');n++;}
  }}
 }return n;})()`);console.log('CX02 explicit mode/tier/recipient matrix',runs);assert(runs>=186);
});
