'use strict';
// Isolated deterministic persistence test: real Chromium + IndexedDB + two
// tabs. Fixtures mock ONLY native match validation; actual games are covered
// by browser.cjs. No player's saved game is opened.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright-core');
const root=path.join(__dirname,'../../party-game');
const setup=()=>{
 const players=['Саша','Ирина','Вера','Лев'].map((name,i)=>({name,id:(i+1).toString().repeat(32),color:['blue','pink','green','coral'][i]}));
 const storeId='a'.repeat(32),options={finishType:'rounds',rounds:12},edition={contentPack:{id:'quip@9'},policy:{taskDifficultyPolicy:4}};
 const engine={validateRecord:r=>{if(r?.game?.tournamentFinishVersion!==1)throw Error('not a tournament match');},validateTransition:(a,b)=>a.game.matchId===b.game.matchId,tournamentResult:(r,matchIndex)=>({matchIndex,scores:[...r.game.scores],winnerSide:r.game.scores[0]>r.game.scores[1]?0:1})};
 const store=QuipTournamentStorage.create({engine,readProfiles:()=>({storeId,profiles:players}),archiveTaskHistory:(m,h)=>({...m,parties:[...m.parties,h.partyId],seen:[...m.seen,...h.seen.map(k=>[k,h.partyId])]})});
 const fresh=()=>({players,storeId,options,edition,plan:QuipTournamentMath.createPlan(players)});
 const match=t=>{const h=t.plan[t.matchIndex],teams=h.teams.map(pair=>pair.map(id=>players.find(p=>p.id===id))),taskMemory={...t.taskMemory,nextPartyId:t.taskMemory.nextPartyId+1};return {version:2,options:t.options,archives:[],profileResults:[],taskMemory,
  teamFormat:{id:h.matchId,opening:h.opening,profileBinding:{storeId,participants:teams}},game:{...t.edition.policy,tournamentFinishVersion:1,contentPack:t.edition.contentPack,phase:'ready',roundIndex:0,current:null,reviewConfirmed:false,matchId:h.matchId,scores:[0,0],taskHistory:{partyId:t.taskMemory.nextPartyId,seen:[]}}};};
 Object.assign(window,{store,fresh,match,storageOptions:{engine,readProfiles:()=>({storeId,profiles:players}),archiveTaskHistory:(m,h)=>({...m,parties:[...m.parties,h.partyId],seen:[...m.seen,...h.seen.map(k=>[k,h.partyId])]})},failcode:async fn=>{try{await fn();return 'accepted';}catch(e){return e.code||e.name;} }});
};
(async()=>{
 const server=http.createServer((q,s)=>{const u=(q.url||'/').slice(1);if(['tournament-math.js','tournament-storage.js'].includes(u)){s.setHeader('content-type','application/javascript');return s.end(fs.readFileSync(path.join(root,u)));}s.setHeader('content-type','text/html');s.end('<script src="/tournament-math.js"></script><script src="/tournament-storage.js"></script>');});
 await new Promise(res=>server.listen(0,'127.0.0.1',res));const url='http://127.0.0.1:'+server.address().port+'/';
 const exec=process.env.CHROME_BIN||undefined;let browser;try{browser=await chromium.launch({executablePath:exec,args:['--no-sandbox']});}catch(e){server.close();throw e;}
 try{
  const c=await browser.newContext(),a=await c.newPage(),b=await c.newPage();
  for(const p of [a,b]){await p.goto(url);await p.evaluate(setup);}
  await a.evaluate(()=>{localStorage.setItem('iskra-party:v1','duel sentinel');localStorage.setItem('kvip:teams-2x2:v1','teams sentinel');});
  const initial=await a.evaluate(async()=>{window.init=await store.createTournament(fresh());return init.tournament;});
  assert.equal(initial.phase,'draw');
  assert.equal(await b.evaluate(()=>failcode(()=>store.create(fresh()))),'ACTIVE');
  assert.equal(await b.evaluate(()=>failcode(()=>store.assertProfileReplacement({storeId:'b'.repeat(32),profiles:[]}))),'PROFILE_CONFLICT');
  assert.deepEqual((await b.evaluate(()=>store.load())).tournament,initial);
  await c.setOffline(true);
  for(let i=0;i<3;i++){
   const current=await a.evaluate(()=>store.load()),t=current.tournament;
   const args=await a.evaluate(t=>({tournamentId:t.id,expectedRevision:t.revision,matchIndex:t.matchIndex,match:match(t)}),t);
   const started=await a.evaluate(args=>store.startMatch(args),args);assert.equal(started.tournament.phase,'playing');
   const replay=await b.evaluate(args=>store.startMatch(args),args);assert.equal(replay.revision,started.revision);
   const update=tag=>({...args.match,game:{...args.match.game,phase:'review',roundIndex:12,tag}});
   const req=tag=>({tournamentId:t.id,expectedRevision:started.revision,expectedRaw:started.raw,match:update(tag)});
   const competed=await Promise.all([a,b].map((p,n)=>p.evaluate(request=>failcode(()=>store.commit(request)),req(n))));
   assert.deepEqual(competed.sort(),['CONFLICT','accepted']);
   const review=await a.evaluate(()=>store.load());assert.equal(review.tournament.phase,'review');assert.equal(review.tournament.results.length,i);
   const invalid={...review.match,game:{...review.match.game,phase:'results',reviewConfirmed:false}};
   assert.equal(await b.evaluate(args=>failcode(()=>store.commit(args)),{expectedRaw:review.raw,match:invalid}),'INVALID');
   // Simulate process/disk failure immediately after the event was queued but
   // before the aggregate/pointer can finish writing. All 3 stores roll back.
   await a.evaluate(()=>{window.realPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){if(this.name==='tournaments')throw new Error('injected quota failure');return realPut.apply(this,args);};});
   const scores=[[8,5],[7,6],[4,9]][i],done={...review.match,game:{...review.match.game,phase:'results',scores,reviewConfirmed:true,taskHistory:{...review.match.game.taskHistory,seen:['word-'+i]}}};
   const confirm={tournamentId:t.id,expectedRaw:review.raw,expectedRevision:review.revision,match:done};
   assert.equal(await a.evaluate(args=>failcode(()=>store.commit(args)),confirm),'Error');await a.evaluate(()=>IDBObjectStore.prototype.put=realPut);
   assert.deepEqual((await b.evaluate(()=>store.load())).tournament,review.tournament);
   // The compact achievement receipt is part of the very same transaction.
   assert.deepEqual(await a.evaluate(()=>store.completedHistory()),[]);
   const [r1,r2]=await Promise.all([a,b].map(p=>p.evaluate(args=>store.commit(args),confirm)));
   assert.equal(r1.revision,r2.revision);assert.equal(r1.tournament.results.length,i+1);assert.equal(r1.tournament.taskMemory.parties.length,i+1);
   const changed={...confirm,match:{...done,game:{...done.game,scores:[3,0]}}};
   assert.equal(await b.evaluate(args=>failcode(()=>store.commit(args)),changed),'CONFLICT');
   if(i<2){assert.equal(r1.tournament.phase,'between');assert.equal(r1.tournament.matchIndex,i+1);assert.deepEqual(await b.evaluate(()=>store.completedHistory()),[]);}
  }
  const last=await a.evaluate(()=>store.lastCompleted());assert.equal(last.phase,'completed');assert.equal(last.results.length,3);assert.ok(!(await a.evaluate(()=>store.load())).tournament);
  const history=await a.evaluate(()=>store.completedHistory());
  assert.deepEqual(history,[{id:last.id,storeId:last.storeId,players:last.players,plan:last.plan,results:last.results,completedAt:last.updatedAt,ordinal:1}]);
  assert.deepEqual(await b.evaluate(()=>store.completedHistory()),history);
  const reopened=await b.evaluate(async()=>await QuipTournamentStorage.create(storageOptions).lastCompleted());assert.deepEqual(reopened,last);
  // Cold reads must verify the record against the sealed schedule, not merely
  // trust a structurally valid team's payload under a different tournament.
  for(const field of ['role','score','rules']){
   await a.evaluate(async({last,field})=>{
    const db=await new Promise((ok,bad)=>{const r=indexedDB.open(QuipTournamentStorage.DB,QuipTournamentStorage.DB_VERSION);r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);});
    const altered=structuredClone(last);
    if(field==='role')altered.record.teamFormat.opening.teamIndex=1-altered.record.teamFormat.opening.teamIndex;
    if(field==='score')altered.record.game.scores[0]+=2;
    if(field==='rules')altered.options.rounds=20;
    const write=v=>new Promise((ok,bad)=>{const tx=db.transaction('tournaments','readwrite');tx.objectStore('tournaments').put(v);tx.oncomplete=ok;tx.onabort=()=>bad(tx.error);});
    await write(altered);
    try{if(await failcode(()=>QuipTournamentStorage.create(storageOptions).load())!=='INVALID')throw Error('cold load accepted corrupted '+field);}
    finally{await write(last);db.close();}
   },{last,field});
  }
  const newT=(await b.evaluate(()=>store.create(fresh()))).tournament;assert.notEqual(newT.id,last.id);
  assert.equal(await b.evaluate(a=>failcode(()=>store.abandon(a)),{tournamentId:last.id,expectedRevision:last.revision}),'CONFLICT');
  await b.evaluate(t=>store.abandon({tournamentId:t.id,expectedRevision:t.revision}),newT);assert.deepEqual(await a.evaluate(()=>store.lastCompleted()),last);
  assert.deepEqual(await a.evaluate(()=>[localStorage.length,localStorage.getItem('iskra-party:v1'),localStorage.getItem('kvip:teams-2x2:v1')]),[2,'duel sentinel','teams sentinel']);
  // The next confirmed tournament replaces the native last but preserves the
  // immutable compact receipt, even if the device clock moved backwards.
  await a.evaluate(()=>{window.store=QuipTournamentStorage.create({...storageOptions,clock:()=>1000});});
  const play=async(p)=>{
   let t=(await p.evaluate(()=>store.create(fresh()))).tournament;
   for(let i=0;i<3;i++){
    const args=await p.evaluate(t=>({tournamentId:t.id,expectedRevision:t.revision,matchIndex:t.matchIndex,match:match(t)}),t);
    const started=await p.evaluate(args=>store.startMatch(args),args);
    const review=await p.evaluate(started=>store.commit({tournamentId:started.tournament.id,expectedRaw:started.raw,expectedRevision:started.revision,match:{...started.match,game:{...started.match.game,phase:'review',roundIndex:12}}}),started);
    const confirm={tournamentId:t.id,expectedRaw:review.raw,expectedRevision:review.revision,match:{...review.match,game:{...review.match.game,phase:'results',reviewConfirmed:true,scores:[6,5]}}};
    if(i===2){
     const before=await p.evaluate(()=>store.completedHistory());
     // Abort after the new receipt was queued; prior last and journal survive.
     await p.evaluate(()=>{window.realPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){if(this.name==='tournaments')throw new Error('injected final failure');return realPut.apply(this,args);};});
     assert.equal(await p.evaluate(confirm=>failcode(()=>store.commit(confirm)),confirm),'Error');
     await p.evaluate(()=>IDBObjectStore.prototype.put=realPut);
     assert.deepEqual(await p.evaluate(()=>store.completedHistory()),before);assert.deepEqual((await p.evaluate(()=>store.load())).tournament,review.tournament);
    }
    t=(await p.evaluate(confirm=>store.commit(confirm),confirm)).tournament;
   }return t;
  };
  const second=await play(a),two=await a.evaluate(()=>store.completedHistory());
  assert.equal(second.phase,'completed');assert.equal(two.length,2);assert.deepEqual(two[0],history[0]);assert.equal(two[1].ordinal,2);assert.equal(two[1].id,second.id);assert.ok(two[1].completedAt<two[0].completedAt);
  assert.equal((await a.evaluate(()=>store.lastCompleted())).id,second.id);assert.deepEqual(await b.evaluate(()=>store.completedHistory()),two);
  // Even an older compact receipt whose score remains mathematically legal
  // is rejected if its immutable payload seal differs (or a row disappears).
  for(const kind of ['score','missing','seal']){
   await a.evaluate(async({row,kind})=>{
    const db=await new Promise((ok,bad)=>{const r=indexedDB.open(QuipTournamentStorage.DB,QuipTournamentStorage.DB_VERSION);r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);});
    const write=fn=>new Promise((ok,bad)=>{const tx=db.transaction(['completedTournaments','meta'],'readwrite');fn(tx);tx.oncomplete=ok;tx.onabort=()=>bad(tx.error);});
    const key=[row.storeId,row.id],sealKey=['achievement-history-v1',row.storeId,row.id];
    await write(tx=>{if(kind==='seal')tx.objectStore('meta').delete(sealKey);else if(kind==='missing')tx.objectStore('completedTournaments').delete(key);else{const changed=structuredClone(row);changed.results[0].scores[0]++;tx.objectStore('completedTournaments').put(changed);}});
    try{if(await failcode(()=>store.completedHistory())!=='INVALID')throw Error('damaged compact history was accepted '+kind);}
    finally{await write(tx=>{tx.objectStore('completedTournaments').put(row);tx.objectStore('meta').put(row,sealKey);});db.close();}
   },{row:two[0],kind});
  }
  assert.deepEqual(await b.evaluate(()=>store.completedHistory()),two);
  assert.equal(await a.evaluate(async(last)=>failcode(()=>store.createTournament({...fresh(),id:last.id})),last),'INVALID');
  // Build a real v1 database from a known validated final; upgrading does not
  // fabricate unavailable older tournaments or rewrite the v1 active/last slot.
  const legacyContext=await browser.newContext(),legacy=await legacyContext.newPage();await legacy.goto(url);await legacy.evaluate(setup);
  async function seedV1(page,record,corrupt=false,active=null){await page.evaluate(async({record,corrupt,active})=>{
   const db=await new Promise((ok,bad)=>{const r=indexedDB.open(QuipTournamentStorage.DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('meta');r.result.createObjectStore('tournaments',{keyPath:'id'});r.result.createObjectStore('results',{keyPath:['tournamentId','matchIndex']});};r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);});
   try{await new Promise((ok,bad)=>{const tx=db.transaction(['meta','tournaments','results'],'readwrite'),seal={id:record.id,createdAt:record.createdAt,storeId:record.storeId,players:record.players,plan:record.plan,options:record.options,edition:record.edition};
    const activeSeal=active?{id:active.id,createdAt:active.createdAt,storeId:active.storeId,players:active.players,plan:active.plan,options:active.options,edition:active.edition}:null;
    tx.objectStore('meta').put({version:1,activeId:active?.id||null,lastId:record.id,activeSeal,lastSeal:seal},'slots');
    if(active)tx.objectStore('tournaments').put(active);
    const saved=structuredClone(record);if(corrupt)saved.record.game.scores[0]+=1;tx.objectStore('tournaments').put(saved);
    record.results.forEach(r=>tx.objectStore('results').add({tournamentId:record.id,...r}));tx.oncomplete=ok;tx.onabort=()=>bad(tx.error);});
   }finally{db.close();}
  },{record,corrupt,active});}
  await seedV1(legacy,last,false,newT);
  assert.deepEqual(await legacy.evaluate(()=>store.lastCompleted()),last);
  const migrated=await legacy.evaluate(()=>store.completedHistory());assert.deepEqual(migrated,history);
  assert.deepEqual(await legacy.evaluate(()=>store.completedHistory()),history);assert.deepEqual(await legacy.evaluate(()=>store.lastCompleted()),last);
  assert.deepEqual((await legacy.evaluate(()=>store.load())).tournament,newT);await legacy.evaluate(t=>store.abandon({tournamentId:t.id,expectedRevision:t.revision}),newT);
  const newer=await play(legacy),migratedPlus=await legacy.evaluate(()=>store.completedHistory());assert.equal(migratedPlus.length,2);assert.deepEqual(migratedPlus[0],history[0]);assert.equal(migratedPlus[1].id,newer.id);
  // An imported exact copy is harmless; a conflicting immutable identity
  // must reject from the actual journal and leave it untouched.
  const imported=await legacy.evaluate(async rows=>{const base=storageOptions.readProfiles();const readProfiles=()=>({...base,achievements:{tournaments:rows}});return QuipTournamentStorage.create({...storageOptions,readProfiles}).completedHistory();},migratedPlus);assert.deepEqual(imported,migratedPlus);
  const conflictRows=structuredClone(migratedPlus);conflictRows[0].results[0].scores[0]++;
  assert.equal(await legacy.evaluate(rows=>{const base=storageOptions.readProfiles();const readProfiles=()=>({...base,achievements:{tournaments:rows}});return failcode(()=>QuipTournamentStorage.create({...storageOptions,readProfiles}).completedHistory());},conflictRows),'INVALID');
  assert.deepEqual(await legacy.evaluate(()=>store.completedHistory()),migratedPlus);await legacyContext.close();
  // A new installation that has only the profile backup carries chronology
  // forward without re-inserting imported rows into the native journal.
  const importContext=await browser.newContext(),importPage=await importContext.newPage();await importPage.goto(url);await importPage.evaluate(setup);
  await importPage.evaluate(rows=>{const base=storageOptions.readProfiles();window.store=QuipTournamentStorage.create({...storageOptions,readProfiles:()=>({...base,achievements:{tournaments:rows}})});},two);
  const importedFinal=await play(importPage),nativeOnly=await importPage.evaluate(()=>store.completedHistory());
  assert.equal(nativeOnly.length,1);assert.equal(nativeOnly[0].ordinal,3);assert.equal(nativeOnly[0].id,importedFinal.id);
  assert.equal(await importPage.evaluate(async rows=>QuipTournamentStorage.mergeCompletedHistory(rows,await store.completedHistory()).length,two),3);await importContext.close();
  // A legacy final with mismatched native result is not imported at all.
  const corruptContext=await browser.newContext(),corruptPage=await corruptContext.newPage();await corruptPage.goto(url);await corruptPage.evaluate(setup);await seedV1(corruptPage,last,true);
  assert.equal(await corruptPage.evaluate(()=>failcode(()=>store.completedHistory())),'INVALID');
  assert.deepEqual(await corruptPage.evaluate(async()=>{const db=await new Promise((ok,bad)=>{const r=indexedDB.open(QuipTournamentStorage.DB,QuipTournamentStorage.DB_VERSION);r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);});try{return await new Promise((ok,bad)=>{const tx=db.transaction('completedTournaments','readonly'),r=tx.objectStore('completedTournaments').getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);});}finally{db.close();}}),[]);await corruptContext.close();
  console.log(JSON.stringify({driver:'Chromium; actual IndexedDB; deterministic native-record fixtures',browser:browser.version(),tabs:2,confirmedLegs:3,raceLosingWritesRejected:3,forcedTransactionAbortsSurvived:3,simultaneousConfirmationsIdempotent:3,offline:true,oldSlotsByteIdentical:true,lastFinalSurvivesAbandon:true,corruptColdLoadsRejected:3,historyFinalExactlyOnce:true,historyAbortedFinalsSurvived:3,historyLastReplacementPreserved:true,legacyV1HistoryMigratedOnce:true,corruptLegacyHistoryRejected:true,importConflictRejected:true,clockRollbackOrderPreserved:true,legacyActiveByteIdentical:true,backupChronologyContinued:true,damagedCompactHistoryRejected:3}));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
