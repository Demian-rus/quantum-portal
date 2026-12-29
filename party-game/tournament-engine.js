'use strict';
// Fixed tournament legs require a winner. Historical legs retain their shared
// numerical tie-break; new command matches extend with ordinary paired turns.
const QuipTournamentEngine=(()=>{
 const copy=x=>JSON.parse(JSON.stringify(x));
 const requireValue=(ok,message)=>{if(!ok)throw Error('TOURNAMENT_GAME: '+message);};
 const projectionKey=Symbol('private tournament replay projection');
 const markProjection=p=>{p[projectionKey]=true;};
 const fixed=m=>m?.tournamentFinishVersion===1&&m.finishType==='rounds'&&
  (m.teamPolicyVersion===1&&m.teamFormat?.version===2||m[projectionKey]===true);
 const endOfPair=m=>m.roundIndex>=m.rounds&&m.roundIndex%2===0;
 const endOfAdditionalPair=m=>m.roundIndex>=m.additionalTurnsFrom&&m.roundIndex%2===0;
 const ordinaryComplete=scoreMatchComplete,ordinaryNeeds=scoreNeedsTiebreak,ordinaryCheck=validateTiebreakState;
 scoreMatchComplete=function(m){
  if(QuipTeamsEngine.additionalTurns(m))return endOfAdditionalPair(m)&&m.scores[0]!==m.scores[1];
  if(!fixed(m))return ordinaryComplete(m);
  return endOfPair(m)&&m.scores[0]!==m.scores[1];
 };
 scoreNeedsTiebreak=function(m){
  if(QuipTeamsEngine.additionalTurns(m))return endOfAdditionalPair(m)&&m.scores[0]===m.scores[1];
  if(!fixed(m))return ordinaryNeeds(m);
  return endOfPair(m)&&m.scores[0]===m.scores[1];
 };
 validateTiebreakState=function(m){
  if(QuipTeamsEngine.newTeamPolicy(m)){
   requireValue(!m.tiebreak&&m.phase!=='tiebreak','Числовой тай-брейк недоступен для новых командных игр.');
   return ordinaryCheck(m);
  }
  if(!fixed(m)||!m.tiebreak)return ordinaryCheck(m);
  requireValue(endOfPair(m),'Тай-брейк до конца последней пары ходов.');
  // The legacy validator checks the complete numeric snapshot including parity,
  // attempts, review stage and the unique +1. Replace ONLY its score threshold;
  // the tournament threshold (completed paired turns) was proved just above.
  return ordinaryCheck({...m,finishType:'score',targetScore:0});
 };
 function freezeSettings(raw){
  const n=raw?.rounds??12;
  requireValue(Number.isInteger(n)&&n>=4&&n<=100&&n%4===0,'Длина партии должна быть кратна четырём.');
  const options=QuipTeamsEngine.optionsFor({...raw,rounds:n,finishType:'rounds',modifierSettings:sanitizeModifierSettings(raw?.modifierSettings)});
  requireValue(options.modes.length>0,'Выберите хотя бы один режим');
  const policy=setupSongPolicy(options),pack=pinEditorialSelection(setupCategorySelection(latestContentPackSelection(getContentPack(options.contentPack).id)));
  const frozen={options:copy(options),edition:{contentPack:copy(pack),policy:copy(policy)}};
  validateNewSettings(frozen.options,frozen.edition);return frozen;
 }
 function validateSettings(options,edition){
  QuipTeamsEngine.validateSavedOptions(options);
  requireValue(options?.finishType==='rounds'&&Number.isInteger(options.rounds)&&options.rounds%4===0&&options.rounds>=4&&options.rounds<=100,'Некорректная длина встречи.');
  requireValue(edition&&editorialSelection(edition.contentPack)&&getContentPack(options.contentPack).id===getContentPack(edition.contentPack).id,'Источник не совпадает с закреплённой редакцией.');
  const policy=edition.policy,keys=Object.keys(policy||{}).sort(),song=options.modes.some(m=>m==='secret'||m==='sing');
  requireValue(keys.join('|')===(song?'songLanguagePolicyVersion|songLanguages|taskDifficultyPolicy':'taskDifficultyPolicy'),'Повреждены правила редакции турнира.');
  validateEditorialGame({...policy,contentPack:edition.contentPack});
  if(song){songLanguagePolicy(policy);requireValue(policy.songLanguagePolicyVersion===QUIP_SONG_LANGUAGE_POLICY_VERSION&&JSON.stringify(policy.songLanguages)===JSON.stringify(sanitizeModeSettings(options.modeSettings).sing.songLanguages),'Изменились языки песен.');}
 }
 function validateNewSettings(options,edition){
  requireValue(QuipTeamsEngine.newTeamPolicy(options),'Новые турниры не допускают числовой режим.');
  validateSettings(options,edition);
  const available=checkContentPack(edition.contentPack,{...options,...edition.policy});
  requireValue(available.available,available.problems[0]||'Набор недоступен.');
  return true;
 }
 // Preserve full snapshots in profileBinding, even when the 24-character native
 // scoreboard label uses two shorter names. Never derive identity from a label.
 function labelsFor(teams){
  const trim=(s,n)=>Array.from(s).length<=n?s:Array.from(s).slice(0,n-1).join('')+'.';
  let labels=teams.map(t=>{
   const [a,b]=t.map(p=>p.name),na=Array.from(a).length,nb=Array.from(b).length;
   if(na+nb<=21)return a+' + '+b;
   const la=Math.min(na,Math.max(10,21-nb));return trim(a,la)+' + '+trim(b,21-la);
  });
  if(QuipTeamFormat.nameKey(labels[0])===QuipTeamFormat.nameKey(labels[1]))labels=labels.map((n,i)=>trim(n,20)+' · '+(i+1));
  return labels;
 }
 function bind(players,match,storeId){
  requireValue(Array.isArray(players)&&players.length===4&&players.every(p=>p&&(p.profileId||p.id)&&(!p.storeId||p.storeId===storeId)),'Нужны четыре участника одной базы.');
  const byId=new Map(players.map(p=>[p.profileId||p.id,p]));
  requireValue(byId.size===4&&Array.isArray(match?.teams)&&match.teams.length===2&&match.teams.every(t=>Array.isArray(t)&&t.length===2),'Повреждён состав встречи.');
  const participants=match.teams.map(team=>team.map(id=>{
   const p=byId.get(id);requireValue(p,'Неизвестный участник встречи.');return {id,name:p.name,color:p.color};
  }));
  const binding=QuipTeamStatistics.binding({version:1,storeId,participants});
  return QuipTeamFormat.validate({version:2,format:QuipTeamFormat.FORMAT,id:match.matchId,
   statsPolicy:QuipTeamFormat.PROFILE_STATS_POLICY,profileBinding:binding,opening:match.opening,
   teams:labelsFor(participants).map((name,i)=>({name,members:participants[i].map(p=>p.name)}))});
 }
 function validateLegOptions(g,o){
  for(const k of ['duration','rounds','finishType','targetScore','difficulty','modes','promptTypes','dice','complications','riskRounds','modifierSettings','modifierChance','awardTo','modeCompatibilityVersion','blitzCount'])
   requireValue(JSON.stringify(g[k])===JSON.stringify(o[k]),'Параметр встречи отличается от закреплённых правил: '+k);
  requireValue(getContentPack(o.contentPack).id===getContentPack(g.contentPack).id,'Источник встречи изменился.');
  if(o.modes.some(m=>m==='secret'||m==='sing'))requireValue(JSON.stringify(g.songLanguages)===JSON.stringify(o.modeSettings.sing.songLanguages),'Языки встречи изменились.');
 }
 function validMemoryTransition(before,after){
  if(before.game.taskHistory.partyId!==after.game.taskHistory.partyId)return false;
  const seen=new Set(after.game.taskHistory.seen);
  if(before.game.taskHistory.seen.some(k=>!seen.has(k)))return false;
  const expected=after.game.reviewConfirmed?archiveTaskHistory(before.taskMemory,after.game.taskHistory):before.taskMemory;
  return JSON.stringify(expected)===JSON.stringify(after.taskMemory);
 }
 function result(record,matchIndex){
  QuipTeamsEngine.validateRecord(record);
  const g=record.game;
  requireValue(Number.isInteger(matchIndex)&&matchIndex>=0&&matchIndex<=2&&fixed(g)&&g.phase==='results'&&g.reviewConfirmed===true&&g.scores[0]!==g.scores[1],'Партия ещё не подтверждена.');
  return {matchIndex,scores:g.scores.slice(),winnerSide:g.scores[0]>g.scores[1]?0:1};
 }
 return Object.freeze({freezeSettings,validateSettings,validateNewSettings,validateLegOptions,validMemoryTransition,bind,result,markProjection});
})();
