'use strict';
// Existing selection functions; state, registries and helpers stay in their current scripts.

function pickMode(level) {
  const allowed=MODE_LIST.filter(m=>game.modes.includes(m.id)&&modeAwardAvailability(m.id,game).available);
  if(!allowed.length)throw Error('Не выбрано ни одного режима');
  if(game.modePlannerVersion!=null){
    validateModePlan(game.modePlannerVersion,game.modePlannerState);
    // Pools were validated at newGame; the saved selection is immutable.
    const pack=getContentPack(game.contentPack);
    const allowedModes=editorialSelection(game.contentPack)?QUIP_EDITORIAL_EDITION.catalogs[pack.id].allowedModes:pack.allowedModes;
    const modes=allowed.filter(m=>!allowedModes||allowedModes.includes(m.id)).map(m=>m.id);
    const planned=planMode(game.modePlannerState,{modes,rewards:modeOpportunityRewards(game,modes,level),
      recipientIndex:awardTeamIndex(),pairStart:game.roundIndex%2===0});
    game.modePlannerState=planned.state;
    return getMode(planned.modeId);
  }
  const recent=game.modeHistory.slice(-Math.min(2,allowed.length-1));
  const candidates=allowed.filter(mode=>!recent.includes(mode.id));
  return randomOne(candidates.length?candidates:allowed);
}

function chooseDifficulty() {
  if(game.plannerVersion==null)
    return game.difficulty==='mixed'?randomOne(['easy','medium','hard']):game.difficulty;
  validateRoundPlan(game.plannerVersion,game.plannerState);
  const planned=planRoundDifficulty(game.plannerState,game.roundIndex,game.difficulty);
  game.plannerState=planned.state;
  return planned.difficulty;
}

// New rules give Blitz every single-word card across easy, medium and hard.
 // Calling the ordinary 'words' selector also removes the former 12-character cap.
function blitzFullWordPool(selection){
 return PARTY_CARD_LEVELS.flatMap(tier=>getPackCardPool(selection,'words',tier,['word']));
}
function getPromptPool(kind,level,modeId=game?.current?.modeId??({words:'talk',songs:'sing',people:'yesno',blitz:'blitz'}[kind]),methodId=game?.current?.methodId??null){
  if(editorialSelection(game?.contentPack))return [...new Set(editorialPool(game,modeId,level,modeId==='secret'?methodId:null).map(card=>card.text))];
  let cards=kind==='blitz'&&game&&ruleSetForGame(game).version>=6?blitzFullWordPool(game.contentPack):
    game?.contentPack?getPackCardPool(game.contentPack,kind,level,game.promptTypes):
    getPackCardPool({id:'general',version:1},kind,level,game?.promptTypes);
  if(kind==='songs')cards=filterSongLanguagePool(cards,game,modeId);
  return [...new Set(cards.map(card=>card.text))];
}

function archiveCurrentTaskHistory(){
 if(game?.taskHistoryVersion===QUIP_TASK_HISTORY_VERSION&&taskMemory)taskMemory=archiveTaskHistory(taskMemory,game.taskHistory);
}

function chooseRememberedTask(pool,excluded=[]){
 const excludedText=new Set(excluded.map(normalizeTaskText));
 const excludedKeys=[...excludedText].map(key=>'prompt:text:'+key);
 // For non-catalog inputs even an empty exclusion set keeps the original accessor reads.
 for(const row of pool){
  const cached=immutableSelectionParts(row);
  if(excludedText.has(cached?cached.normalizedText:normalizeTaskText(row.question??row.text)))excludedKeys.push(...(cached?cached.keys:taskRecordKeys(row)));
 }
 const selected=selectHistoryRecord(pool,game.taskHistory,taskMemory,{excludedKeys});
 game.taskHistory=selected.history;return selected.record;
}

function rememberLegacyWordUse(kind,level,word,modeId=game?.current?.modeId??({words:'talk',songs:'sing',people:'yesno',blitz:'blitz'}[kind]),methodId=game?.current?.methodId??null){
 if(editorialSelection(game?.contentPack))return; // taskHistory owns repeats across modes and levels.
 const key=(kind==='blitz'&&game&&ruleSetForGame(game).version>=6?'all':kind==='blitz'?'easy':level)+':'+kind+':'+(game.promptTypes||[]).join(',');
 const pool=getPromptPool(kind,level,modeId),used=game.used[key]||[];
 const next=pool.every(text=>used.includes(text))?[]:used.slice();
 if(!next.includes(word))next.push(word);game.used[key]=next;
}

function pullWord(kind, level=chooseDifficulty(),excluded=[],modeId=game?.current?.modeId??({words:'talk',songs:'sing',people:'yesno',blitz:'blitz'}[kind]),identity=null,methodId=game?.current?.methodId??null) {
  if(identity)identity.cardId=null;
  if(editorialSelection(game?.contentPack)){
    const selected=chooseRememberedTask(editorialPool(game,modeId,level,modeId==='secret'?methodId:null),excluded);
    if(identity)identity.cardId=selected.id;return selected.text;
  }
  if(game.taskHistoryVersion!=null){
    let pool=kind==='blitz'&&ruleSetForGame(game).version>=6?blitzFullWordPool(game.contentPack):
      game.contentPack?getPackCardPool(game.contentPack,kind,level,game.promptTypes):getCardPool(kind,level,game.promptTypes);
    if(kind==='songs')pool=filterSongLanguagePool(pool,game,modeId);
    const selected=chooseRememberedTask(pool,excluded);if(identity)identity.cardId=selected.id;rememberLegacyWordUse(kind,level,selected.text,modeId);return selected.text;
  }
  const pool=getPromptPool(kind,level,modeId).filter(word=>!excluded.includes(word));
  if(!pool?.length)throw Error('Нет слов для выбранных настроек');
  // Blitz uses the same easy-word pool at every difficulty: avoid repeats across levels.
  const key=(kind==='blitz'&&game&&ruleSetForGame(game).version>=6?'all':kind==='blitz'?'easy':level)+':'+kind+':'+(game.promptTypes||[]).join(',');
  let used=game.used[key]||[];
  let free=pool.filter(word=>!used.includes(word));
  if(!free.length){used=[];free=pool.slice();}
  const word=randomOne(free);
  used.push(word);game.used[key]=used;
  return word;
}

function pullApproxQuestion(level,excludedIds=[]){
 const pool=(editorialSelection(game.contentPack)?editorialPool(game,'approx',level):getPackQuestionPool(game.contentPack,level)).filter(q=>!excludedIds.includes(q.id));
 if(game.taskHistoryVersion!=null){const question=chooseRememberedTask(pool);const key='approx:'+level,used=game.used[key]||[];game.used[key]=(pool.every(row=>used.includes(row.id))?[]:used).concat(question.id);return {...question,categories:question.categories.slice()};}
 if(!pool.length)throw Error('Нет числовых вопросов для выбранных настроек');
 const key='approx:'+level;
 let used=game.used[key]||[],free=pool.filter(question=>!used.includes(question.id));
 if(!free.length){used=[];free=pool;}
 const question=randomOne(free);used.push(question.id);game.used[key]=used;
 return {...question,categories:question.categories.slice()};
}

function rollOutcome() {
  // Historical saves keep mode-before-difficulty RNG order exactly as before.
  const plannedLevel=game.modePlannerVersion==null?null:chooseDifficulty();
  const mode=pickMode(plannedLevel),config=modeConfigForGame(game,mode.id);
  game.modeHistory.push(mode.id);
  let actualMode=mode;
  const level=plannedLevel??chooseDifficulty();
  if(mode.id==='secret'){
    actualMode=getMode(randomOne(game.modifierSelectionVersion>=2?v2SecretMethods(game.contentPack,game,level):secretMethodsForPack(game.contentPack,game,QUIP_CONTENT_PACKS,game.songLanguagePolicyVersion===2?level:null)));
  }
  const v3=game.modifierSelectionVersion===3;
  let selection=!v3&&game.modifierSelectionVersion!==2&&config.usesModifiers?choosePartyModifier(game,{modeId:mode.id,methodId:actualMode.id,
    difficulty:level,complications:game.complications}):null;
  const question=config.cardType==='number'?pullApproxQuestion(level):null;
  // V2 applies the pinned language snapshot to every singing method; V1 keeps Secret historical.
  const identity={cardId:null};
  const word=question?question.question:pullWord(mode.id==='blitz'?'blitz':actualMode.kind,level,[],mode.id,identity,actualMode.id);
  const blitzWords=mode.id==='blitz'?[word]:null;
  const blitzCardIds=blitzWords?[identity.cardId]:null;
  if(blitzWords)while(blitzWords.length<config.blitzWordsCount){
    const picked={cardId:null};blitzWords.push(pullWord('blitz',level,blitzWords,'blitz',picked));blitzCardIds.push(picked.cardId);
  }
  if(config.usesModifiers&&(game.modifierSelectionVersion===2||v3&&gameplayModifiersEnabled(game))){
    const pool=(editorialSelection(game.contentPack)?editorialPool(game,mode.id,level,mode.id==='secret'?actualMode.id:null):mode.id==='blitz'&&ruleSetForGame(game).version>=6?
      blitzFullWordPool(game.contentPack):getPackCardPool(game.contentPack,actualMode.kind,level,game.promptTypes));
    const card=pool.find(row=>v3&&identity.cardId?row.id===identity.cardId:row.text===word);
    const blitzCards=v3&&blitzCardIds?blitzCardIds.map(id=>pool.find(row=>row.id===id)):[];
    selection=choosePartyModifier(game,{modeId:mode.id,methodId:actualMode.id,difficulty:level,complications:game.complications,card,blitzCards,memory:taskMemory});
  }
  const modifier=selection?.modifier||null;
  if(selection&&game.modifierSelectionVersion!=null)game.modifierRecent=selection.recent;
  if(selection?.taskHistory)game.taskHistory=selection.taskHistory;
  return {
    modeId:mode.id,methodId:actualMode.id,word,cardId:question?.id??identity.cardId,...(question?{question}:{}),complication:modifier?.text||'',
    ...(v3?{conditions:selection?.conditions??[],ruleBriefed:false}:{}),
    complicationId:modifier?.id||null,modifierVersion:game.modifierCatalogVersion??QUIP_MODIFIER_VERSION,difficulty:level,
    basePoints:rewardForRound(game,mode.id,level),
    modifierPoints:ruleSetForGame(game).version>=4&&modifier?config.modifierBonus:0,
    points:rewardForRound(game,mode.id,level,!!modifier),usesTimer:config.usesTimer,
    blitzRequired:config.blitzWordsCount,seconds:durationForMode(mode.id,actualMode.id,game.duration),
    risk:selectRoundRisk(game,mode.id),
    blitzWords,blitzCardIds,
    blitzIndex:0,blitzCorrect:0,
    blitzQueue:mode.id==='blitz'?Array.from({length:config.blitzWordsCount},(_,i)=>i):null,
    visible:false,paused:false,remainingMs:null,deadline:null,autoStartAt:null,
    finishedReason:null,replaced:false
  };
}

function replaceGameplayWord(c,pool){
 const eligible=pool.filter(card=>card.id!==c.cardId&&card.text!==c.word&&QuipGameplayModifiers.fitsRound(game,c,card));
 if(!eligible.length){toast('Другого задания для этих условий нет.');return false;}
 const card=chooseRememberedTask(eligible);rememberLegacyWordUse(getMode(c.methodId).kind,c.difficulty,card.text,c.modeId);
 c.word=card.text;c.cardId=card.id;c.visible=false;c.replaced=true;return true;
}
