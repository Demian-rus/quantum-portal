'use strict';
// Local identity and compact lifetime statistics. Independent of gameplay RNG.
const QUIP_PROFILES_KEY='kvip-player-profiles:v1';
const QUIP_PROFILE_COLORS=Object.freeze({coral:'#ff827e',cyan:'#9aeee6',violet:'#af98ff',green:'#a8ef9b',yellow:'#f5df87',pink:'#f49ecb',orange:'#ffb06e',blue:'#88baff'});
const QUIP_PROFILE_COLOR_NAMES=Object.freeze({coral:'Коралловый',cyan:'Голубой',violet:'Фиолетовый',green:'Зелёный',yellow:'Жёлтый',pink:'Розовый',orange:'Оранжевый',blue:'Синий'});
// Statistics keys follow a safe ID format, not a hardcoded catalog of modes.
// This supports future modes and keeps retired mode totals readable.
function validProfileModeId(id){
  return typeof id==='string'&&/^[a-z][a-z0-9_-]{0,63}$/.test(id)&&id!=='constructor'&&id!=='prototype';
}
const QUIP_RECENT_MATCH_LIMIT=100;
// v4 keeps the compact final receipts with the same atomic profile aggregate.
// Legacy stores are never upgraded merely because they were opened.
let profileStore=null,profileStoreProblem=null,profileStoreRaw=null;
let selectedProfileIds=[null,null],statisticsProfileId=null;
function profileUUID(){
  if(!globalThis.crypto?.getRandomValues)throw Error('На устройстве недоступно создание безопасного ID.');
  const bytes=new Uint8Array(16);globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
}
function normalizeProfileName(value){return String(value??'').normalize('NFKC').replace(/\s+/gu,' ').trim();}
function profileNameKey(value){return normalizeProfileName(value).toLocaleLowerCase('ru-RU');}
function emptyProfileTotals(){return {matches:0,wins:0,losses:0,draws:0,points:0,turns:0,tiebreaks:0,tiebreakWins:0,modes:{}};}
function freshProfileStore(){return {version:1,storeId:profileUUID(),nextSequence:1,settledThrough:0,profiles:[],totals:{},recent:[],lastPair:[]};}
function validProfileId(id){return typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);}
function profileCount(value,signed=false){return Number.isSafeInteger(value)&&(signed||value>=0);}
const profilePlain=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
function profileExact(value,keys){return profilePlain(value)&&Object.keys(value).sort().join('|')===keys.slice().sort().join('|');}
function profileRecentFields(row){return {sequence:row.sequence,completedAt:row.completedAt,profileIds:row.profileIds.slice(),scores:row.scores.slice(),turns:row.turns};}
function validProfileRecentRow(row,ids,settled,previous=0){
  return !!row&&profileCount(row.sequence)&&row.sequence>previous&&row.sequence<=settled&&profileCount(row.completedAt)&&
    Array.isArray(row.profileIds)&&row.profileIds.length===2&&row.profileIds[0]!==row.profileIds[1]&&row.profileIds.every(id=>ids.has(id))&&
    Array.isArray(row.scores)&&row.scores.length===2&&row.scores.every(score=>profileCount(score))&&profileCount(row.turns);
}
function profileFactIdentity(row){return JSON.stringify([row.profileIds,row.scores]);}
function validateProfileAchievements(data,ids,fail){
  const a=data.achievements;
  if(typeof QuipAchievements==='undefined'||!profileExact(a,['version','duels','legacyDuels','preferences','tournaments'])||a.version!==1||
     !Array.isArray(a.duels)||a.duels.length>data.settledThrough||!Array.isArray(a.legacyDuels)||a.legacyDuels.length>QUIP_RECENT_MATCH_LIMIT||
     !profilePlain(a.preferences)||!Array.isArray(a.tournaments))fail();
  const known=new Map(),history=new Map();let previous=0;
  for(const row of a.legacyDuels){
    if(!profileExact(row,['sequence','completedAt','profileIds','scores','turns'])||!validProfileRecentRow(row,ids,data.settledThrough,previous))fail();
    previous=row.sequence;known.set(row.sequence,row);history.set(row.sequence,row);
  }
  for(const row of data.recent){
    const old=known.get(row.sequence);
    // Both arrays may contain the same pre-v4 row; the snapshots must agree.
    if(old&&JSON.stringify(profileRecentFields(old))!==JSON.stringify(profileRecentFields(row)))fail();
    known.set(row.sequence,row);history.set(row.sequence,row);
  }
  previous=0;
  for(const input of a.duels){
    let row;try{row=QuipAchievements.validateDuelFact(input,ids);}catch{fail();}
    if(!row||!profileCount(row.sequence)||row.sequence<=previous||row.sequence>data.settledThrough||
       (a.legacyDuels.at(-1)?.sequence??0)>=row.sequence)fail();
    previous=row.sequence;
    const old=known.get(row.sequence);
    if(old&&(profileFactIdentity(old)!==profileFactIdentity(row)||row.assigned.some(n=>n>old.turns)))fail();
    history.set(row.sequence,row);
  }
  // Facts are independent proof of a subset of completed matches, not a
  // second aggregate. They cannot contradict lifetime counts or outcomes.
  const witnessed=new Map();
  for(const row of history.values())row.profileIds.forEach((id,i)=>{
    const w=witnessed.get(id)||{matches:0,wins:0,losses:0,draws:0,turns:0,success:0};
    w.matches++;w[row.scores[i]===row.scores[1-i]?'draws':row.scores[i]>row.scores[1-i]?'wins':'losses']++;
    if(row.assigned){w.turns+=row.assigned[i];w.success+=row.success[i];}witnessed.set(id,w);
  });
  for(const [id,w] of witnessed){
    const totals=data.totals[id],lifetimeSuccess=Object.values(totals.modes).reduce((sum,m)=>sum+m.success,0);
    if(Object.keys(w).some(k=>w[k]>(k==='success'?lifetimeSuccess:totals[k])))fail();
  }
  const awards=new Set(QuipAchievements.awards.map(row=>row.id));
  for(const [id,p] of Object.entries(a.preferences))if(!ids.has(id)||!profileExact(p,['pins','title'])||!Array.isArray(p.pins)||p.pins.length>3||
    new Set(p.pins).size!==p.pins.length||Array.from(p.pins).some(pin=>!awards.has(pin))||(p.title!==null&&!awards.has(p.title)))fail();
  if(a.tournaments.length){
    if(typeof QuipTournamentStorage==='undefined'||typeof QuipTournamentStorage.validateCompletedHistory!=='function')fail();
    try{
      const rows=QuipTournamentStorage.validateCompletedHistory(a.tournaments);
      if(rows.some(row=>row.storeId!==data.storeId||row.players.some(p=>!ids.has(p.id))))fail();
    }catch{fail();}
  }
}
function upgradeProfileAchievements(next){
  if(next.version<4){
    next.version=4;next.teamStatistics??={version:1,results:[]};
    // Only the extant bounded recent history is copied. It contains no false
    // dates or newly synthesized event fields, and survives later pruning.
    next.achievements={version:1,duels:[],legacyDuels:next.recent.map(profileRecentFields),preferences:{},tournaments:[]};
  }
  return next;
}
function validateProfileStore(data){
  const fail=()=>{throw Error('Данные профилей повреждены или имеют неизвестную версию. Исходные данные сохранены.');};
  if(!data||![1,2,3,4].includes(data.version)||!validProfileId(data.storeId)||!profileCount(data.nextSequence)||data.nextSequence<1||
     !profileCount(data.settledThrough)||data.settledThrough>=data.nextSequence||!Array.isArray(data.profiles)||
     !data.totals||typeof data.totals!=='object'||Array.isArray(data.totals)||!Array.isArray(data.recent)||data.recent.length>QUIP_RECENT_MATCH_LIMIT||!Array.isArray(data.lastPair))fail();
  if(data.version===4&&!profileExact(data,['version','storeId','nextSequence','settledThrough','profiles','totals','recent','lastPair','teamStatistics','achievements']))fail();
  const ids=new Set(),names=new Set();
  for(const p of data.profiles){
    if(!p||!validProfileId(p.id)||ids.has(p.id)||typeof p.name!=='string'||p.name!==normalizeProfileName(p.name)||
       !p.name||Array.from(p.name).length>24||(data.version<3&&names.has(profileNameKey(p.name)))||!Object.hasOwn(QUIP_PROFILE_COLORS,p.color)||!profileCount(p.createdAt))fail();
    ids.add(p.id);names.add(profileNameKey(p.name));
    const total=data.totals[p.id];
    if(!total||!['matches','wins','losses','draws','points','turns'].every(key=>profileCount(total[key],key==='points'))||
       total.matches!==total.wins+total.losses+total.draws||
       (total.tiebreaks!=null&&!profileCount(total.tiebreaks))||
       (total.tiebreakWins!=null&&!profileCount(total.tiebreakWins))||
       (total.tiebreakWins??0)>(total.tiebreaks??0)||
       !total.modes||typeof total.modes!=='object'||Array.isArray(total.modes))fail();
    for(const [mode,stats] of Object.entries(total.modes)){
      if(!validProfileModeId(mode)||!stats||!profileCount(stats.rounds)||!profileCount(stats.success)||stats.success>stats.rounds||!profileCount(stats.points,true))fail();
      if(stats.methods!=null){
        if(mode!=='secret'||typeof stats.methods!=='object'||Array.isArray(stats.methods))fail();
        for(const [method,value] of Object.entries(stats.methods))if(!validProfileModeId(method)||!value||
          !profileCount(value.rounds)||!profileCount(value.success)||value.success>value.rounds||!profileCount(value.points,true))fail();
      }
    }
  }
  if(Object.keys(data.totals).some(id=>!ids.has(id))||data.lastPair.length!==0&&
     (data.lastPair.length!==2||data.lastPair[0]===data.lastPair[1]||data.lastPair.some(id=>!ids.has(id))))fail();
  let previous=0;
  for(const row of data.recent){
    if(!validProfileRecentRow(row,ids,data.settledThrough,previous))fail();
    previous=row.sequence;
  }
  if(data.version>=2){
    if(!data.teamStatistics||data.teamStatistics.version!==1||Object.keys(data.teamStatistics).sort().join('|')!=='results|version')fail();
    const results=QuipTeamStatistics.ledger(data.teamStatistics.results);
    if(results.some(row=>row.storeId!==data.storeId||row.profileIds.some(id=>!ids.has(id))||(data.version<4&&row.version===3)))fail();
  }else if(Object.hasOwn(data,'teamStatistics'))fail();
  if(data.version===4)validateProfileAchievements(data,ids,fail);
  else if(Object.hasOwn(data,'achievements'))fail();
  return data;
}
function readProfileStore(){
  try{
    if(typeof assertProfileBackupWritable==='function')assertProfileBackupWritable();
    const raw=localStorage.getItem(QUIP_PROFILES_KEY);
    const validated=raw===null?null:validateProfileStore(JSON.parse(raw));
    profileStore=profileStore&&JSON.stringify(profileStore)===raw?profileStore:validated;profileStoreRaw=raw;profileStoreProblem=null;
    return profileStore;
  }catch(error){profileStore=null;profileStoreRaw=null;profileStoreProblem='Не удалось открыть профили. Данные сохранены; проверьте доступ к памяти и версию приложения.';throw error;}
}
function writeProfileStore(next,{expectedRaw}={}){
  if(typeof assertProfileBackupWritable==='function')assertProfileBackupWritable();
  validateProfileStore(next);
  const raw=JSON.stringify(next);
  if(expectedRaw!==undefined&&localStorage.getItem(QUIP_PROFILES_KEY)!==expectedRaw)throw Error('Профили изменились в другой вкладке. Повторите операцию.');
  localStorage.setItem(QUIP_PROFILES_KEY,raw);
  if(localStorage.getItem(QUIP_PROFILES_KEY)!==raw)throw Error('Не удалось подтвердить сохранение.');
  profileStore=next;profileStoreRaw=raw;profileStoreProblem=null;
}
function restoreProfiles(){
  try{readProfileStore();selectedProfileIds=profileStore?.lastPair.length===2?profileStore.lastPair.slice():[null,null];}
  catch{selectedProfileIds=[null,null];}
}
function createPlayerProfile(name,color,{allowSameName=false}={}){
  name=normalizeProfileName(name);
  if(!name)throw Error('Введите имя профиля.');
  if(Array.from(name).length>24)throw Error('Имя — не больше 24 символов.');
  if(!Object.hasOwn(QUIP_PROFILE_COLORS,color))throw Error('Выберите цвет из палитры.');
  const current=readProfileStore()||freshProfileStore();
  const duplicate=current.profiles.some(p=>profileNameKey(p.name)===profileNameKey(name));
  if(duplicate&&!allowSameName)throw Error('Профиль с таким именем уже есть.');
  const next=JSON.parse(JSON.stringify(current)),profile={id:profileUUID(),name,color,createdAt:Date.now()};
  // Versions 1 and 2 retain their unique-display-name invariant; only
  // explicit namesake creation opts the store into ID-based schema 3.
  if(duplicate&&next.version<3){next.version=3;next.teamStatistics??={version:1,results:[]};}
  next.profiles.push(profile);next.totals[profile.id]=emptyProfileTotals();writeProfileStore(next,{expectedRaw:profileStoreRaw});return profile;
}
function selectedPlayerProfiles(){
  const profiles=selectedProfileIds.map(id=>profileStore?.profiles.find(p=>p.id===id));
  return profiles.every(Boolean)&&profiles[0].id!==profiles[1].id?profiles:null;
}
function reserveProfileMatch(){
  readProfileStore();
  const profiles=selectedPlayerProfiles();
  if(!profiles)throw Error('Выберите два разных профиля.');
  const next=JSON.parse(JSON.stringify(profileStore)),sequence=next.nextSequence++;
  next.lastPair=profiles.map(p=>p.id);writeProfileStore(next,{expectedRaw:profileStoreRaw});
  return {version:1,storeId:next.storeId,sequence,participants:profiles.map(({id,name,color})=>({id,name,color}))};
}
function validateProfileMatch(match){
  if(match.profileMatch==null)return;
  const value=match.profileMatch;
  if(value.version!==1||!validProfileId(value.storeId)||!profileCount(value.sequence)||value.sequence<1||
     match.matchId!==value.storeId+':'+value.sequence||!Array.isArray(value.participants)||value.participants.length!==2||
     value.participants[0].id===value.participants[1].id||value.participants.some((p,i)=>!validProfileId(p.id)||
       typeof p.name!=='string'||p.name!==match.teams[i]||!Object.hasOwn(QUIP_PROFILE_COLORS,p.color)))throw Error('Invalid player profile snapshot');
}
function profileColorForMatch(match,index){
  const color=match?.profileMatch?.participants?.[index]?.color;
  return QUIP_PROFILE_COLORS[color]||QUIP_PROFILE_COLORS[index===0?'coral':'cyan'];
}
function completedProfileSummary(match){
  validateProfileMatch(match);
  if(typeof validateResultReview==='function')validateResultReview(match);
  if(!match.profileMatch||match.phase!=='results'||!Array.isArray(match.history)||match.history.length!==match.roundIndex||
     !Array.isArray(match.scores)||match.scores.length!==2||match.scores.some(score=>!profileCount(score))||
     !(match.finishPolicyVersion===1?scoreMatchComplete(match):
       match.finishType==='score'?match.roundIndex%2===0&&Math.max(...match.scores)>=match.targetScore&&match.scores[0]!==match.scores[1]:
       match.roundIndex>=match.rounds))throw Error('Партия ещё не завершена.');
  // Each prompt belongs to the setter on that turn. Points may belong
  // to another player, so assignment must never be derived from score.
  const first=match.startingTeamIndex??0;
  if(![0,1].includes(first))throw Error('Некорректный первый игрок.');
  if(match.tiebreak)validateTiebreakState(match);
  const tieWinner=match.tiebreak?.stage==='decided'?match.tiebreak.winnerIndex:null;
  const summaries=[emptyProfileTotals(),emptyProfileTotals()];
  summaries.forEach((s,i)=>{s.matches=1;s.points=match.scores[i];
    if(tieWinner!==null){s.tiebreaks=1;s.tiebreakWins=Number(i===tieWinner);}

    s[match.scores[0]===match.scores[1]?'draws':match.scores[i]>match.scores[1-i]?'wins':'losses']=1;});
  for(const [turn,row] of match.history.entries()){
    const owner=(first+turn)%2;
    if(row.setterIndex!=null&&row.setterIndex!==owner)throw Error('Некорректный владелец задания.');
    if(!validProfileModeId(row.mode))throw Error('Некорректный ID режима в истории.');
    // Most modes assign one question to the setter. «Примерно» is answered
    // by BOTH profiles; a future simultaneous mode can specify assignedIndices.
    const assignedIndices=row.assignedIndices??(row.mode==='approx'?[0,1]:[owner]);
    if(!Array.isArray(assignedIndices)||!assignedIndices.length||
       assignedIndices.some(i=>![0,1].includes(i))||
       new Set(assignedIndices).size!==assignedIndices.length||
       !assignedIndices.includes(owner))throw Error('Некорректные участники задания.');
    assignedIndices.forEach(i=>summaries[i].turns++);
    // A shared-award mode supplies per-player deltas; future modes can use
    // this contract without adding their ID to the statistics module.
    const shared=Object.hasOwn(row,'deltas');
    const deltas=shared?row.deltas:[0,0];
    if(row.mode==='approx'&&!shared)throw Error('Нет индивидуальных результатов Примерно.');
    if(shared&&(!Array.isArray(row.recipients)||row.recipients.some(i=>![0,1].includes(i))||new Set(row.recipients).size!==row.recipients.length))throw Error('Повреждены получатели общего результата.');
    if(!shared){
      if(![0,1].includes(row.recipientIndex)||!profileCount(row.awarded,true))throw Error('Неизвестный получатель очков.');
      deltas[row.recipientIndex]=row.awarded;
    }
    if(!Array.isArray(deltas)||deltas.length!==2||deltas.some(d=>!profileCount(d,true)))throw Error('Повреждён результат хода.');
    if(row.mode==='secret'&&!validProfileModeId(row.methodId))throw Error('Некорректный ID способа Секретки.');
    summaries.forEach((summary,i)=>{
      const assigned=assignedIndices.includes(i);
      // An unassigned participant can still earn or lose real points.
      if(!assigned&&deltas[i]===0)return;
      const mode=summary.modes[row.mode]||(summary.modes[row.mode]={rounds:0,success:0,points:0});
      if(assigned){
        const success=shared?row.recipients.includes(i):row.taskSuccess??row.correct;
        if(typeof success!=='boolean')throw Error('Неизвестен исход задания.');
        mode.rounds++;mode.success+=Number(success);
      }
      mode.points+=deltas[i];
      if(row.mode==='secret'){
        mode.methods=mode.methods||{};
        const method=mode.methods[row.methodId]||(mode.methods[row.methodId]={rounds:0,success:0,points:0});
        if(assigned){method.rounds++;method.success+=Number(row.taskSuccess??row.correct);}
        method.points+=deltas[i];
      }
    });
  }
  summaries.forEach((s,i)=>{
    const decidingPoint=tieWinner===i?1:0;
    if(Object.values(s.modes).reduce((sum,mode)=>sum+mode.points,0)+decidingPoint!==s.points)
      throw Error('Очки не совпадают с историей и тай-брейком.');
  });
  return summaries;
}
// One active local match: reserving a later sequence supersedes abandoned older
// sessions. A lifetime watermark also rejects replays after recent[] is pruned.
function commitProfileResult(match,{announce=false}={}){
  if(!match?.profileMatch)return true;
  const current=readProfileStore(),expectedRaw=profileStoreRaw,identity=match.profileMatch;
  validateProfileMatch(match);
  if(!current||current.storeId!==identity.storeId||identity.sequence>=current.nextSequence||
     identity.participants.some(p=>!current.profiles.some(saved=>saved.id===p.id)))throw Error('Профили этой партии недоступны.');
  if(identity.sequence<=current.settledThrough){
    // The historic watermark still ignores abandoned/pruned matches. A v4
    // receipt, however, proves the exact final we already counted. A stale
    // tab cannot acknowledge a different final as if it were the same game.
    const saved=current.achievements?.duels.find(r=>r.sequence===identity.sequence);
    if(saved){
      completedProfileSummary(match);
      const repeated=QuipAchievements.duelFact(match);
      if(JSON.stringify(QuipAchievements.validateDuelFact(saved))!==JSON.stringify(repeated))
        throw Error('Эта партия уже подтверждена с другим результатом. Данные не изменены.');
    }else if(current.version===4){
      const historic=current.achievements.legacyDuels.find(r=>r.sequence===identity.sequence)||current.recent.find(r=>r.sequence===identity.sequence);
      if(historic&&profileFactIdentity(historic)!==JSON.stringify([identity.participants.map(p=>p.id),match.scores]))
        throw Error('Эта партия уже подтверждена с другим результатом. Данные не изменены.');
    }
    return true;
  }
  const summaries=completedProfileSummary(match),next=JSON.parse(JSON.stringify(current));
  // The new fact and old totals share one localStorage write and watermark.
  // Historical script-only validators may not load the achievement module;
  // the live v134 entry point always does. Never fabricate a missing receipt.
  if(typeof QuipAchievements!=='undefined'){
    const receipt=QuipAchievements.duelFact(match);
    if(receipt){
      if(receipt.sequence!==identity.sequence||profileFactIdentity(receipt)!==JSON.stringify([identity.participants.map(p=>p.id),match.scores]))
        throw Error('Факт достижения не совпадает с завершённой партией.');
      upgradeProfileAchievements(next).achievements.duels.push(receipt);
    }
  }
  summaries.forEach((summary,i)=>{
    const total=next.totals[identity.participants[i].id];
    for(const key of ['matches','wins','losses','draws','points','turns'])total[key]+=summary[key];
    total.tiebreaks=(total.tiebreaks??0)+summary.tiebreaks;
    total.tiebreakWins=(total.tiebreakWins??0)+summary.tiebreakWins;
    for(const [id,stats] of Object.entries(summary.modes)){
      const mode=total.modes[id]||(total.modes[id]={rounds:0,success:0,points:0});
      for(const key of ['rounds','success','points'])mode[key]+=stats[key];
      if(stats.methods){
        mode.methods=mode.methods||{};
        for(const [id,value] of Object.entries(stats.methods)){
          const method=mode.methods[id]||(mode.methods[id]={rounds:0,success:0,points:0});
          for(const key of ['rounds','success','points'])method[key]+=value[key];
        }
      }
    }
  });
  next.settledThrough=identity.sequence;
  next.recent.push({sequence:identity.sequence,completedAt:Date.now(),profileIds:identity.participants.map(p=>p.id),scores:match.scores.slice(),turns:match.roundIndex});
  next.recent=next.recent.slice(-QUIP_RECENT_MATCH_LIMIT);writeProfileStore(next,{expectedRaw});
  // Presentation never controls durability; a crash/retry cannot re-announce
  // the same sequence after its atomic watermark has advanced.
  if(announce)try{globalThis.QuipAchievementCelebration?.duelCommitted?.(current,next,identity.participants.map(p=>p.id));}catch{}
  return true;
}
let profileResultProblem=null;
function saveCompletedProfileResult({announce=false}={}){
  if(!game?.profileMatch||game.phase!=='results')return true;
  try{
    // Preserve a durable retry source before committing the atomic aggregate.
    if(storageBlocked||JSON.parse(localStorage.getItem(STORAGE_KEY)||'null')?.game?.matchId!==game.matchId||
       JSON.parse(localStorage.getItem(STORAGE_KEY)||'null')?.game?.phase!=='results'){
      if(!persist())throw Error('Не удалось сохранить завершённую партию.');
    }
    commitProfileResult(game,{announce});profileResultProblem=null;return true;
  }catch{profileResultProblem='Результат пока не сохранён в статистику. Освободите память и нажмите «Повторить запись». Результат остаётся на экране для повторной попытки.';return false;}
}

// The team RAW is authoritative. Imported result contributions remain in the
// profile archive, and are joined with the live ledger by immutable match ID.
function profileTeamResults(store=profileStore){
  if(!store)return [];
  const live=typeof QuipTeams!=='undefined'?QuipTeams.results():[];
  const imported=store.teamStatistics?.results||[];if(!imported.length&&!live.length)return [];
  return QuipTeamStatistics.forStore(QuipTeamStatistics.merge(imported,live),store);
}
function exportProfileStoreSnapshot(store){
  validateProfileStore(store);const next=JSON.parse(JSON.stringify(store)),results=profileTeamResults(store);
  if(results.some(row=>row.version===3))upgradeProfileAchievements(next);
  if(results.length||next.version>=2){next.version=Math.max(next.version,2);next.teamStatistics={version:1,results};}
  validateProfileStore(next);return next;
}
function validateTeamProfileImport(store){
  if(typeof QuipTeams!=='undefined')QuipTeams.validateProfileImport(store);
}

// Completed tournament facts travel in the same profile backup envelope. The
// native game slots remain authoritative and are never overwritten by import.
// Other profile registries are not joined, even when display names coincide.
function profileTournamentHistory(store,live=[]){
  if(!store)return [];
  const imported=store.achievements?.tournaments||[];
  const local=live.filter(row=>row.storeId===store.storeId);
  if(!imported.length&&!local.length)return [];
  const history=QuipTournamentStorage.mergeCompletedHistory(imported,local),ids=new Set(store.profiles.map(p=>p.id));
  if(history.some(row=>row.storeId!==store.storeId||row.players.some(p=>!ids.has(p.id))))
    throw Error('Архив завершённых турниров содержит неизвестные профили. Данные не изменены.');
  return history;
}
async function readProfileTournamentHistory(store){
  if(typeof QuipTournamentStorage==='undefined')return profileTournamentHistory(store);
  // Use the explicitly supplied registry, also during backup's pending-marker
  // guard where calling readProfileStore() itself is intentionally prohibited.
  const native=QuipTournamentStorage.create({readProfiles:()=>store});
  const rows=typeof native.completedHistory==='function'?await native.completedHistory():[];
  return profileTournamentHistory(store,rows);
}
async function validateProfileTournamentImport(store){await readProfileTournamentHistory(store);}
async function exportProfileAchievementsSnapshot(store){
  const next=exportProfileStoreSnapshot(store),history=await readProfileTournamentHistory(next);
  if(history.length){upgradeProfileAchievements(next).achievements.tournaments=history;}
  validateProfileStore(next);return next;
}
function projectProfileAchievements(store,profileId,tournaments){
  const profile=store?.profiles.find(p=>p.id===profileId);
  if(!profile)throw Error('Профиль больше не доступен.');
  // Old ordinary ledger rows genuinely prove wins, roles and mode counters.
  // Compact event evidence starts with v3; deleted historical game archives
  // must not revoke a previously shown achievement, so no ephemeral backfill.
  const data=QuipAchievements.evaluate({store,profileId,teamResults:profileTeamResults(store),teamGames:[],tournaments});
  const stored=store.achievements?.preferences[profileId]||{pins:[],title:null};
  const unlocked=id=>!!data.achievements[id]?.unlocked;
  const preferences={pins:stored.pins.filter(unlocked),title:unlocked(stored.title)?stored.title:null};
  return {...data,profile:{...profile},storeId:store.storeId,profileId,preferences};
}
async function getProfileAchievementData(profileId){
  if(typeof QuipTeams!=='undefined'&&QuipTeams.whenReady)await QuipTeams.whenReady();
  const snapshot=readProfileStore();
  if(!snapshot?.profiles.some(p=>p.id===profileId))throw Error('Профиль больше не доступен.');
  const expectedRaw=profileStoreRaw,tournaments=await readProfileTournamentHistory(snapshot),latest=readProfileStore();
  // A concurrent import/new duel cannot mix a former registry with the new
  // snapshot. The caller can safely retry the read.
  if(!latest||profileStoreRaw!==expectedRaw)throw Error('Профили обновились. Откройте карточку повторно.');
  return projectProfileAchievements(latest,profileId,tournaments);
}
async function setProfileAchievementPreferences(profileId,pins,title,expectedPreferences){
  const apply=async()=>{
    if(typeof QuipTeams!=='undefined'&&QuipTeams.whenReady)await QuipTeams.whenReady();
    const snapshot=readProfileStore(),expectedRaw=profileStoreRaw;
    if(!snapshot?.profiles.some(p=>p.id===profileId))throw Error('Профиль больше не доступен.');
    const tournaments=await readProfileTournamentHistory(snapshot),latest=readProfileStore();
    if(!latest||profileStoreRaw!==expectedRaw)throw Error('Профили обновились. Повторите изменение витрины.');
    const projection=projectProfileAchievements(latest,profileId,tournaments),before=projection.preferences;
    if(expectedPreferences!==undefined&&(!profileExact(expectedPreferences,['pins','title'])||
       JSON.stringify(expectedPreferences.pins)!==JSON.stringify(before.pins)||expectedPreferences.title!==before.title))
      throw Error('Витрина уже изменена. Откройте карточку повторно.');
    const unlocked=id=>Object.hasOwn(projection.achievements,id)&&projection.achievements[id].unlocked===true;
    if(!Array.isArray(pins)||pins.length>3||new Set(pins).size!==pins.length||Array.from(pins).some(id=>!unlocked(id))||(title!==null&&!unlocked(title)))
      throw Error('Можно выбирать только полученные достижения; на витрине не больше трёх значков.');
    const preferences={pins:pins.slice(),title};
    if(JSON.stringify(preferences)===JSON.stringify(before))return projection;
    const next=upgradeProfileAchievements(JSON.parse(JSON.stringify(latest)));
    next.achievements.preferences[profileId]=preferences;
    // Nothing is awaited between the final compare and verified write.
    writeProfileStore(next,{expectedRaw});
    return {...projection,preferences};
  };
  return typeof QuipTournamentStorage!=='undefined'?QuipTournamentStorage.withProfileLock(apply):apply();
}
globalThis.QuipProfileAchievements=Object.freeze({getProfileData:getProfileAchievementData,setPreferences:setProfileAchievementPreferences});
