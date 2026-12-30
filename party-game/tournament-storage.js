'use strict';
// The tournament owns its database. It never writes to the duel, team, or
// profile ledgers. Every change, including the last result and home pointer,
// is one IDB transaction; the browser serializes simultaneous tabs.
(function expose(root,factory){
 const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.QuipTournamentStorage=api;
})(globalThis,function tournamentStorage(root){
 // Database schema advances independently of the still-v1 native slots.
 const DB='kvip-tournaments-v1',VERSION=1,DB_VERSION=2,PROFILE_LOCK='kvip:tournaments:profile-registry:v1';
 const HISTORY='completedTournaments',HISTORY_MARKER='achievement-history-v1';
 const STORES=['meta','tournaments','results',HISTORY];
 const emptyMeta=()=>({version:1,activeId:null,lastId:null,activeSeal:null,lastSeal:null});
 const seal=t=>({id:t.id,createdAt:t.createdAt,storeId:t.storeId,players:t.players,plan:t.plan,options:t.options,edition:t.edition});
 const fail=(code,message)=>{const e=new Error('Турнир: '+message);e.code=code;throw e;};
 const insist=(condition,msg)=>{if(!condition)fail('INVALID',msg||'данные не прошли проверку; исходное сохранение не изменено.');};
 const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const copy=x=>JSON.parse(JSON.stringify(x));
 const equal=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
 const ident=x=>typeof x==='string'&&/^[-a-zA-Z0-9_]{16,80}$/.test(x);
 const pid=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
 const count=x=>Number.isSafeInteger(x)&&x>=0;
 const colors=['coral','cyan','violet','green','yellow','pink','orange','blue'];
 const emptyMemory=()=>({version:1,nextPartyId:1,parties:[],seen:[]});
 const phaseFor=r=>r.game.phase==='review'?'review':r.game.phase==='tiebreak'?'tiebreak':'playing';
 const activePhase=p=>['draw','playing','tiebreak','review','between'].includes(p);
 function validatePlayers(players){
  insist(Array.isArray(players)&&players.length===4&&new Set(players.map(p=>p?.id)).size===4,'нужны четыре разных профиля.');
  for(const p of players)insist(plain(p)&&pid(p.id)&&typeof p.name==='string'&&p.name.length>0&&p.name===p.name.normalize('NFKC').replace(/\s+/gu,' ').trim()&&Array.from(p.name).length<=24&&colors.includes(p.color),'повреждён снимок участника.');
 }
 // Only validated final summaries enter the immutable awards journal. Store no
 // task text, mutable profile totals, native game snapshots or replay data here.
 const exact=(obj,keys)=>plain(obj)&&Object.keys(obj).sort().join('|')===keys.slice().sort().join('|');
 const array=(x,n)=>Array.isArray(x)&&x.length===n&&Array.from({length:n},(_,i)=>Object.hasOwn(x,i)).every(Boolean);
 const defaultMath=()=>typeof module==='object'&&module.exports?require('./tournament-math.js'):root.QuipTournamentMath;
 const historyKey=r=>r.storeId+'|'+r.id;
 const historySealKey=r=>[HISTORY_MARKER,r.storeId,r.id];
 function validateHistorySeals(history,keys,values){
  insist(Array.isArray(keys)&&Array.isArray(values)&&keys.length===values.length,'повреждены печати истории турниров.');
  let marker;const seals=new Map();
  keys.forEach((key,i)=>{
   if(key===HISTORY_MARKER)marker=values[i];
   if(Array.isArray(key)&&key[0]===HISTORY_MARKER){
    insist(array(key,3)&&pid(key[1])&&ident(key[2]),'повреждена печать истории турнира.');
    seals.set(key[1]+'|'+key[2],values[i]);
   }
  });
  if(marker===undefined)insist(history.length===0&&seals.size===0,'повреждён маркер истории завершённых турниров.');
  else insist(exact(marker,['version','count'])&&marker.version===1&&count(marker.count)&&marker.count===history.length&&seals.size===history.length,'повреждён маркер истории завершённых турниров.');
  for(const row of history)insist(seals.has(historyKey(row))&&equal(seals.get(historyKey(row)),row),'печать истории завершённого турнира не совпадает с сохранённым итогом.');
  return marker;
 }
 // Completion ordinal comes from the same transactional history, not wall-clock
 // order (the clock may move backwards). Imported branches with equal ordinals
 // use the actual completion timestamp and ASCII identity as stable tie breaks.
 const historyOrder=(a,b)=>a.ordinal-b.ordinal||a.completedAt-b.completedAt||(a.storeId<b.storeId?-1:a.storeId>b.storeId?1:a.id<b.id?-1:a.id>b.id?1:0);
 function validateCompletedRow(row,math=defaultMath()){
  insist(exact(row,['id','storeId','players','plan','results','completedAt','ordinal'])&&ident(row.id)&&pid(row.storeId)&&count(row.completedAt)&&count(row.ordinal)&&row.ordinal>0,'повреждена запись истории завершённых турниров.');
  insist(array(row.players,4)&&row.players.every(p=>exact(p,['id','name','color'])),'повреждены участники в истории турниров.');
  validatePlayers(row.players);
  insist(array(row.plan,3)&&row.plan.every(leg=>exact(leg,['matchId','teams','opening'])&&exact(leg.opening,['teamIndex','setterPlayerIndices'])),'повреждён план в истории турниров.');
  math.validatePlan(row.players,row.plan);
  insist(array(row.results,3)&&row.results.every((r,i)=>exact(r,['matchIndex','scores','winnerSide'])&&r.matchIndex===i&&array(r.scores,2)&&r.scores.every(count)&&[0,1].includes(r.winnerSide)&&r.scores[r.winnerSide]>=r.scores[1-r.winnerSide]),'повреждены подтверждённые результаты в истории турниров.');
  // Also reject scores whose sum over three rounds exceeds safe integers.
  math.standings(row.players,row.plan,row.results);
  return copy(row);
 }
 function validateCompletedHistory(rows,math=defaultMath()){
  insist(Array.isArray(rows)&&array(rows,rows.length),'неверная история завершённых турниров.');
  const ids=new Set(),matches=new Set();
  return rows.map(row=>{
   const r=validateCompletedRow(row,math),key=historyKey(r);
   insist(!ids.has(key),'повторный ID завершённого турнира в истории.');ids.add(key);
   for(const leg of r.plan){const k=r.storeId+'|'+leg.matchId;insist(!matches.has(k),'повторный ID встречи в истории завершённых турниров.');matches.add(k);}
   return r;
  }).sort(historyOrder);
 }
 function mergeCompletedHistory(...sources){
  const out=[],seen=new Map();
  for(const rows of sources)for(const r of validateCompletedHistory(rows)){
   const key=historyKey(r),old=seen.get(key);
   if(old){insist(equal(old,r),'одинаковый ID турнира содержит разные результаты истории.');continue;}
   seen.set(key,r);out.push(r);
  }
  return validateCompletedHistory(out);
 }
 function compactFinal(t,ordinal,math){
  insist(t?.phase==='completed'&&t.results.length===3&&t.record?.game?.reviewConfirmed===true,'результат турнира ещё не подтверждён.');
  return validateCompletedRow({id:t.id,storeId:t.storeId,players:t.players.map(p=>({id:p.id,name:p.name,color:p.color})),
   plan:t.plan.map(leg=>({matchId:leg.matchId,teams:copy(leg.teams),opening:{teamIndex:leg.opening.teamIndex,setterPlayerIndices:leg.opening.setterPlayerIndices.slice()}})),
   results:t.results.map(r=>({matchIndex:r.matchIndex,scores:r.scores.slice(),winnerSide:r.winnerSide})),completedAt:t.updatedAt,ordinal},math);
 }
 function assertProfiles(t,registry){
  if(t&&(!registry||registry.storeId!==t.storeId||t.players.some(p=>!registry.profiles?.some(q=>q.id===p.id))))
   fail('PROFILE_CONFLICT','эта операция удаляет или подменяет участника незавершённого турнира. Сначала завершите турнир или явно прекратите его в меню.');
 }
 function validateMeta(m){
  insist(plain(m)&&m.version===VERSION&&[m.activeId,m.lastId].every(v=>v===null||ident(v))&&(!m.activeId||m.activeId!==m.lastId)&&[ ['activeId','activeSeal'],['lastId','lastSeal'] ].every(([id,key])=>m[id]?plain(m[key])&&m[key].id===m[id]:m[key]===null));return m;
 }
 function validateHeader(t,math){
  insist(plain(t)&&t.version===VERSION&&ident(t.id)&&pid(t.storeId)&&count(t.revision)&&t.revision>=1&&count(t.createdAt)&&count(t.updatedAt)&&t.updatedAt>=t.createdAt&&plain(t.options)&&plain(t.edition)&&count(t.matchIndex)&&t.matchIndex<3);
  validatePlayers(t.players);math.validatePlan(t.players,t.plan);
  insist(Array.isArray(t.results)&&t.results.length<=3&&t.results.every((r,i)=>r.matchIndex===i&&Array.isArray(r.scores)&&r.scores.length===2&&r.scores.every(count)&&[0,1].includes(r.winnerSide)&&(r.scores[0]===r.scores[1]||r.winnerSide===(r.scores[0]>r.scores[1]?0:1))));
  insist(activePhase(t.phase)||t.phase==='completed');insist(t.phase==='completed'?t.results.length===3&&t.matchIndex===2:t.results.length===t.matchIndex);
  insist(t.phase==='draw'?t.matchIndex===0&&t.record===null:
    t.record&&t.record.game&&t.record.game.matchId===t.plan[t.phase==='between'?t.matchIndex-1:t.matchIndex]?.matchId);
  if(t.phase==='between'||t.phase==='completed')insist(t.record.game.phase==='results'&&t.record.game.reviewConfirmed===true);
  else if(t.phase!=='draw')insist(t.record.game.phase!=='results'&&t.phase===phaseFor(t.record));
  return t;
 }
 function makeDraft(input,now,newId,math){
  const players=input.players.map(p=>({id:p.id,name:p.name,color:p.color}));
  return validateHeader({version:VERSION,id:input.id??newId(),storeId:input.storeId,revision:1,createdAt:now,updatedAt:now,
   phase:'draw',players,options:copy(input.options),edition:copy(input.edition),plan:copy(input.plan),matchIndex:0,record:null,taskMemory:emptyMemory(),results:[]},math);
 }
 function validateNative(record,t,i,engine){
  engine.validateRecord(record);
  const leg=t.plan[i],g=record.game,header=record.teamFormat,b=header?.profileBinding;
  insist(g?.tournamentFinishVersion===1&&g.matchId===leg.matchId&&header.id===leg.matchId&&equal(header.opening,leg.opening)&&b?.storeId===t.storeId&&
   equal(leg.teams,b.participants.map(pair=>pair.map(p=>p.id)))&&b.participants.flat().every(p=>t.players.some(q=>equal(q,p))),'пара или её стартовые роли не совпадают с жеребьёвкой.');
  insist(equal(record.options,t.options)&&equal(g.contentPack,t.edition.contentPack)&&Object.entries(t.edition.policy).every(([key,v])=>equal(g[key],v)),'правила или редакция словаря отличаются от правил турнира.');
  insist(Array.isArray(record.archives)&&record.archives.length===0&&(!record.profileResults||record.profileResults.every(r=>r.id===leg.matchId)),'обнаружен посторонний матч в турнирном слоте.');
 }
 function resultOf(record,i,engine){
  insist(record?.game?.phase==='results'&&record.game.reviewConfirmed===true,'результат ещё не подтверждён.');
  const result=engine.tournamentResult(record,i);
  insist(result.matchIndex===i&&equal(result.scores,record.game.scores)&&[0,1].includes(result.winnerSide));return {matchIndex:i,scores:result.scores.slice(),winnerSide:result.winnerSide};
 }
 const conflict=()=>fail('CONFLICT','состояние уже изменилось. Откройте сохранённый турнир заново.');
 function requireRevision(t,id,revision){if(!t||t.id!==id||t.revision!==revision)conflict();}
 function requireMatchStart(t,a,engine){
  requireRevision(t,a.tournamentId,a.expectedRevision);
  if(!['draw','between'].includes(t.phase)||t.matchIndex!==a.matchIndex)conflict();
  validateNative(a.match,t,t.matchIndex,engine);
  const g=a.match.game,m=t.taskMemory;
  insist(g.phase==='ready'&&g.roundIndex===0&&!g.current&&equal(g.scores,[0,0])&&g.taskHistory?.partyId===m.nextPartyId&&equal(g.taskHistory.seen,[])&&
   equal(a.match.taskMemory,{...m,nextPartyId:m.nextPartyId+1}),'новая партия должна продолжать историю турнира с нулевого счёта.');
 }
 function updateMatch(t,a,engine,archive){
  if(!t||!['playing','review','tiebreak'].includes(t.phase)||t.record.game.matchId!==a.match.game.matchId||JSON.stringify(t.record)!==a.expectedRaw||
    (a.expectedRevision!==undefined&&t.revision!==a.expectedRevision)||(a.tournamentId!==undefined&&t.id!==a.tournamentId))conflict();
  validateNative(a.match,t,t.matchIndex,engine);insist(engine.validateTransition(t.record,a.match),'недопустимый переход игровой партии.');
  const next={...t,record:a.match,phase:phaseFor(a.match),taskMemory:a.match.taskMemory};
  if(a.match.game.phase==='results'){
   const r=resultOf(a.match,t.matchIndex,engine);next.results=[...t.results,r];next.taskMemory=archive(a.match.taskMemory,a.match.game.taskHistory);
   if(next.results.length===3)next.phase='completed';else{next.phase='between';next.matchIndex++;}
  }
  return next;
 }
 function wire(t,last){
  const match=t?.record||null;
  return {status:t?'ok':'empty',raw:match?JSON.stringify(match):null,match,tournament:t||null,lastCompleted:last||null,revision:t?.revision||0};
 }
 let sharedOpen=null;
 function openDB(indexedDB,share){
  if(!indexedDB) return Promise.reject(Error('Турнир: хранилище IndexedDB недоступно.'));
  if(share&&sharedOpen)return sharedOpen;
  const p=new Promise((resolve,reject)=>{
   let request;try{request=indexedDB.open(DB,DB_VERSION);}catch(e){reject(e);return;}
   request.onupgradeneeded=event=>{
    const db=request.result;
    if(event.oldVersion===0){db.createObjectStore('meta');db.createObjectStore('tournaments',{keyPath:'id'});db.createObjectStore('results',{keyPath:['tournamentId','matchIndex']});}
    if(event.oldVersion<2)db.createObjectStore(HISTORY,{keyPath:['storeId','id']});
   };
   request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();if(share)sharedOpen=null;};resolve(db);};
   request.onerror=()=>reject(request.error||Error('Не удалось открыть хранилище турниров.'));
   request.onblocked=()=>reject(Error('Турнир: хранилище открыто в другой версии. Закройте её и повторите.'));
  });
  if(share){sharedOpen=p;p.catch(()=>{if(sharedOpen===p)sharedOpen=null;});}return p;
 }
 // A load reads the pointer, headers and sealed results from the SAME snapshot.
 // The change callback runs synchronously inside an IDB request, never after
 // an await, so the transaction cannot become inactive between CAS and writes.
 async function transact(open,mode,fn,math,verify,withHistory=false){
  const db=await open();return new Promise((resolve,reject)=>{
   let tx;try{tx=db.transaction(STORES,mode,mode==='readwrite'?{durability:'strict'}:undefined);}catch(e){reject(e);return;}
   const metaStore=tx.objectStore('meta'),rows=tx.objectStore('tournaments'),results=tx.objectStore('results'),historyStore=tx.objectStore(HISTORY);
   let output,cause;
   function abort(e){cause=e;try{tx.abort();}catch{}}
   function guard(fn){return ()=>{try{fn();}catch(e){abort(e);}};}
   const get=metaStore.get('slots');
   get.onsuccess=guard(()=>{
    const m=validateMeta(get.result===undefined?emptyMeta():get.result);
    let waiting=0,active=null,last=null,history=null,historyMarker,metaKeys,metaValues;
    function consume(){if(!waiting){if(withHistory)historyMarker=validateHistorySeals(history,metaKeys,metaValues);output=fn({m,active,last,metaStore,rows,results,historyStore,history,historyMarker});}}
    // Avoid reading all lifetime history on a timer tick or during a live turn.
    // Final confirmations and explicit profile/history reads load one snapshot.
    if(withHistory){
     ++waiting;const h=historyStore.getAll();
     h.onsuccess=guard(()=>{history=validateCompletedHistory(h.result,math);--waiting;consume();});
     // Each compact row has its own exact payload seal in the same transaction.
     // Reading both key/value arrays at once avoids one IDB round trip per row.
     ++waiting;const keys=metaStore.getAllKeys();
     keys.onsuccess=guard(()=>{metaKeys=keys.result;--waiting;consume();});
     ++waiting;const values=metaStore.getAll();
     values.onsuccess=guard(()=>{metaValues=values.result;--waiting;consume();});
    }
    for(const [which,id] of [['active',m.activeId],['last',m.lastId]])if(id){
     ++waiting;const row=rows.get(id);
     row.onsuccess=guard(()=>{
      const val=validateHeader(row.result,math);insist(which==='active'?activePhase(val.phase):val.phase==='completed');
      insist(equal(seal(val),which==='active'?m.activeSeal:m.lastSeal),'закреплённый план или правила изменились.');verify(val);
      if(which==='active')active=val;else last=val;
      val.results.forEach((v,i)=>{++waiting;const event=results.get([id,i]);event.onsuccess=guard(()=>{insist(equal(event.result,{tournamentId:id,...v}),'журнал итогов не совпадает с таблицей.');--waiting;consume();});});
      --waiting;consume();
     });
    }
    consume();
   });
   tx.oncomplete=()=>resolve(output);
   tx.onabort=()=>reject(cause||tx.error||Error('Турнир: запись не завершена. Повторите после проверки памяти.'));
   tx.onerror=()=>{}; // abort is the single error path; no partial acknowledgements
  });
 }
 function withProfileLock(fn,locks=root.navigator?.locks){
  return locks?.request?locks.request(PROFILE_LOCK,{mode:'exclusive'},fn):fn();
 }
 function removeGames(t,ctx){if(!t)return;ctx.rows.delete(t.id);for(const r of t.results)ctx.results.delete([t.id,r.matchIndex]);}
 function create(config={}){
  const engine=()=>config.engine||((typeof QuipTeamsEngine!=='undefined')?QuipTeamsEngine:null);
  const math=()=>config.math||root.QuipTournamentMath;
  const clock=config.clock||Date.now;
  const registry=config.readProfiles||(()=>typeof readProfileStore==='function'?readProfileStore():null);
  const archive=config.archiveTaskHistory||((m,h)=>archiveTaskHistory(m,h));
  const open=()=>openDB(config.indexedDB||root.indexedDB,!config.indexedDB);
  // Reading via IDB gives an owned structured clone. Only exact, previously
  // validated JSON bytes may hit the small per-store cache. Unchanged finals
  // don't need to replay every historical round on every timer transaction.
  const verified=new Map();let verifiedChars=0;
  function verify(t){
   const key=JSON.stringify(t);if(verified.has(key))return;
   if(typeof QuipTournamentEngine!=='undefined')QuipTournamentEngine.validateSettings(t.options,t.edition);
   if(t.record){
    const i=t.phase==='between'?t.matchIndex-1:t.matchIndex;
    validateNative(t.record,t,i,engine());
    const done=t.phase==='completed'||t.phase==='between';
    if(done)insist(equal(resultOf(t.record,i,engine()),t.results[i]),'итог в таблице не совпадает с подтверждённым счётом.');
    insist(equal(t.taskMemory,done?archive(t.record.taskMemory,t.record.game.taskHistory):t.record.taskMemory),'память заданий не совпадает с состоянием встречи.');
   }else insist(equal(t.taskMemory,emptyMemory()),'найдена посторонняя история в жеребьёвке.');
   if(key.length<=262144){while(verified.size>=5||verifiedChars+key.length>524288){const first=verified.keys().next().value;verified.delete(first);verifiedChars-=first.length;}verified.set(key,true);verifiedChars+=key.length;}
  }
  const op=(mode,fn,withHistory=false)=>transact(open,mode,fn,math(),verify,withHistory);
  function importedHistory(store){
   const rows=store?.achievements?.tournaments??[];
   const checked=validateCompletedHistory(rows,math());
   insist(checked.every(r=>r.storeId===store?.storeId),'чужая история турниров в профиле.');
   return checked;
  }
  function ensureCompatibleImports(c,imported){
   // Validate against every native receipt; exact copies in a backup are no-ops.
   const byKey=new Map(c.history.map(r=>[historyKey(r),r]));
   for(const r of imported){const old=byKey.get(historyKey(r));if(old)insist(equal(old,r),'одинаковый ID турнира содержит разные результаты истории.');else byKey.set(historyKey(r),r);}
   return validateCompletedHistory([...byKey.values()],math());
  }
  function appendFinal(t,c,imported){
   const all=ensureCompatibleImports(c,imported),key=historyKey(t),prior=all.find(r=>historyKey(r)===key);
   const ordinal=prior?.ordinal??(all.filter(r=>r.storeId===t.storeId).reduce((max,r)=>Math.max(max,r.ordinal),0)+1);
   const compact=compactFinal(t,ordinal,math());
   if(prior)insist(equal(prior,compact),'одинаковый ID турнира содержит разные результаты истории.');
   else validateCompletedHistory([...all,compact],math());
   if(!c.history.some(r=>historyKey(r)===key)){
    c.historyStore.add(compact);c.metaStore.add(copy(compact),historySealKey(compact));
    c.history=[...c.history,compact].sort(historyOrder);
    c.historyMarker={version:1,count:c.history.length};c.metaStore.put(c.historyMarker,HISTORY_MARKER);
   }
   return compact;
  }
  function ensureHistory(c,store){
   const imported=importedHistory(store);
   if(c.historyMarker===undefined){
    // An old v1 database had only the last final. It has already passed the
    // native seal, result-row and replay validation in this transaction. Never
    // invent earlier finishes. Migration and the new final (if any) are atomic.
    insist(c.history.length===0,'повреждён маркер истории завершённых турниров.');
    if(c.last)appendFinal(c.last,c,imported);
    c.historyMarker={version:1,count:c.history.length};c.metaStore.put(c.historyMarker,HISTORY_MARKER);
   }else if(c.last){
    const saved=c.history.find(r=>historyKey(r)===historyKey(c.last));
    insist(saved&&equal(saved,compactFinal(c.last,saved.ordinal,math())),'история завершённого турнира не совпадает с подтверждённым финалом.');
   }
   ensureCompatibleImports(c,imported);
   return imported;
  }
  const load=()=>op('readonly',c=>wire(c.active,c.last));
  function put(t,c){validateHeader(t,math());c.rows.put(t);c.metaStore.put(c.m,'slots');return wire(t,c.last);}
  function touch(t){return {...t,revision:t.revision+1,updatedAt:Math.max(t.updatedAt,clock())};}
  function createTournament(input){
   if(typeof QuipTournamentEngine!=='undefined')QuipTournamentEngine.validateNewSettings(input.options,input.edition);
   const t=makeDraft(input,clock(),()=>root.crypto.randomUUID(),math());verify(t);
   return withProfileLock(()=>op('readwrite',c=>{
    if(c.active){if(c.active.id===t.id&&equal(c.active.plan,t.plan)&&equal(c.active.players,t.players)&&equal(c.active.edition,t.edition)&&equal(c.active.options,t.options))return wire(c.active,c.last);
     fail('ACTIVE','уже есть незавершённый турнир. Продолжите его или явно прекратите.');}
    const store=registry();assertProfiles(t,store);const imported=ensureHistory(c,store);
    insist(c.last?.id!==t.id&&![...c.history,...imported].some(r=>historyKey(r)===historyKey(t)),'этот турнир уже завершён.');
    c.rows.add(t);c.m.activeId=t.id;c.m.activeSeal=seal(t);c.metaStore.put(c.m,'slots');return wire(t,c.last);
   },true));
  }
  async function startMatch(a){
   return op('readwrite',c=>{const t=c.active;
    if(t&&t.id===a.tournamentId&&t.matchIndex===a.matchIndex&&t.phase==='playing'&&equal(t.record,a.match))return wire(t,c.last);
    requireMatchStart(t,a,engine());assertProfiles(t,registry());return put(touch({...t,record:a.match,phase:'playing',taskMemory:a.match.taskMemory}),c);
   });
  }
  async function commit(a){
   insist(a?.match?.game&&typeof a.expectedRaw==='string');
   const finishedMatch=a.match.game.phase==='results'&&a.match.game.reviewConfirmed===true;
   return op('readwrite',c=>{
    const incoming=a.match,g=incoming.game;const t=c.active;
    const store=registry(),imported=finishedMatch?ensureHistory(c,store):[];
    // A repeat of the same durable success is harmless, even after the next
    // match has begun. A different result can never overwrite the existing row.
    if(g.phase==='results'&&g.reviewConfirmed===true){
     for(const known of [t,c.last])if(known&&(!a.tournamentId||a.tournamentId===known.id)){
      const i=known.plan.findIndex(p=>p.matchId===g.matchId);if(i<0||!known.results[i])continue;
      validateNative(incoming,known,i,engine());if(!equal(known.results[i],resultOf(incoming,i,engine())))conflict();
      return wire(known,c.last);
     }
    }
    const next=touch(updateMatch(t,a,engine(),archive));assertProfiles(t,store);
    if(next.results.length!==t.results.length){const r=next.results[next.results.length-1];c.results.add({tournamentId:t.id,...r});}
    if(next.phase==='completed'){appendFinal(next,c,imported);removeGames(c.last,c);c.m.activeId=null;c.m.activeSeal=null;c.m.lastId=next.id;c.m.lastSeal=seal(next);c.last=next;}
    return put(next,c);
   },finishedMatch);
  }
  async function abandon(a){
   return op('readwrite',c=>{requireRevision(c.active,a.tournamentId,a.expectedRevision);removeGames(c.active,c);c.m.activeId=null;c.m.activeSeal=null;c.metaStore.put(c.m,'slots');return wire(null,c.last);});
  }
  function lastCompleted(){return op('readonly',c=>c.last);}
  function completedHistory(){return op('readwrite',c=>{ensureHistory(c,registry());return copy(c.history);},true);}
  return Object.freeze({load,create:createTournament,createTournament,startMatch,commit,confirm:commit,abandon,lastCompleted,completedHistory,
   assertProfileReplacement:store=>op('readonly',c=>assertProfiles(c.active,store))});
 }
 return Object.freeze({DB,VERSION,DB_VERSION,PROFILE_LOCK,create,withProfileLock,assertProfiles,validateCompletedHistory,mergeCompletedHistory});
});
