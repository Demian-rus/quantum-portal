'use strict';
// PLAYER CARDS 02 — demo-only award catalogue and reproducible synthetic match receipts.
// The prototype does not open or modify game storage. All IDs, results and progress below are fictional.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PC02_DATA=api;})(globalThis,function(){
const names={talk:'Слова',mime:'Жесты',draw:'Нарисуй',sing:'Напой',yesno:'Данетки',secret:'Секретка',blitz:'Блиц',approx:'Примерно'};
const MODES=Object.keys(names);
const groups={duel:'Дуэли',modes:'Режимы',team:'2 на 2',tournament:'Турниры'};
const rarities={common:'Обычное',rare:'Редкое',epic:'Эпическое',legendary:'Легендарное'};
const keyIds=['mime-20','partner-five','comeback','solo-cup','shared-cup','clean-sheet'];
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
['all-eight','Восьмигранник','Выполни успешно хотя бы по пять заданий в каждом из восьми режимов.','legendary','modes','Итоги',8,'counter','Восьмигранный кристалл'],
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
const groupList=Object.entries(groups).map(([id,name])=>({id,name})),rarityList=Object.entries(rarities).map(([id,name])=>({id,name}));
const BASE={talk:1,mime:2,draw:2,sing:2,yesno:2,secret:2,blitz:2,approx:1};
const mk=(mode='talk',success=true,extra={})=>({mode,success,...extra,...(mode==='blitz'?{blitzCorrect:success?3:2,blitzRequired:3}:{}),...(mode==='secret'?{methodId:'mime'}:{})});
function times(n,cb){return Array.from({length:n},(_,i)=>typeof cb==='function'?cb(i):cb);}
function ptsSide(side){return side.reduce((n,x)=>n+(x.success?BASE[x.mode]:0),0);}
function pointsTurns(total,n){if(total<0||total>2*n)throw Error('fixture score not reachable '+total+'/'+n);const twos=Math.floor(total/2),one=total%2;return times(n,i=>i<twos?mk('mime'):i===twos&&one?mk('talk'):mk('talk',false));}
function mixedDuel(id,p,q,a,b,opts={}){
 if(a.length!==b.length)throw Error('fixture duel roles must alternate');
 const history=[];for(let i=0;i<a.length;i++)history.push({...a[i],setter:0},{...b[i],setter:1});
 return {id,format:'duel',players:[p,q],history,awardTo:opts.awardTo||'setter',confirmed:opts.confirmed!==false,tiebreakWinner:opts.tiebreakWinner??null,finishType:opts.finishType||'rounds',targetScore:opts.targetScore??15};
}
function team(id,p,q,r,s,a,b,opts={}){
 if(a.length!==b.length)throw Error('fixture team roles must alternate');
 const history=[];for(let i=0;i<a.length;i++)history.push({...a[i],side:0,setter:i%2},{...b[i],side:1,setter:i%2});
 return {id,format:'team',teams:[[p,q],[r,s]],history,confirmed:opts.confirmed!==false,extraFrom:opts.extraFrom??null,legacyNumericTie:opts.legacyNumericTie===true,finishType:opts.finishType||'rounds',targetScore:opts.targetScore??15};
}
function sumMatch(m){
 const scores=[0,0],maxDeficit=[0,0],deficitAt=[null,null],beforeExtra=null;
 const turns=m.history||[];
 for(let i=0;i<turns.length;i++){
  const t=turns[i];
  if(t.mode==='approx'){for(const v of (t.recipients||[]))scores[v]+=1;}
  else if(t.success){const side=m.format==='team'?t.side:m.awardTo==='guesser'?1-t.setter:t.setter;scores[side]+=BASE[t.mode];}
  if((i+1)%2===0){for(let j=0;j<2;j++){const d=scores[1-j]-scores[j];if(d>maxDeficit[j]){maxDeficit[j]=d;deficitAt[j]=scores.slice();}}}
 }
 const beforeTie=scores.slice();
 if(m.format==='duel'&&m.tiebreakWinner!==null&&m.tiebreakWinner!==undefined&&m.finishType==='score'&&scores[0]===scores[1]&&scores[0]>=m.targetScore)scores[m.tiebreakWinner]++;
 return {scores,beforeTie,maxDeficit,deficitAt};
}
function makePlan(ids,tag){return [
 {matchId:tag+'-match-00000001',teams:[[ids[0],ids[1]],[ids[2],ids[3]]],opening:{teamIndex:0,setterPlayerIndices:[0,0]}},
 {matchId:tag+'-match-00000002',teams:[[ids[0],ids[2]],[ids[1],ids[3]]],opening:{teamIndex:1,setterPlayerIndices:[1,0]}},
 {matchId:tag+'-match-00000003',teams:[[ids[0],ids[3]],[ids[1],ids[2]]],opening:{teamIndex:0,setterPlayerIndices:[1,0]}}];}
function tournament(id,players,scores,opts={}){
 const plan=makePlan(players,id),rounds=opts.rounds||12;if(scores.some(s=>s[0]===s[1]||s.some(x=>x<0||x>rounds/2)))throw Error('fixture tournament not attainable');
 const results=scores.map((s,i)=>({matchIndex:i,matchId:plan[i].matchId,scores:s.slice(),winnerSide:s[0]>s[1]?0:1}));
 return {id,format:'tournament',players,plan,results,rounds,confirmed:opts.confirmed!==false};
}
// Same rank algorithm as v133; each fixture and every prefix cross-checked against the production QuipTournamentMath in tests.
function standings(players,plan,results){
 const out=players.map(profileId=>({profileId,wins:0,losses:0,pointsFor:0,pointsAgainst:0,diff:0,rank:0}));
 for(const r of results)for(let side=0;side<2;side++)for(const p of plan[r.matchIndex].teams[side]){
  const row=out.find(x=>x.profileId===p);row[side===r.winnerSide?'wins':'losses']++;row.pointsFor+=r.scores[side];row.pointsAgainst+=r.scores[1-side];row.diff=row.pointsFor-row.pointsAgainst;
 }
 out.sort((a,b)=>b.wins-a.wins||b.diff-a.diff);out.forEach((v,i)=>{const prev=out[i-1];v.rank=prev&&prev.wins===v.wins&&prev.diff===v.diff?prev.rank:i+1;});return out;
}
const groupsOf=records=>({duel:records.filter(r=>r.format==='duel'),team:records.filter(r=>r.format==='team'),tournament:records.filter(r=>r.format==='tournament')});
function outcome(scores,i){return scores[i]>scores[1-i]?'wins':scores[i]<scores[1-i]?'losses':'draws';}
function statBlank(){return {games:0,wins:0,losses:0,draws:0,winRate:null,strongMode:null,modeStats:Object.fromEntries(MODES.map(m=>[m,{success:0,rounds:0}]))};}
function strong(stats){return MODES.map(id=>({id,name:names[id],...stats[id]})).filter(x=>x.rounds>=10).sort((a,b)=>b.success/b.rounds-a.success/a.rounds||b.rounds-a.rounds||MODES.indexOf(a.id)-MODES.indexOf(b.id)).map(x=>({...x,rate:Math.round(100*x.success/x.rounds)}))[0]||null;}
const scoreText=(s,i)=>s[i]+' : '+s[1-i];
const ru=(n,one,few,many)=>n+' '+((n%100>=11&&n%100<=14)?many:n%10===1?one:n%10>=2&&n%10<=4?few:many);
function evaluate(id,records,displayNames={}){
 // Confirmation-only ledger, stable IDs. Conflicting repeats are rejected rather than overwritten.
 const seen=new Map(),included=[];
 for(const m of records){if(!m.confirmed)continue;const prior=seen.get(m.id);if(prior){if(JSON.stringify(prior)!==JSON.stringify(m))throw Error('conflicting confirmed receipt '+m.id);continue;}seen.set(m.id,m);included.push(m);}
 const all=groupsOf(included),ds=statBlank(),ts=statBlank(),tr={games:0,wins:0,losses:0,draws:0,winRate:null,strongMode:null,soloFirst:0,sharedFirst:0,matchWins:0,pointsDiff:0};
 const values={},evidence={},tone={},name=p=>displayNames[p]||p;
 const put=(key,v,e,p)=>{values[key]=v;if(e)evidence[key]=e;if(p)tone[key]=p;};
 const flag=(key,condition,e,p)=>{if(condition&&!values[key])put(key,1,e,p);};
 let streak=0,maxStreak=0,previous=null,policies=new Set();
 for(const d of all.duel){
  const i=d.players.indexOf(id);if(i<0)continue;const opp=d.players[1-i],s=sumMatch(d),o=outcome(s.scores,i);ds.games++;ds[o]++;let own=[];
  for(const t of d.history){
   if(t.mode==='approx'){const success=(t.recipients||[]).includes(i);ds.modeStats.approx.rounds++;ds.modeStats.approx.success+=Number(success);own.push(success);}
   else if(t.setter===i){const success=Boolean(t.success);ds.modeStats[t.mode].rounds++;ds.modeStats[t.mode].success+=Number(success);own.push(success);flag('blitz-full',t.mode==='blitz'&&success&&t.blitzCorrect===3&&t.blitzRequired===3,'Три задания за один таймер.');}
  }
  flag('even',o==='draws','Ничья '+scoreText(s.scores,i)+'.');
  flag('clean-sheet',own.length>=10&&own.every(Boolean),own.length+' из '+own.length+' своих заданий.','Без ошибок: '+own.length+' из '+own.length+'.');
  if(o==='wins'){
   streak++;maxStreak=Math.max(streak,maxStreak);policies.add(d.awardTo);
   flag('photo-finish',s.scores[i]-s.scores[1-i]===1,'Победа '+scoreText(s.scores,i)+'.');
   const down=s.deficitAt[i];flag('comeback',s.maxDeficit[i]>=5,down?'Было '+scoreText(down,i)+'. Итог — '+scoreText(s.scores,i)+'.':'',down?'Отставание '+s.maxDeficit[i]+' очков? Ещё не финал. Победа '+scoreText(s.scores,i)+'.':'');
   flag('turnaround',previous?.o==='losses'&&previous?.opp===opp,'Следующая дуэль с '+name(opp)+' выиграна.');
   flag('deciding',d.tiebreakWinner===i&&s.beforeTie[0]===s.beforeTie[1]&&s.beforeTie[0]>=d.targetScore&&d.finishType==='score','Решающая точка: '+scoreText(s.scores,i)+'.');
  }else streak=0;
  previous={o,opp};
 }
 put('first-duel',ds.wins,ds.wins?'Первая победа в дуэли.':'Побед пока нет.');put('ten-duels',ds.wins,ru(ds.wins,'победа','победы','побед')+' в дуэлях.');put('three-straight',maxStreak,'Лучшая серия — '+ru(maxStreak,'победа','победы','побед')+' подряд.');put('two-sides',policies.size,'Победные способы: '+policies.size+' из 2.');
 for(const [a,mode]of [['talk-20','talk'],['mime-20','mime'],['draw-20','draw'],['sing-10','sing'],['yesno-10','yesno'],['secret-10','secret'],['approx-10','approx']]){
  const n=ds.modeStats[mode].success,target=awards.find(x=>x.id===a).target;
  put(a,n,n+' из '+target+(n<target?'. Осталось '+(target-n)+'.':'.'),mode==='mime'&&n<target?'Ещё '+(target-n)+' отгадки без единого слова.':undefined);
 }
 put('sampler',MODES.filter(m=>ds.modeStats[m].rounds>0).length);
 put('all-eight',MODES.filter(m=>ds.modeStats[m].success>=5).length,'Режимов с пятью успехами: '+MODES.filter(m=>ds.modeStats[m].success>=5).length+' из 8.');
 let setterSuccess=0,guesserSuccess=0,partners=new Map();
 for(const d of all.team){
  const side=d.teams.findIndex(x=>x.includes(id));if(side<0)continue;const member=d.teams[side].indexOf(id),partner=d.teams[side][1-member],s=sumMatch(d),o=outcome(s.scores,side);
  ts.games++;ts[o]++;
  let ownSet=0,ownGuess=0,teamTurns=0,teamGood=0;
  for(const t of d.history){if(t.mode==='approx'||t.side!==side)continue;teamTurns++;teamGood+=Number(t.success);const a=t.setter===member;const mode=ts.modeStats[t.mode];mode.rounds++;mode.success+=Number(t.success);if(a)ownSet+=Number(t.success);else ownGuess+=Number(t.success);}
  setterSuccess+=ownSet;guesserSuccess+=ownGuess;
  flag('double-duty',ownSet>=2&&ownGuess>=2,'В одной игре: '+ownSet+' успешных загадок и '+ownGuess+' отгадок.');
  flag('synced',teamTurns>=6&&teamGood===teamTurns,teamGood+' из '+teamTurns+' ходов пары без ошибок.');
  if(o==='wins'){
   partners.set(partner,(partners.get(partner)||0)+1);
   const from=d.extraFrom;let validExtra=false;if(Number.isInteger(from)&&from>=2&&from%2===0&&d.history.length>=from+2&&!d.legacyNumericTie&&d.finishType==='score'){
    const prefix=sumMatch({...d,history:d.history.slice(0,from)}).scores;validExtra=prefix[0]===prefix[1]&&prefix[0]>=d.targetScore;
   }
   flag('team-extra',validExtra,'Победа '+scoreText(s.scores,side)+' после дополнительной пары ходов.');
   flag('team-return',s.maxDeficit[side]>=4,'Отыграно отставание '+s.maxDeficit[side]+' очка. Итог '+scoreText(s.scores,side)+'.');
  }
 }
 const bestPartner=[...partners.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
 put('team-start',ts.wins,ts.wins?'Первая победа в паре.':'Побед в паре пока нет.');put('team-guesser',guesserSuccess,guesserSuccess+' успешных отгадок.');put('team-setter',setterSuccess,setterSuccess+' успешных загадок.');put('team-balance',Math.min(10,setterSuccess)+Math.min(10,guesserSuccess),'Загадать: '+Math.min(10,setterSuccess)+'/10 · Отгадать: '+Math.min(10,guesserSuccess)+'/10.');
 put('partner-five',bestPartner?.[1]||0,bestPartner?bestPartner[1]===5?'Пятая победа в паре с '+name(bestPartner[0])+'.':ru(bestPartner[1],'победа','победы','побед')+' в паре с '+name(bestPartner[0])+'.':undefined,bestPartner?name(id)+' + '+name(bestPartner[0])+'. '+(bestPartner[1]===5?'Пять побед':ru(bestPartner[1],'победа','победы','побед'))+' на двоих.':undefined);
 put('partner-variety',partners.size,'Разных напарников с победами: '+partners.size+'.');
 ts.setterSuccess=setterSuccess;ts.guesserSuccess=guesserSuccess;ts.bestPartner=bestPartner?{id:bestPartner[0],name:name(bestPartner[0]),wins:bestPartner[1]}:null;
 let soloStreak=0,bestSoloStreak=0,tourPartners=new Set();
 for(const t of all.tournament){
  if(!t.players.includes(id)||t.results.length!==3)continue;
  const ranks=standings(t.players,t.plan,t.results),row=ranks.find(x=>x.profileId===id),leaders=ranks.filter(x=>x.rank===1),solo=row.rank===1&&leaders.length===1;
  tr.games++;tr.matchWins+=row.wins;tr.pointsDiff+=row.diff;if(row.rank===1){tr.wins++;if(solo)tr.soloFirst++;else tr.sharedFirst++;}else tr.losses++;
  soloStreak=solo?soloStreak+1:0;bestSoloStreak=Math.max(bestSoloStreak,soloStreak);
  flag('solo-cup',solo,'Единоличное первое место: '+ru(row.wins,'победа','победы','побед')+', разница '+(row.diff>=0?'+':'')+row.diff+'.','Один кубок, одно первое место. '+ru(row.wins,'победа','победы','побед')+', '+(row.diff>=0?'+':'')+row.diff+'.');
  const fellow=leaders.filter(x=>x.profileId!==id).map(x=>name(x.profileId));
  flag('shared-cup',row.rank===1&&!solo,'Первое место вместе с '+fellow.join(' и ')+'. По '+ru(row.wins,'победа','победы','побед')+', разница '+(row.diff>=0?'+':'')+row.diff+'.',leaders.length===2?'Один пьедестал на двоих. Даже разница совпала.':'Один пьедестал на троих. Разница совпала.');
  flag('perfect-tour',row.wins===3,'Все три партии выиграны.');
  flag('points-edge',solo&&ranks.slice(1).some(x=>x.wins===row.wins&&x.diff<row.diff),'Побед столько же, разница очков выше.');
  flag('decider-tour',solo&&standings(t.players,t.plan,t.results.slice(0,2)).find(x=>x.profileId===id).rank!==1,'После второй встречи — не первый. В финале — единственный победитель.');
  flag('tour-close',t.results.every(r=>Math.abs(r.scores[0]-r.scores[1])===1),'Каждая из трёх встреч решилась одним очком.');
  flag('positive-tour',row.diff>=5,'Разница очков: +'+row.diff+'.');
  for(const r of t.results){const pair=t.plan[r.matchIndex].teams[r.winnerSide];if(pair.includes(id))tourPartners.add(pair.find(p=>p!==id));}
 }
 put('finish-tour',tr.games,'Завершено турниров: '+tr.games+'.');put('tour-double',bestSoloStreak,'Лучшая серия — '+ru(bestSoloStreak,'единоличное первое место','единоличных первых места','единоличных первых мест')+' подряд.');put('tour-mix',tourPartners.size,'Победные партии с '+tourPartners.size+' разными напарниками.');
 for(const t of [ds,ts,tr])t.winRate=t.games?Math.round(t.wins/t.games*100):null;ds.strongMode=strong(ds.modeStats);ts.strongMode=strong(ts.modeStats);
 const achievements={};
 for(const a of awards){const raw=values[a.id]||0,v=Math.min(a.target,raw),unlocked=v===a.target;
  const detail=evidence[a.id]||(a.kind==='event'?'Попробовать в следующей партии.':v+' из '+a.target+'.');
  const playful=tone[a.id]||(a.kind==='event'?(unlocked?'Получено в подтверждённой партии.':'Попробуй в одной из следующих партий.'):(v<a.target?'До цели '+(a.target-v)+'.':detail));
  achievements[a.id]={progress:v,target:a.target,unlocked,detail,playful,source:a.explain,raw,kind:a.kind};
 }
 return {stats:{duel:ds,team:ts,tournament:tr},achievements};
}
const registry=[
 {id:'ds',name:'ДС',color:'#87e9e2',colorName:'cyan'},
 {id:'pa',name:'ПА',color:'#ff9c9b',colorName:'coral'},
 {id:'new',name:'Новый игрок',color:'#af9dff',colorName:'violet'},
 {id:'all',name:'Весь КВИП',color:'#f9cd7e',colorName:'yellow'},
 {id:'long',name:'Очень длинное имя игрока',color:'#9db6ff',colorName:'blue'},
 {id:'same-a',name:'Александр',color:'#f5a3d8',colorName:'pink',number:1},
 {id:'same-b',name:'Александр',color:'#f5a3d8',colorName:'pink',number:2},
 {id:'ik',name:'ИК',color:'#8be5aa',colorName:'green'},
 {id:'vm',name:'ВМ',color:'#9db6ff',colorName:'blue'}
];
const lookup=Object.fromEntries(registry.map(p=>[p.id,p.name]));
const records=[];
let mimeIndex=0;
const resultsDS=['losses','wins','wins','losses','wins','draws','wins','losses','wins','wins','losses','wins','draws','wins','losses','wins','losses','wins'];
for(let i=0;i<resultsDS.length;i++){
 const a=[mk('mime',mimeIndex++<16)];if(i<2)a.push(mk('mime',mimeIndex++<16));
 while(a.length<5)a.push(mk('talk',a.length%2===0));
 a.push(mk(i===4?'sing':i===8?'yesno':'draw',i%3===0));
 const s=ptsSide(a),o=resultsDS[i],other=o==='wins'?s-(i===1?1:2):o==='losses'?s+2:s;
 records.push(mixedDuel('ds-duel-'+i,'ds','ds-rival-'+i,a,pointsTurns(other,a.length)));
}
// Five confirmed wins together, followed by two losses together. Nobody gets duplicate IDs.
for(let i=0;i<7;i++){
 const won=i<5,a=times(6,j=>mk('talk',j!==(i%6))),b=times(6,j=>mk('talk',won?j<3:true));
 records.push(team('ds-pa-team-'+i,'ds','pa','ik','vm',a,b));
}
// Actual three partitions and attainable talk scores; DS and IK share first (two wins, +3).
records.push(tournament('ds-tour-001',['ds','ik','vm','ds-rival-1'],[[6,3],[6,5],[5,6]]));
// Complete fixture receipts. All participants distinct; chronology is array order.
function buildComplete(p,tag){
 const z=tag+'-rival',out=[];let serial=0;
 const duel=(a,b,opts={},other=z)=>out.push(mixedDuel(tag+'-duel-'+serial++,p,other,a,b,opts));
 const T=(n,k,mode='talk')=>times(n,i=>mk(mode,i<k));
 duel(T(6,1),T(6,4));duel(T(6,5),T(6,4)); // loss, revenge, narrow victory
 // 4:9 after nine full pairs; exactly 15:13 at 40 turns.
 duel([...T(9,4),...T(11,11)],[...T(9,9),...T(11,4)]);
 duel(T(10,10),T(10,7)); // no errors
 duel(T(15,15),T(15,15),{tiebreakWinner:0,finishType:'score',targetScore:15});
 duel(T(6,1),T(6,5),{awardTo:'guesser'}); // wins despite own turn outcomes
 duel(T(6,4),T(6,4)); // fixed-length draw
 for(const [mode,count] of [['talk',20],['mime',20],['draw',20],['sing',10],['yesno',10],['secret',10],['blitz',5]])duel(T(count,count,mode),T(count,Math.floor(count/2),mode));
 // Shared numeric question: both participants are assigned regardless of setter.
 const approx=times(5,()=>mk('approx',true,{recipients:[0]}));
 duel(approx,approx);
 for(let i=0;i<7;i++)duel(T(6,4),T(6,2),{},tag+'-other-'+i);
 const partner=tag+'-partner';let ti=0;
 const Te=(partnerId,a,b,opts={})=>out.push(team(tag+'-team-'+ti++,p,partnerId,tag+'-rival-A',tag+'-rival-B',a,b,opts));
 for(let i=0;i<5;i++)Te(partner,T(12,10),T(12,5));
 Te(partner,T(6,6),T(6,2)); // full sync
 Te(tag+'-partner-2',T(6,5),T(6,3));Te(tag+'-partner-3',T(6,5),T(6,3));
 Te(partner,[...T(15,15),mk('talk')],[...T(15,15),mk('talk',false)],{finishType:'score',extraFrom:30,targetScore:15});
 Te(partner,[...T(5,0),...T(7,7)],[...T(5,4),...T(7,1)]); // 0:4 → 7:5
 const a=[p,tag+'-tour-a',tag+'-tour-b',tag+'-tour-c'],b=[p,tag+'-tour-d',tag+'-tour-e',tag+'-tour-f'];
 out.push(tournament(tag+'-tour-shared',a,[[6,3],[6,5],[5,6]]));
 out.push(tournament(tag+'-tour-edge',a,[[0,1],[2,0],[2,0]]));
 out.push(tournament(tag+'-tour-perfect',a,[[1,0],[1,0],[1,0]]));
 out.push(tournament(tag+'-tour-positive',b,[[1,0],[5,0],[2,0]]));
 return out;
}
records.push(...buildComplete('all','complete'));
const paAll=buildComplete('pa','pa-extra');
// Large but partial: omit difficult specific achievements, retain ordinary joint wins supplied above.
records.push(...paAll.filter(r=>r.format==='duel'?!/-duel-(?:2|3|4|5|12|13)$/.test(r.id):r.format==='team'?!/-team-(?:8|9)$/.test(r.id):r.id.includes('shared')||r.id.includes('perfect')));
// Long and same-name identities have distinct actual receipts and pin/title state. None reuses another profile ID.
records.push(mixedDuel('long-duel-0001','long','long-opponent',times(6,i=>mk('talk',i<4)),times(6,i=>mk('talk',i<3))));
records.push(mixedDuel('same-a-duel-0001','same-a','same-b',times(6,i=>mk('talk',i<5)),times(6,i=>mk('talk',i<2))));
const preferred={
 ds:['partner-five','shared-cup','ten-duels'],
 pa:['partner-five','perfect-tour','draw-20'],
 all:['clean-sheet','comeback','solo-cup'],
 long:['first-duel'],
 'same-a':['first-duel']
};
const profileData=registry.filter(p=>!['ik','vm'].includes(p.id)).map(p=>{
 const projected=evaluate(p.id,records,lookup);
 const pins=(preferred[p.id]||[]).filter(a=>projected.achievements[a].unlocked).slice(0,3);
 return {...p,...projected,pins,title:pins[0]||null,opened:awards.filter(a=>projected.achievements[a.id].unlocked).length};
});
const profiles=profileData;
return {awards,profiles,groups,rarities,groupList,rarityList,keyIds,fixtures:records,names:lookup,evaluate,standings,makePlan,mixedDuel,team,tournament,sumMatch,mk,pointsTurns,BASE,MODES,buildComplete};
});
