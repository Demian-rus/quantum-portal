'use strict';
// Confirmed-only profile achievement projection. No gameplay mutation, RNG,
// card text, synthetic profiles or fixture data enter the production ledger.
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.QuipAchievements=api;})(globalThis,function(root){
 const names=Object.freeze({talk:'Слова',mime:'Жесты',draw:'Нарисуй',sing:'Напой',yesno:'Данетки',secret:'Секретка',blitz:'Блиц',approx:'Примерно'});
 const MODES=Object.keys(names);
 const groups=Object.freeze({duel:'Дуэли',modes:'Режимы',team:'2 на 2',tournament:'Турниры'});
 const rarities=Object.freeze({common:'Обычное',rare:'Редкое',epic:'Эпическое',legendary:'Легендарное'});
const rows=[
['first-duel','Почин','Одержи первую победу в дуэли.','common','duel','Итоги',1,'counter','Флажок и искра'],
['ten-duels','Десятка','Одержи 10 побед в дуэлях.','rare','duel','Итоги',10,'counter','Лавровые ветви и X'],
['photo-finish','На волоске','Выиграй дуэль с разницей в одно очко.','common','duel','События',1,'event','Финишная лента'],
['three-straight','На волне','Выиграй три дуэли подряд.','rare','duel','События',3,'counter','Три гребня волны'],
['comeback','Камбэк','Отыграй отставание в 5 очков и выиграй дуэль.','epic','duel','События',1,'event','Стрела из глубокой дуги'],
['turnaround','Реванш','После поражения победи того же соперника в своей следующей дуэли.','rare','duel','События',1,'event','Карты и разворот стрелы'],
['deciding','Решающая точка','Победи в тай-брейке дуэли.','rare','duel','Итоги',1,'event','Расколотый круг'],
['clean-sheet','Ни одной осечки','Заверши дуэль без ошибок в своих заданиях. Минимум 10 заданий.','legendary','duel','События',1,'event','Хрустальная мишень'],
['even','Мирная партия','Заверши дуэль вничью.','common','duel','Итоги',1,'event','Весы и карты'],
['two-sides','По обе стороны','Победи в дуэлях с каждым из двух способов начисления очков.','epic','duel','События',2,'counter','Двусторонняя монета'],
['talk-20','Нужные слова','Объясни 20 заданий в режиме «Слова», чтобы их отгадали.','common','modes','Итоги',20,'counter','Облачко речи с ключом'],
['mime-20','Без слов','Покажи 20 заданий в «Жестах», чтобы их отгадали.','rare','modes','Итоги',20,'counter','Ладонь с дугами'],
['draw-20','На бумаге','Добейся 20 отгадок в режиме «Нарисуй».','rare','modes','Итоги',20,'counter','Карандаш и птица'],
['sing-10','Знакомый мотив','Добейся 10 отгадок в режиме «Напой».','rare','modes','Итоги',10,'counter','Микрофон со звуковой волной'],
['yesno-10','По следу','Заверши успешно 10 заданий в «Данетках».','rare','modes','Итоги',10,'counter','Лупа и следы'],
['secret-10','Под прикрытием','Заверши успешно 10 заданий в «Секретке».','rare','modes','Итоги',10,'counter','Конверт с маской'],
['blitz-full','Три из трёх','Выполни все три задания за один Блиц.','common','modes','События',1,'event','Три молнии'],
['approx-10','Верный расчёт','Получи очки за 10 ответов в «Примерно».','rare','modes','Итоги',10,'counter','Шкала со стрелкой'],
['sampler','Проба пера','Сыграй хотя бы по одному своему заданию в пяти режимах.','common','modes','Итоги',5,'counter','Веер карт'],
['all-eight','Восьмигранник','Выполни успешно хотя бы по пять заданий в каждом из восьми режимов.','legendary','modes','Итоги',40,'counter','Восьмигранный кристалл'],
['team-start','Вместе','Одержи первую победу в игре 2 на 2.','common','team','Итоги',1,'counter','Два флажка'],
['team-guesser','С полуслова','Отгадай 25 заданий в паре.','rare','team','Итоги',25,'counter','Два облачка речи'],
['team-setter','Наводка','Загадай 25 заданий, которые отгадает напарник.','rare','team','Итоги',25,'counter','Маяк с лучами'],
['partner-five','Сыгрались','Выиграй пять партий с одним напарником.','epic','team','Итоги',5,'counter','Сцепленные карабины'],
['team-balance','В обеих ролях','Успешно загадай 10 заданий и отгадай ещё 10.','rare','team','Итоги',20,'counter','Две половины диска'],
['partner-variety','Общий язык','Победи с тремя разными напарниками.','epic','team','Итоги',3,'counter','Три узла вокруг центра'],
['double-duty','На подхвате','За одну партию дважды успешно загадай и дважды отгадай.','common','team','Итоги',1,'event','Встречные ладони'],
['synced','Полный синхрон','Вдвоём пройдите без ошибок все ходы своей пары за партию. Минимум 6 ходов.','legendary','team','Итоги',1,'event','Совпадающие волны'],
['team-extra','До последнего','Выиграй партию в дополнительных ходах.','epic','team','События',1,'event','Песочные часы с искрой'],
['team-return','Второе дыхание','Отыграйте отставание в 4 очка и победите.','epic','team','События',1,'event','Два паруса'],
['finish-tour','Вся дистанция','Заверши первый турнир из трёх партий.','common','tournament','Финал',1,'counter','Маршрут с отметками'],
['solo-cup','Первый кубок','Займи первое место в турнире единолично.','epic','tournament','Финал',1,'event','Кубок с одной звездой'],
['shared-cup','На равных','Раздели первое место в турнире.','rare','tournament','Финал',1,'event','Две короны'],
['perfect-tour','Чистая победа','Выиграй все три партии одного турнира.','epic','tournament','Финал',1,'event','Три вершины'],
['points-edge','Тонкий перевес','Займи первое место по разнице очков при равенстве побед.','epic','tournament','Финал',1,'event','Две шкалы'],
['decider-tour','Последний рывок','После двух партий будь вне первого места, а в финале стань единственным победителем.','epic','tournament','Финал',1,'event','Комета и звёзды'],
['tour-close','Три на грани','Заверши турнир, в котором каждая партия решилась одним очком.','legendary','tournament','Финал',1,'event','Три мостика'],
['positive-tour','В плюсе','Заверши турнир с разницей очков +5 или больше.','rare','tournament','Финал',1,'event','Созвездие со знаком плюса'],
['tour-double','Защита титула','Победи единолично в двух своих турнирах подряд.','legendary','tournament','Финал',2,'counter','Двойной щит и корона'],
['tour-mix','Знакомые лица','Выиграй турнирные партии с пятью разными напарниками.','epic','tournament','Финал',5,'counter','Пять звёзд вокруг карты']
];
const awards=rows.map(([id,name,condition,rarity,group,source,target,kind,art])=>({id,name,condition,rarity,group,source,target,kind,isEvent:kind==='event',art,explain:source==='Итоги'?'Подтверждённые итоги соответствующего формата.':source==='Финал'?'Полностью завершённый турнир и его подтверждённые партии.':'Считается с обновления: окончательно подтверждённое игровое событие.'}));
const fail=()=>{throw Error('ACHIEVEMENTS: Повреждены подтверждённые игровые данные.');};
const count=x=>Number.isSafeInteger(x)&&x>=0,pid=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const bit=x=>x===0||x===1, pair=(x,test)=>Array.isArray(x)&&x.length===2&&Object.hasOwn(x,0)&&Object.hasOwn(x,1)&&x.every(test);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), copy=x=>JSON.parse(JSON.stringify(x));
function exact(x,keys){if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).sort().join('|')!==keys.slice().sort().join('|'))fail();}
function confirmed(match){if(!match||match.phase!=='results'||(match.resultReviewVersion!=null||Object.hasOwn(match,'reviewConfirmed'))&&match.reviewConfirmed!==true||!Array.isArray(match.history)||!count(match.roundIndex)||match.history.length!==match.roundIndex||!pair(match.scores,count))fail();}
function validateDuelFact(f,ids){
 exact(f,['sequence','profileIds','scores','awardTo','maxDeficit','assigned','success','blitzFull']);
 const known=ids==null?null:ids instanceof Set?ids:new Set(ids);
 if(!count(f.sequence)||!f.sequence||!pair(f.profileIds,pid)||f.profileIds[0]===f.profileIds[1]||known&&f.profileIds.some(x=>!known.has(x))||
    !pair(f.scores,count)||![null,'setter','guesser'].includes(f.awardTo)||!pair(f.maxDeficit,count)||!pair(f.assigned,count)||
    !pair(f.success,count)||f.success.some((s,i)=>s>f.assigned[i])||!pair(f.blitzFull,v=>typeof v==='boolean')||
    f.blitzFull.some((v,i)=>v&&f.success[i]===0))fail();
 return {sequence:f.sequence,profileIds:f.profileIds.slice(),scores:f.scores.slice(),awardTo:f.awardTo,maxDeficit:f.maxDeficit.slice(),assigned:f.assigned.slice(),success:f.success.slice(),blitzFull:f.blitzFull.slice()};
}
function validateTeamFact(f){
 exact(f,['extra','maxDeficit']);if(typeof f.extra!=='boolean'||!pair(f.maxDeficit,count))fail();
 return {extra:f.extra,maxDeficit:f.maxDeficit.slice()};
}
function deltas(row){
 if(Object.hasOwn(row,'deltas')){if(!pair(row.deltas,Number.isSafeInteger))fail();return row.deltas;}
 if(!bit(row.recipientIndex)||!Number.isSafeInteger(row.awarded))fail();
 const d=[0,0];d[row.recipientIndex]=row.awarded;return d;
}
// Persisted history rows already represent the final corrected, clamped
// deltas, including risk. The numeric tie-break occurs after the regular
// complete pair; it never creates an artificial intermediate deficit.
function replay(match,visit){
 confirmed(match);const scores=[0,0],maxDeficit=[0,0],first=match.startingTeamIndex??0;if(!bit(first))fail();
 for(let i=0;i<match.history.length;i++){
  const row=match.history[i],owner=(first+i)%2;if(!row||row.setterIndex!=null&&row.setterIndex!==owner)fail();
  const d=deltas(row);d.forEach((v,j)=>{scores[j]+=v;if(!count(scores[j]))fail();});
  if(visit)visit(row,owner);
  if((i+1)%2===0)for(let j=0;j<2;j++)maxDeficit[j]=Math.max(maxDeficit[j],scores[1-j]-scores[j]);
 }
 if(match.tiebreak?.stage==='decided'){if(!bit(match.tiebreak.winnerIndex))fail();scores[match.tiebreak.winnerIndex]++;}
 if(!same(scores,match.scores))fail();
 return maxDeficit;
}
function duelFact(match){
 confirmed(match);
 const binding=match.profileMatch;
 if(!binding||!Array.isArray(binding.participants)||!pid(binding.storeId)||match.matchId!==binding.storeId+':'+binding.sequence)fail();
 const profileIds=binding.participants.map(p=>p.id),assigned=[0,0],success=[0,0],blitzFull=[false,false];
 const maxDeficit=replay(match,(row,owner)=>{
  const shared=Object.hasOwn(row,'deltas'),indices=row.assignedIndices??(row.mode==='approx'?[0,1]:[owner]);
  if(!Array.isArray(indices)||!indices.length||indices.some(i=>!bit(i))||new Set(indices).size!==indices.length||!indices.includes(owner)||row.mode==='approx'&&!shared)fail();
  if(shared&&(!Array.isArray(row.recipients)||new Set(row.recipients).size!==row.recipients.length||row.recipients.some(i=>!bit(i))))fail();
  for(const i of indices){
   const ok=shared?row.recipients.includes(i):(row.taskSuccess??row.correct);if(typeof ok!=='boolean')fail();
   assigned[i]++;success[i]+=Number(ok);
   if(row.mode==='blitz'&&ok&&i===owner){
    const snap=row.review?.round,result=row.review?.result;
    // v4+ has exactly three required words. Legacy 5-word partial success
    // is never treated as 3/3; a review snapshot's outcome is authoritative.
    const n=snap?.blitzRequired??(row.rulesVersion>=4?3:null);
    if(n===3&&(result?result.blitzCorrect===3:row.rulesVersion>=4&&row.blitzWords?.length===3))blitzFull[i]=true;
   }
  }
 });
 const policy=match.awardPolicyVersion===1&&['setter','guesser'].includes(match.awardTo)?match.awardTo:
  match.awardPolicyVersion==null&&match.awardTo==null&&[1,2].includes(match.scoringVersion)?(match.scoringVersion===2?'guesser':'setter'):null;
 return validateDuelFact({sequence:binding.sequence,profileIds,scores:match.scores,awardTo:policy,maxDeficit,assigned,success,blitzFull});
}
function teamFact(match){
 confirmed(match);if(match.reviewConfirmed!==true||match.tournamentFinishVersion===1||!match.teamFormat?.profileBinding)fail();
 const maxDeficit=replay(match);
 // The ordinary team's immutable engine validates the additional-turn
 // marker and the tied eligible prefix; don't award old numerical ties.
 const from=match.additionalTurnsFrom;
 let extra=false;
 if(match.teamModePolicyVersion===1&&match.finishType==='score'&&count(from)&&from>=2&&from%2===0&&match.roundIndex>=from+2&&!match.tiebreak){
  // The marker is immutable after entering actual extra turns; a later
  // legitimate review may alter the scored prefix.
  extra=true;
 }
 return validateTeamFact({extra,maxDeficit});
}
const ru=(n,one,few,many)=>n+' '+((n%100>=11&&n%100<=14)?many:n%10===1?one:n%10>=2&&n%10<=4?few:many);
const scoreText=(s,i)=>s[i]+' : '+s[1-i];
const signed=n=>n>=0?'+'+n:String(n);
const statBlank=()=>({games:0,wins:0,losses:0,draws:0,winRate:null,strongMode:null,modeStats:Object.fromEntries(MODES.map(m=>[m,{success:0,rounds:0}]))});
function strong(stats){
 const entries=MODES.map(id=>({id,name:names[id],...stats[id]})).filter(x=>count(x.rounds)&&count(x.success)&&x.rounds>=10&&x.success<=x.rounds);
 // Compare exact rational proportions, including near Number.MAX_SAFE_INTEGER.
 entries.sort((a,b)=>{const v=BigInt(b.success)*BigInt(a.rounds)-BigInt(a.success)*BigInt(b.rounds);return v>0n?1:v<0n?-1:b.rounds-a.rounds||MODES.indexOf(a.id)-MODES.indexOf(b.id);});
 const best=entries[0];return best?{...best,rate:Math.round(100*best.success/best.rounds)}:null;
}
const outcome=(scores,i)=>scores[i]===scores[1-i]?'draws':scores[i]>scores[1-i]?'wins':'losses';
const teamAPI=()=>typeof module==='object'&&module.exports?require('./team-statistics.js'):root.QuipTeamStatistics;
const mathAPI=()=>typeof module==='object'&&module.exports?require('./tournament-math.js'):root.QuipTournamentMath;
function validateLegacyRow(r,ids){
 if(!r||!count(r.sequence)||!r.sequence||!pair(r.profileIds,pid)||r.profileIds[0]===r.profileIds[1]||r.profileIds.some(id=>!ids.has(id))||!pair(r.scores,count))fail();
 return {sequence:r.sequence,profileIds:r.profileIds.slice(),scores:r.scores.slice()};
}
function duelEvidence(store,ids){
 // Each source covers a chronological suffix/segment of completed matches,
 // not all reservations. Gaps *inside* a segment can be abandoned games.
 // A gap between independently retained historical segments is ambiguous,
 // so streak/revenge reset there unless segment bounds overlap/touch.
 const parts=[(store.achievements?.legacyDuels??[]).map(r=>validateLegacyRow(r,ids)),(store.recent??[]).map(r=>validateLegacyRow(r,ids)),
  (store.achievements?.duels??[]).map(r=>validateDuelFact(r,ids))].filter(x=>x.length).map(x=>x.slice().sort((a,b)=>a.sequence-b.sequence));
 for(const part of parts)if(new Set(part.map(x=>x.sequence)).size!==part.length)fail();
 parts.sort((a,b)=>a[0].sequence-b[0].sequence);
 const seen=new Map(),segments=[];
 for(const rows of parts){
  for(const r of rows){
   if(r.sequence>store.settledThrough)fail();
   const old=seen.get(r.sequence);if(old&&(!same(old.scores,r.scores)||!same(old.profileIds,r.profileIds)))fail();
   if(old&&Object.hasOwn(old,'assigned')&&Object.hasOwn(r,'assigned')&&!same(old,r))fail();
   if(!old||Object.hasOwn(r,'assigned'))seen.set(r.sequence,r);
  }
  const lo=rows[0].sequence,hi=rows.at(-1).sequence,last=segments.at(-1);
  if(last&&lo<=last.hi+1)last.hi=Math.max(last.hi,hi);else segments.push({lo,hi});
 }
 // Explicit first-upgrade legacy snapshot plus permanent v4 receipts has
 // continuous *completed* match coverage, despite abandoned sequence IDs.
 if(store.achievements?.legacyDuels?.length&&store.achievements?.duels?.length&&segments.length>1){
  const firstFact=store.achievements.duels.reduce((min,x)=>Math.min(min,x.sequence),Infinity);
  const lastLegacy=store.achievements.legacyDuels.reduce((max,x)=>Math.max(max,x.sequence),0);
  if(firstFact>lastLegacy)segments.splice(0,segments.length,{lo:segments[0].lo,hi:segments.at(-1).hi});
 }
 return segments.map(({lo,hi})=>[...seen.values()].filter(r=>r.sequence>=lo&&r.sequence<=hi).sort((a,b)=>a.sequence-b.sequence));
}
function tourRows(tournaments,store,ids){
 const math=mathAPI(),seen=new Map();
 for(const t of tournaments){
  if(t?.storeId!==store.storeId)continue;
  if(t.phase&&t.phase!=='completed'||!Array.isArray(t.results)||t.results.length!==3)continue;
  if(typeof t.id!=='string'||!t.id||!Array.isArray(t.players)||t.players.some(p=>!ids.has(typeof p==='string'?p:p?.id)))fail();
  const players=t.players.map(p=>typeof p==='string'?p:p.id);
  const completedAt=t.completedAt??t.updatedAt;
  if(!count(completedAt)||t.ordinal!=null&&(!count(t.ordinal)||!t.ordinal))fail();
  math.validatePlan(players,t.plan);
  if(t.results.some((r,i)=>r.matchIndex!==i))fail();
  const results=t.results.map(r=>({matchIndex:r.matchIndex,scores:r.scores.slice(),winnerSide:r.winnerSide}));
  const ranks=math.standings(players,t.plan,results),canonical={players,plan:t.plan,results,completedAt,ordinal:t.ordinal??null};
  const old=seen.get(t.id);
  if(old){if(!same(old.canonical,canonical))fail();continue;}
  seen.set(t.id,{...canonical,canonical,ranks,id:t.id});
 }
 return [...seen.values()].sort((a,b)=>(a.ordinal??0)-(b.ordinal??0)||a.completedAt-b.completedAt||a.id.localeCompare(b.id,'en'));
}
function evaluate({store,profileId,teamResults=[],teamGames=[],tournaments=[]}={}){
 if(!store||!Array.isArray(store.profiles)||!store.totals||!store.profiles.some(p=>p.id===profileId))fail();
 const ids=new Set(store.profiles.map(p=>p.id)),name=id=>store.profiles.find(p=>p.id===id)?.name||'Напарник';
 const totals=store.totals[profileId];if(!totals)fail();
 const ds=statBlank(),ts=statBlank(),tr={games:0,wins:0,losses:0,draws:0,winRate:null,strongMode:null,soloFirst:0,sharedFirst:0,matchWins:0,pointsDiff:0};
 for(const m of MODES)Object.assign(ts.modeStats[m],{setter:0,guesser:0,setterSuccess:0,guesserSuccess:0});
 for(const k of ['wins','losses','draws']){if(!count(totals[k]))fail();ds[k]=totals[k];}ds.games=totals.matches;
 for(const mode of MODES){const s=totals.modes?.[mode];if(s){if(!count(s.rounds)||!count(s.success)||s.success>s.rounds)fail();ds.modeStats[mode]={rounds:s.rounds,success:s.success};}}
 const values={},details={},sources={},tone={};
 function put(k,v,text,source,playful){if(!count(v))fail();values[k]=v;if(text)details[k]=text;if(source)sources[k]=source;if(playful)tone[k]=playful;}
 function flag(k,yes,text,source,playful){if(yes&&!values[k])put(k,1,text,source,playful);}
 const lifetime='Подтверждённые итоги сохранённых партий.',historical='Подтверждение по доступной истории. Более ранние события могли не сохраняться.',
 since='Считается с обновления: только подтверждённые игровые события.',tourSource='Подтверждённые завершённые турниры. До обновления доступен только последний финал.';
 const policies=new Set();let best=0;
 for(const segment of duelEvidence(store,ids)){
  let streak=0,previous=null;
  for(const d of segment){const i=d.profileIds.indexOf(profileId);if(i<0)continue;const o=outcome(d.scores,i),opp=d.profileIds[1-i];
   if(o==='wins'){
    ++streak;best=Math.max(best,streak);
    flag('photo-finish',d.scores[i]-d.scores[1-i]===1,'Победа '+scoreText(d.scores,i)+'.',historical);
    flag('turnaround',previous?.o==='losses'&&previous?.opp===opp,'Следующая дуэль с '+name(opp)+' выиграна.',historical);
    if(d.awardTo)policies.add(d.awardTo);
    flag('comeback',d.maxDeficit?.[i]>=5,'Отставание '+d.maxDeficit?.[i]+' очков; итог — '+scoreText(d.scores,i)+'.',since);
   }else streak=0;
   flag('clean-sheet',d.assigned?.[i]>=10&&d.success?.[i]===d.assigned[i],d.assigned?.[i]+' из '+d.assigned?.[i]+' своих заданий.',since);
   flag('blitz-full',d.blitzFull?.[i]===true,'Три задания за один таймер.',since);
   previous={o,opp};
  }
 }
 put('first-duel',ds.wins,ds.wins?'Первая победа в дуэли.':'Побед пока нет.',lifetime);
 put('ten-duels',ds.wins,ru(ds.wins,'победа','победы','побед')+' в дуэлях.',lifetime);
 put('three-straight',best,'Лучшая подтверждённая серия — '+ru(best,'победа','победы','побед')+' подряд.',historical);
 put('two-sides',policies.size,'Победные способы: '+policies.size+' из 2.',since);
 flag('even',ds.draws>0,'Ничья в подтверждённой дуэли.',lifetime);
 flag('deciding',(totals.tiebreakWins??0)>0,'Победа в тай-брейке дуэли.',lifetime);
 for(const [a,mode]of [['talk-20','talk'],['mime-20','mime'],['draw-20','draw'],['sing-10','sing'],['yesno-10','yesno'],['secret-10','secret'],['approx-10','approx']]){
  const n=ds.modeStats[mode].success,target=awards.find(x=>x.id===a).target;
  put(a,n,Math.min(n,target)+' из '+target+(n<target?'. Осталось '+(target-n)+'.':'.'),lifetime);
 }
 put('sampler',MODES.filter(m=>ds.modeStats[m].rounds).length,'Режимов с собственными попытками: '+MODES.filter(m=>ds.modeStats[m].rounds).length+' из 8.',lifetime);
 const allProgress=MODES.reduce((n,m)=>n+Math.min(5,ds.modeStats[m].success),0);
 put('all-eight',allProgress,MODES.map(m=>names[m]+' '+Math.min(5,ds.modeStats[m].success)+'/5').join(' · ')+'.',lifetime);
 // Whole ordinary, verified ledger — do not count nested methods, shared
 // approximate prompts, or tournament results as ordinary team games.
 const api=teamAPI();if(!api)fail();
 const ledger=api.forStore(api.merge(teamResults),store),partners=new Map();
 let setterSuccess=0,guesserSuccess=0;
 const supplemental=new Map();
 for(const entry of teamGames){
  const g=entry?.game??entry;
  if(g?.phase!=='results'||g.reviewConfirmed!==true||g.tournamentFinishVersion===1||g.teamFormat?.profileBinding?.storeId!==store.storeId)continue;
  const row=ledger.find(r=>r.id===g.matchId);if(!row)continue;
  const bind=g.teamFormat.profileBinding;
  if(!same(row.profileIds,bind.participants.flat().map(p=>p.id))||!same(row.scores,g.scores))fail();
  const fact=teamFact(g),prior=supplemental.get(row.id);if(prior&&!same(prior,fact))fail();
  // Only provenance-verified current/archived games are provided by the
  // caller; further compare any existing immutable compact result facts.
  if(row.achievementFacts&&!same(validateTeamFact(row.achievementFacts),fact))fail();
  supplemental.set(row.id,fact);
 }
 for(const r of ledger){
  const index=r.profileIds.indexOf(profileId);if(index<0)continue;
  const side=Math.floor(index/2),opp=r.profileIds[index^1],o=outcome(r.scores,side);
  ts.games++;ts[o]++;
  let ownSet=0,ownGuess=0,teamTurns=0,teamGood=0;
  for(const mode of MODES.filter(m=>m!=='approx')){
   const stats=r.modes[index]?.[mode];
   if(stats){ownSet+=stats.setterSuccess;ownGuess+=stats.guesserSuccess;const modeStats=ts.modeStats[mode];
    modeStats.rounds+=stats.setter+stats.guesser;modeStats.success+=stats.setterSuccess+stats.guesserSuccess;for(const k of ['setter','guesser','setterSuccess','guesserSuccess'])modeStats[k]+=stats[k];}
   for(const who of [side*2,side*2+1]){const s=r.modes[who]?.[mode];if(s){teamTurns+=s.setter;teamGood+=s.setterSuccess;}}
  }
  setterSuccess+=ownSet;guesserSuccess+=ownGuess;
  flag('double-duty',ownSet>=2&&ownGuess>=2,'В одной игре: '+ownSet+' успешных загадок и '+ownGuess+' отгадок.',lifetime);
  flag('synced',teamTurns>=6&&teamGood===teamTurns,teamGood+' из '+teamTurns+' ходов пары без ошибок.',lifetime);
  if(o==='wins'){
   partners.set(opp,(partners.get(opp)||0)+1);
   const fact=r.achievementFacts?validateTeamFact(r.achievementFacts):supplemental.get(r.id);
   flag('team-extra',fact?.extra===true,'Победа '+scoreText(r.scores,side)+' после дополнительной пары ходов.',since);
   flag('team-return',fact?.maxDeficit[side]>=4,'Отыграно отставание '+fact?.maxDeficit[side]+' очков. Итог '+scoreText(r.scores,side)+'.',since);
  }
 }
 const bestPartner=[...partners.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
 put('team-start',ts.wins,ts.wins?'Первая победа в паре.':'Побед в паре пока нет.',lifetime);
 put('team-guesser',guesserSuccess,guesserSuccess+' успешных отгадок.',lifetime);
 put('team-setter',setterSuccess,setterSuccess+' успешных загадок.',lifetime);
 put('team-balance',Math.min(10,setterSuccess)+Math.min(10,guesserSuccess),'Загадать: '+Math.min(10,setterSuccess)+'/10 · Отгадать: '+Math.min(10,guesserSuccess)+'/10.',lifetime);
 put('partner-five',bestPartner?.[1]||0,bestPartner?ru(bestPartner[1],'победа','победы','побед')+' в паре с '+name(bestPartner[0])+'.':null,lifetime);
 put('partner-variety',partners.size,'Разных напарников с победами: '+partners.size+'.',lifetime);
 ts.setterSuccess=setterSuccess;ts.guesserSuccess=guesserSuccess;ts.bestPartner=bestPartner?{id:bestPartner[0],name:name(bestPartner[0]),wins:bestPartner[1]}:null;
 let soloStreak=0,bestSoloStreak=0,tourPartners=new Set(),lastTour=null;
 for(const t of tourRows(tournaments,store,ids)){
  if(!t.players.includes(profileId))continue;
  const ranks=t.ranks,row=ranks.find(x=>x.profileId===profileId),leaders=ranks.filter(x=>x.rank===1),solo=row.rank===1&&leaders.length===1;
  tr.games++;tr.matchWins+=row.wins;tr.pointsDiff+=row.diff;
  if(row.rank===1){tr.wins++;if(solo)tr.soloFirst++;else tr.sharedFirst++;}else tr.losses++;
  // Timestamp ties with no distinct ordinal provide no proven ordering.
  if(lastTour&&(!lastTour.ordinal||!t.ordinal||lastTour.ordinal===t.ordinal)&&lastTour.completedAt===t.completedAt)soloStreak=0;
  soloStreak=solo?soloStreak+1:0;bestSoloStreak=Math.max(bestSoloStreak,soloStreak);lastTour=t;
  flag('solo-cup',solo,'Единоличное первое место: '+ru(row.wins,'победа','победы','побед')+', разница '+signed(row.diff)+'.',tourSource);
  const fellow=leaders.filter(x=>x.profileId!==profileId).map(x=>name(x.profileId));
  flag('shared-cup',row.rank===1&&!solo,'Первое место вместе с '+fellow.join(' и ')+'. По '+ru(row.wins,'победа','победы','побед')+', разница '+signed(row.diff)+'.',tourSource);
  flag('perfect-tour',row.wins===3,'Все три партии выиграны.',tourSource);
  flag('points-edge',solo&&ranks.slice(1).some(x=>x.wins===row.wins&&x.diff<row.diff),'Побед столько же, разница очков выше.',tourSource);
  flag('decider-tour',solo&&mathAPI().standings(t.players,t.plan,t.results.slice(0,2)).find(x=>x.profileId===profileId).rank!==1,'После второй встречи — не первый. В финале — единственный победитель.',tourSource);
  flag('tour-close',t.results.every(r=>Math.abs(r.scores[0]-r.scores[1])===1),'Каждая из трёх встреч решилась одним очком.',tourSource);
  flag('positive-tour',row.diff>=5,'Разница очков: '+signed(row.diff)+'.',tourSource);
  for(const r of t.results){const pair=t.plan[r.matchIndex].teams[r.winnerSide];if(pair.includes(profileId))tourPartners.add(pair.find(p=>p!==profileId));}
 }
 put('finish-tour',tr.games,'Завершено турниров: '+tr.games+'.',tourSource);
 put('tour-double',bestSoloStreak,'Лучшая подтверждённая серия — '+ru(bestSoloStreak,'единоличное первое место','единоличных первых места','единоличных первых мест')+' подряд.',tourSource);
 put('tour-mix',tourPartners.size,'Победные партии с '+tourPartners.size+' разными напарниками.',tourSource);
 for(const t of [ds,ts,tr])t.winRate=t.games?Math.round(100*t.wins/t.games):null;ds.strongMode=strong(ds.modeStats);ts.strongMode=strong(ts.modeStats);
 const achievements={};
 for(const a of awards){
  const raw=values[a.id]??0,progress=Math.min(raw,a.target),unlocked=progress===a.target;
  const source=sources[a.id]??(a.group==='tournament'?tourSource:['photo-finish','turnaround','three-straight'].includes(a.id)?historical:a.source==='События'?since:lifetime);
  const detail=details[a.id]??(a.kind==='event'?'Попробовать в следующей партии.':progress+' из '+a.target+'.');
  achievements[a.id]={progress,target:a.target,unlocked,detail,playful:detail,source,raw,kind:a.kind};
 }
 return {stats:{duel:ds,team:ts,tournament:tr},achievements,opened:awards.filter(a=>achievements[a.id].unlocked).length};
}
return Object.freeze({awards:Object.freeze(awards.map(Object.freeze)),groups,rarities,evaluate,duelFact,teamFact,validateDuelFact,validateTeamFact});
});
