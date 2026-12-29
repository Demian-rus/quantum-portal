'use strict';
// Owns tournament navigation; native match mutations still pass through the
// existing 2×2 controller and the separate tournament transaction adapter.
(function installTournamentController(){
 if(typeof document.createElement!=='function')return;
 const E=QuipTeamsEngine,M=QuipTournamentMath,store=QuipTournamentStorage.create();
 let state={status:'loading',active:null,lastCompleted:null},busy=false,view=null;
 const copy=x=>JSON.parse(JSON.stringify(x));
 const notify=()=>document.dispatchEvent(new CustomEvent('quip:tournament-updated'));
 function apply(loaded){state={status:loaded.status,active:loaded.tournament&& !['completed','abandoned'].includes(loaded.tournament.phase)?loaded.tournament:null,lastCompleted:loaded.lastCompleted||null,message:loaded.message||''};notify();return loaded;}
 async function refresh(){try{return apply(await store.load());}catch(e){state={...state,status:'blocked',message:e.message};notify();return state;}}
 function summary(){return copy(state);}
 function remember(aggregate){
  if(aggregate.phase==='completed'){state={...state,status:'empty',active:null,lastCompleted:aggregate};}
  else if(aggregate.phase==='abandoned')state={...state,status:'empty',active:null};
  else state={...state,status:'ok',active:aggregate};
  notify();
 }
 function playersNow(ids,storeId){
  readProfileStore();
  if(!profileStore||profileStoreProblem||storeId&&profileStore.storeId!==storeId||!Array.isArray(ids)||ids.length!==4||new Set(ids).size!==4)throw Error('Выберите четыре разных доступных профиля.');
  return ids.map(id=>{const p=profileStore.profiles.find(p=>p.id===id);if(!p)throw Error('Профиль больше недоступен. Восстановите базу профилей.');return {id:p.id,name:p.name,color:p.color};});
 }
 async function guarded(fn){
  if(busy||QuipTeams.busy)return false;busy=true;
  try{return await fn();}
  catch(e){toast('Турнир: '+String(e.message||e));return false;}
  finally{busy=false;}
 }
 function show(aggregate){
  if(!aggregate||!['draw','between','completed'].includes(aggregate.phase))return false;
  view=aggregate;const host=$('scene-tournament');
  if(!host)throw Error('Экран турнира недоступен.');
  setScene('tournament');
  const data={...aggregate,turnsPerMatch:aggregate.options.rounds};
  QuipTournamentView.render(host,data,{start:()=>startMatch(aggregate),rematch:()=>rematch(aggregate),menu:()=>{view=null;setScene('home');refresh();}});
  const heading=host.querySelector('h1,h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  return true;
 }
 function currentSame(a,b){return a&&b&&a.id===b.id&&a.revision===b.revision&&a.phase===b.phase;}
 async function startMatch(aggregate){
  return guarded(async()=>{
   const fresh=await refresh(),a=fresh.tournament;
   if(!currentSame(a,aggregate)||!['draw','between'].includes(a.phase))throw Error('Турнир изменился в другой вкладке. Откройте сохранение заново.');
   playersNow(a.players.map(p=>p.id),a.storeId);
   const match=E.createTournamentRecord({options:a.options,edition:a.edition,players:a.players,match:a.plan[a.matchIndex],taskMemory:a.taskMemory,storeId:a.storeId,restoreFrozenLegacy:!Object.hasOwn(a.options,'teamModePolicyVersion')});
   const saved=await store.startMatch({tournamentId:a.id,expectedRevision:a.revision,matchIndex:a.matchIndex,match});
   remember(saved.tournament);view=null;
   return await QuipTeams.openTournamentMatch(store,saved.tournament);
  });
 }
 async function replaceOccupied(){
  const loaded=await refresh();
  if(!['ok','empty'].includes(loaded.status))throw Error('Сохранение недоступно и защищено. '+(loaded.message||''));
  const active=loaded.tournament;
  if(active&&!['completed','abandoned'].includes(active.phase)){
   if(!window.confirm('Незавершённый турнир уже есть. Прекратить его без определения победителя и начать новый? Отмена сохранит текущий турнир.'))return false;
   await store.abandon({tournamentId:active.id,expectedRevision:active.revision});
  }
  return true;
 }
 async function create(players,settings,edition,storeId,previousPlan){
  const plan=M.createPlan(players,{previousPlan});
  const saved=await store.createTournament({players,storeId,options:settings,edition,plan,id:crypto.randomUUID()});
  remember(saved.tournament);return show(saved.tournament);
 }
 async function start(ids,rawOptions){
  return guarded(async()=>{
   const players=playersNow(ids),storeId=profileStore.storeId;
   const opts=copy(rawOptions);opts.finishType='rounds';
   if(!Number.isSafeInteger(opts.rounds)||opts.rounds<4||opts.rounds%4!==0)throw Error('Длина партии должна быть кратна четырём.');
   const {options,edition}=E.freezeTournamentSettings(opts);
   if(!await replaceOccupied())return false;
   const previous=state.lastCompleted;
   const samePlayers=previous?.storeId===storeId&&previous.players.length===4&&players.every(p=>previous.players.some(q=>q.id===p.id));
   return await create(players,options,edition,storeId,samePlayers?previous.plan:null);
  });
 }
 async function rematch(aggregate){
  return guarded(async()=>{
   const loaded=await refresh();
   if(!currentSame(loaded.lastCompleted,aggregate))throw Error('Результат изменился. Откройте последний турнир заново.');
   const players=playersNow(aggregate.players.map(p=>p.id),aggregate.storeId);
   const opts=E.optionsFor(copy(aggregate.options)),edition=copy(aggregate.edition);
   try{QuipTournamentEngine.validateNewSettings(opts,edition);}
   catch(error){
    toast(opts.modes.length?error.message:'Выберите хотя бы один режим');
    return globalThis.QuipTournamentSetup?.rematchDraft(players.map(p=>p.id),opts,aggregate.storeId)||false;
   }
   if(!await replaceOccupied())return false;
   return await create(players,opts,edition,aggregate.storeId,aggregate.plan);
  });
 }
 async function resume(){
  return guarded(async()=>{
   const loaded=await refresh(),a=loaded.tournament;
   if(!['ok','empty'].includes(loaded.status))throw Error('Сохранение защищено. '+(loaded.message||''));
   if(!a)return loaded.lastCompleted?show(loaded.lastCompleted):false;
   playersNow(a.players.map(p=>p.id),a.storeId);
   if(['draw','between','completed'].includes(a.phase))return show(a);
   view=null;return await QuipTeams.openTournamentMatch(store,a);
  });
 }
 async function showLast(){return guarded(async()=>{const loaded=await refresh();return loaded.lastCompleted?show(loaded.lastCompleted):false;});}
 function homeEntries(){
  const entries=[];
  if(state.active){const a=state.active;entries.push({id:'tournament',label:'Турнир',detail:'Партия '+(a.matchIndex+1)+' из 3',open:resume});}
  else if(state.lastCompleted)entries.push({id:'tournament-last',label:'Последний турнир',detail:'Итоги',open:showLast});
  else if(state.status==='blocked')entries.push({id:'tournament-recovery',label:'Турнир',detail:'Сохранение защищено',open:resume});
  return entries;
 }
 const api=Object.freeze({start,resume,showLast,summary,refresh,homeEntries,show,onCommitted:remember,get busy(){return busy;},get displayed(){return view;}});
 window.QuipTournamentController=api;window.QuipTournament=api;
 // Refresh on return to a visible tab; CAS protects in-flight game changes.
 window.addEventListener('focus',()=>{if(!QuipTeams.tournamentActive&&!busy)refresh();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!QuipTeams.tournamentActive&&!busy)refresh();});
 QuipTeams.whenReady().then(refresh);
})();
