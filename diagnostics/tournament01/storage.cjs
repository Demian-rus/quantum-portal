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
   const [r1,r2]=await Promise.all([a,b].map(p=>p.evaluate(args=>store.commit(args),confirm)));
   assert.equal(r1.revision,r2.revision);assert.equal(r1.tournament.results.length,i+1);assert.equal(r1.tournament.taskMemory.parties.length,i+1);
   const changed={...confirm,match:{...done,game:{...done.game,scores:[3,0]}}};
   assert.equal(await b.evaluate(args=>failcode(()=>store.commit(args)),changed),'CONFLICT');
   if(i<2){assert.equal(r1.tournament.phase,'between');assert.equal(r1.tournament.matchIndex,i+1);}
  }
  const last=await a.evaluate(()=>store.lastCompleted());assert.equal(last.phase,'completed');assert.equal(last.results.length,3);assert.ok(!(await a.evaluate(()=>store.load())).tournament);
  const reopened=await b.evaluate(async()=>await QuipTournamentStorage.create(storageOptions).lastCompleted());assert.deepEqual(reopened,last);
  // Cold reads must verify the record against the sealed schedule, not merely
  // trust a structurally valid team's payload under a different tournament.
  for(const field of ['role','score','rules']){
   await a.evaluate(async({last,field})=>{
    const db=await new Promise((ok,bad)=>{const r=indexedDB.open(QuipTournamentStorage.DB,1);r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);});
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
  console.log(JSON.stringify({driver:'Chromium; actual IndexedDB; deterministic native-record fixtures',browser:browser.version(),tabs:2,confirmedLegs:3,raceLosingWritesRejected:3,forcedTransactionAbortsSurvived:3,simultaneousConfirmationsIdempotent:3,offline:true,oldSlotsByteIdentical:true,lastFinalSurvivesAbandon:true,corruptColdLoadsRejected:3}));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
