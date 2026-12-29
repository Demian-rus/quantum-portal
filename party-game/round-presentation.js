'use strict';
// Round presentation and reel animation; shared state remains in app.js.

function roundInteraction(){return modeConfigForGame(game,game.current.modeId).interaction;}
const ROUND_INTERACTIONS=Object.freeze({
 explain:Object.freeze({task:showTask,judge:showJudge}),
 estimate:Object.freeze({task:showApprox,judge:showApprox})
});
function makeButton(label,action,style='button-secondary') {
  return '<button type="button" class="button '+style+'" data-action="'+action+'">'+label+'</button>';
}
// Lucide-like vector UI controls; illustrated mode assets continue to use WebP.
const CONTROL_ICONS=Object.freeze({
  'eye-off':'<path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.3A11.6 11.6 0 0 1 12 5c5.1 0 8.8 4 10 7a12 12 0 0 1-3.4 4.5M6.1 6.1A12.1 12.1 0 0 0 2 12c1.2 3 4.9 7 10 7 1.8 0 3.5-.5 4.9-1.3"/>',
  eye:'<path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  refresh:'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 9A7.5 7.5 0 0 1 19 7l1 5M4 12l1 5a7.5 7.5 0 0 0 13.5-2"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  pause:'<path d="M9 5v14M15 5v14"/>',
  play:'<path d="m8 5 11 7-11 7V5Z"/>',
  'check-minus':'<circle cx="12" cy="12" r="9.5"/><path d="m7.6 12 3.1 3.2 5.8-6.2"/>',
  check:'<path d="m4 12 5 5L20 6"/>'
});
function iconButton(icon,action,label,variant='muted') {
  if(!CONTROL_ICONS[icon])throw Error('Unknown control icon');
  const classes=variant.split(' ').map(item=>'round-action--'+item).join(' ');
  return '<button type="button" class="round-action '+classes+'" data-action="'+action+
  '" title="'+label+'" aria-label="'+label+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+CONTROL_ICONS[icon]+'</svg></button>';
}
function taskControls(c) {
  if(!c.visible)return '';
  if(!allowPause())return '<div class="task-open-hint">ТАЙМЕР ЗАПУСТИТСЯ АВТОМАТИЧЕСКИ</div>';
  return '<div class="round-controls task-controls">'+
    '<span class="round-action-placeholder" aria-hidden="true"></span>'+
    iconButton('clock','start-timer','Запустить таймер','success')+
    (c.modeId!=='blitz'?iconButton('refresh','replace-word','Другое слово'):'<span class="round-action-placeholder" aria-hidden="true"></span>')+
    '</div>';
}
// The wheel is a window into a repeating ring, not a strip that ends on the prize.
const ROLL_SPIN_MS=2850;
const ROLL_HOLD_MS=450;
function showRolling() {
  $('play-content').className='play-inner is-rolling-screen';
  $('play-step').textContent='ВЫБОР РЕЖИМА';
  const pool=game.modes.length?game.modes:['talk'];
  const target=game.current.modeId;
  const winnerAt=pool.indexOf(target);
  // The selected mode is not the last card: keep visible neighbours on BOTH sides.
  const landingIndex=Math.max(7,pool.length+3);
  const travel=Math.max(28,pool.length*4);
  const startIndex=landingIndex+travel;
  const itemCount=startIndex+Math.max(7,pool.length+3);
  const wrap=index=>(index%pool.length+pool.length)%pool.length;
  rollSequence=Array.from({length:itemCount},(_,i)=>
    pool[wrap(i-landingIndex+winnerAt)]);
  $('play-content').innerHTML=
    '<span class="game-eyebrow">КАКОЙ РЕЖИМ ВЫПАДЕТ?</span>'+
    '<div class="reel-window" id="reel-window" aria-label="Карусель игровых режимов" data-winner="'+target+'">'+
      '<div class="reel-track" id="reel-track">'+
      rollSequence.map((id,i)=>'<div class="reel-item'+(i===landingIndex?' reel-item--winner':'')+
        '" data-mode="'+id+'" data-reel-index="'+i+'">'+
      modeArt(id)+'<span>'+escapeHTML(getMode(id).title)+'</span></div>').join('')+
      '</div></div>'+
    '<p class="play-subtitle">Карусель выбирает случайный режим...</p>';
  const track=$('reel-track'),windowEl=$('reel-window');
  const cards=track?.children;
  if(!track||!windowEl||!cards?.[startIndex]||!cards?.[landingIndex])return;
  const activeRound=game.current;
  const at=index=>windowEl.clientWidth/2-cards[index].offsetLeft-cards[index].offsetWidth/2;
  const start=at(startIndex),finish=at(landingIndex);
  track.style.transition='none';
  track.style.transform='translate3d('+start+'px,0,0)';
  // Two frames guarantee that even a fast Android browser paints the starting
  // position before animating. The strip moves left-to-right, then eases out.
  const markWinner=()=>{
    if(game?.phase==='rolling'&&game.current===activeRound&&activeScene==='game')
      track.querySelector('.reel-item--winner')?.classList.add('reel-item--landed');
  };
  track.addEventListener('transitionend',event=>{
    if(event.propertyName==='transform')markWinner();
  },{once:true});
  const animate=()=>{
    if(game?.phase!=='rolling'||game.current!==activeRound||activeScene!=='game')return;
    const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    track.style.transition='transform '+(reduce?1:ROLL_SPIN_MS)+'ms cubic-bezier(.08,.72,.12,1)';
    track.style.transform='translate3d('+finish+'px,0,0)';
    if(reduce)markWinner();
  };
  if(typeof requestAnimationFrame==='function')
    requestAnimationFrame(()=>requestAnimationFrame(animate));
  else animate();
}
function modeInformation() {
  const mode=getMode(game.current.modeId);
  const method=getMode(game.current.methodId);
  const secret=mode.id==='secret';
  return {
    mode,method,secret,
    name:secret?'СЕКРЕТКА: '+method.title:mode.title,
    rule:mode.id==='blitz'&&ruleSetForGame(game).version>=4?
      'Отгадайте все '+game.current.blitzWords.length+' слова за один таймер. Очки только за полный результат.':
      method.id==='sing'&&getContentPack(game.contentPack||{id:'general',version:1}).songPromptPolicyVersion===2?
      'Напойте любую песню, в названии или тексте которой есть указанное слово. Формы слова допустимы. Отгадывающий называет тему.':method.rule
  };
}
// Exact presentation aliases only: the saved choice and both catalogs stay authoritative.
const CONDITION_PRESENTATION=Object.freeze({
  "v2-unique-nouns": {
    "sources": ["Не повторяй одни и те же существительные при объяснении трёх карточек. Другая форма того же существительного тоже считается повтором."],
    "short": "При объяснении трёх карточек не повторяй существительные. Другая форма тоже считается повтором."
  },
  "v2-fists": {
    "sources": [
      "Ладони держи свободно сомкнутыми в кулаки, без усилия.",
      "Ладони держи свободно сомкнутыми в кулаки, без усилия. Если это физически недоступно, вместо этого показывай каждое действие только один раз, без повторного показа."
    ],
    "short": "Ладони держи сомкнутыми в кулаки."
  },
  "v2-below-shoulders": {
    "sources": [
      "Не поднимай руки выше плеч.",
      "Не поднимай руки выше плеч. Если это физически недоступно, вместо этого показывай каждое действие только один раз, без повторного показа."
    ],
    "short": "Не поднимай руки выше плеч."
  },
  "v2-one-arm": {
    "sources": [
      "Показывай только одной удобной рукой; вторую оставь в удобном положении.",
      "Показывай только одной удобной рукой; вторую оставь в удобном положении. Если это физически недоступно, вместо этого показывай каждое действие только один раз, без повторного показа."
    ],
    "short": "Показывай только одной рукой."
  },
  "v2-elbows-close": {
    "sources": [
      "Локти остаются у туловища, без усилия и прижимания.",
      "Локти остаются у туловища, без усилия и прижимания. Если это физически недоступно, вместо этого показывай каждое действие только один раз, без повторного показа."
    ],
    "short": "Локти остаются у туловища."
  },
  "v2-no-hands": {
    "sources": [
      "Показывай без движений рук: используй голову, лицо и корпус.",
      "Показывай без движений рук: используй голову, лицо и корпус. Если это физически недоступно, вместо этого показывай каждое действие только один раз, без повторного показа."
    ],
    "short": "Показывай без движений рук: используй голову, лицо и корпус."
  },
  "v2-wrists-still": {
    "sources": [
      "Не сгибай и не поворачивай кисти; держи их в удобном нейтральном положении.",
      "Не сгибай и не поворачивай кисти; держи их в удобном нейтральном положении. Если это физически недоступно, вместо этого показывай каждое действие только один раз, без повторного показа."
    ],
    "short": "Держи кисти прямо, не сгибай и не поворачивай."
  },
  "v2-fixed-feet": {
    "sources": [
      "Не переставляй стопы и не поворачивайся на них; можно показывать сидя.",
      "Не переставляй стопы и не поворачивайся на них; можно показывать сидя. Если это физически недоступно, вместо этого показывай каждое действие только один раз, без повторного показа."
    ],
    "short": "Не переставляй стопы и не поворачивайся на них."
  },
  "v2-front-facing": {
    "sources": [
      "Показывай всё лицом к сопернику, не поворачивая корпус боком или спиной.",
      "Показывай всё лицом к сопернику, не поворачивая корпус боком или спиной. Если это физически недоступно, вместо этого показывай каждое действие только один раз, без повторного показа."
    ],
    "short": "Показывай всё лицом к сопернику, не поворачивая корпус боком или спиной."
  },
  "v2-no-touch": {
    "sources": [
      "Не касайся руками своего тела, одежды или окружающих предметов.",
      "Не касайся руками своего тела, одежды или окружающих предметов. Если это физически недоступно, вместо этого показывай каждое действие только один раз, без повторного показа."
    ],
    "short": "Не касайся руками своего тела, одежды или окружающих предметов."
  },
  "v2-other-hand": {
    "sources": [
      "Рисуй неведущей рукой, только если это удобно и безопасно.",
      "Рисуй неведущей рукой, только если это удобно и безопасно. Если это физически недоступно, вместо этого не обводи и не исправляй уже нарисованные линии."
    ],
    "short": "Рисуй неведущей рукой."
  },
  "v2-closed-mouth": {
    "sources": [
      "Напевай с закрытым ртом, без произнесения слов. Не задерживай дыхание."
    ],
    "short": "Напевай с закрытым ртом, без слов."
  },
  "v2-volume-change": {
    "sources": [
      "Чередуй тихое и обычное исполнение после каждой музыкальной фразы; не кричи."
    ],
    "short": "Чередуй тихое и обычное исполнение после каждой музыкальной фразы."
  }
});
function displayedRoundCondition(c){
 const projected=QuipModifierCards.roundRules(c);if(projected.length)return QuipModifierCards.short(c);
 const alias=c?.modifierVersion===2?CONDITION_PRESENTATION[c.complicationId]:null;
 return alias&&alias.sources.includes(c.complication)?alias.short:c?.complication||'';
}
function gpConditions(c){return c?.modifierVersion===3&&Array.isArray(c.conditions)?c.conditions:[];}
function gpBriefPending(c){return !!c&&!c.ruleBriefed&&gpConditions(c).some(r=>r.actor==='guesser'||r.mechanic==='opponent-letter');}
function gpRoleNames(){
 if(game.teamFormat?.format==='teams-2x2'){
  const r=QuipTeamFormat.roles(game.teamFormat,game.roundIndex);
  return {performer:r.setterName,guesser:r.guesserName,rivals:game.teamFormat.teams[1-r.teamIndex].name};
 }
 return {performer:currentTeam(),guesser:guessingTeam(),rivals:''};
}
function gpRuleLine(r,full=false){
 const v=QuipModifierCards.describe(r,game?.current);if(!v)return '';
 return '<span class="gp-turn-line"><b class="gp-turn-role">'+(r.actor==='guesser'?'Отгадывает':'Загадывает')+' · </b>'+escapeHTML(v.title)+(full?' <small class="gp-criterion">'+escapeHTML(v.rule)+'</small>':'')+'</span>';
}
function modifierCardRow(r,i,c){
 const v=QuipModifierCards.describe(r,c),mixed=new Set(QuipModifierCards.roundRules(c).map(x=>x.actor)).size>1;
 if(!v)return '';
 const prefix=v.actor==='guesser'?'Отгадывающий · ':mixed?'Загадывающий · ':'';
 return '<button type="button" class="mc-live-row" data-modifier-card="'+i+'" aria-haspopup="dialog"><strong class="mc-label">'+escapeHTML(prefix+v.title)+'</strong><span class="mc-chevron" aria-hidden="true"></span></button>';
}
function gpBriefMarkup(c){
 const rules=gpConditions(c),op=rules.find(r=>r.mechanic==='opponent-letter'),waiting=!!op&&!op.params.selected,n=gpRoleNames(),guesser=rules.filter(r=>r.actor==='guesser');
 const who=waiting?n.rivals:guesser.length?n.guesser:n.performer;
 return '<div class="ready-content gp-brief-content" tabindex="0" role="region" aria-label="Передача без ответа"><span class="game-eyebrow">ПЕРЕДАЧА ТЕЛЕФОНА · БЕЗ ОТВЕТА</span>'+
 '<h2 class="gp-handoff-name">'+escapeHTML(who)+'</h2>'+
 (waiting?'<p>Соперники, выберите одну букву. Её нельзя будет использовать в начале слов подсказки.</p><div class="gp-brief-letters">'+op.params.choices.map((l,i)=>makeButton(escapeHTML(l),'gp-letter-'+i)).join('')+'</div>'+makeButton('Выбрать случайно','gp-letter-random'):
 (op?'<p>Выбрана буква: <b class="gp-letter">'+escapeHTML(op.params.selected)+'</b>.</p>':'')+
 (guesser.length?'<p>Отгадывающий, прочитайте своё условие:</p><div class="gp-card-rules">'+guesser.map(r=>modifierCardRow(r,rules.indexOf(r),c)).join('')+'</div>':'')+
 '<p>Теперь передайте телефон: <b>'+escapeHTML(n.performer)+'</b>. Таймер ещё не идёт.</p>')+
 '</div><div class="ready-action-slot">'+(waiting?'':makeButton('Телефон у меня','gp-brief-done','button-primary'))+'</div>';
}
function gpBriefAction(action,c){
 const rule=gpConditions(c).find(r=>r.mechanic==='opponent-letter');
 if(/^gp-letter-(?:[012]|random)$/.test(action)&&rule&&!rule.params.selected){
  const suffix=action.slice(10),choices=rule.params.choices,letter=suffix==='random'?randomOne(choices):choices[Number(suffix)];
  if(!QuipGameplayModifiers.chooseLetter(c,letter))return;
 }else if(action==='gp-brief-done'&&(!rule||rule.params.selected)){c.ruleBriefed=true;c.visible=false;}
 else return;
 persist();sfx('button');render();
}
function gpDynamicHint(c,remaining,phase){
 return c?.modifierVersion===3&&c.modeId==='blitz'&&typeof QuipGameplayModes!=='undefined'?QuipGameplayModes.blitzHint(c,remaining,phase)||'':'';
}

function roundConditionMarkup(){
 const c=game.current,rules=QuipModifierCards.roundRules(c);
 if(rules.length){
  const hint=gpDynamicHint(c,c.seconds*1000,game.phase);
  return '<div class="round-condition gp-condition-lines gp-card-rules" role="group" aria-label="Усложнения"><span class="mc-caption">'+(rules.length===2?'УСЛОЖНЕНИЯ':'УСЛОЖНЕНИЕ')+'</span>'+rules.map((r,i)=>modifierCardRow(r,i,c)).join('')+(hint?'<p id="gp-blitz-hint" class="gp-blitz-hint" aria-live="polite">'+escapeHTML(hint)+'</p>':'')+'</div>';
 }
 const condition=displayedRoundCondition(c);
 return condition?'<div class="round-condition" tabindex="0" role="region" aria-label="Усложнение"><strong>УСЛОЖНЕНИЕ: '+escapeHTML(condition)+'</strong></div>':'';
}
// Independent lower grid row: neither long text nor notes move the card/timer.
function roundConditionSlotMarkup(){
 const c=game.current,condition=roundConditionMarkup();
 const notes=(c.modeId==='secret'?'<span class="secret-flag">СЕКРЕТКА · +'+c.points+' '+pointNoun(c.points)+'</span>':'')+
  (c.risk?'<p class="risk-notice">⚡ РИСК: ПРОВАЛ — ДО −'+ruleSetForGame(game).risk.loss+' ОЧКОВ</p>':'');
 return '<div class="round-condition-slot'+(c.modeId==='blitz'?' round-blitz-layout':' round-standard-layout')+(QuipModifierCards.roundRules(c).length?' gp-card-slot':'')+'"'+(condition||notes?' tabindex="0" role="region" aria-label="Усложнение и награда"':' aria-hidden="true"')+'>'+condition+'<div class="round-notes">'+notes+'</div></div>';
}
// Keyboard focus follows the same card when a phase rebuilds its DOM.
function taskCardHasKeyboardFocus(){
  return document.activeElement?.matches?.('.challenge-card[data-action="toggle-word"]:focus-visible')===true;
}
function focusTaskCard(){
  $('play-content').querySelector('.challenge-card[data-action="toggle-word"]')?.focus({preventScroll:true});
}
// Display the actual selected card's level, never the round's scoring tier.
const TASK_LEVEL_LABELS=Object.freeze({easy:'Легко',medium:'Средне',hard:'Сложно'});
function taskCardDifficulty(match,c){
  const selection=match?.contentPack;
  if(!c||!editorialSelection(selection)||typeof c.cardId!=='string'||!c.word)return null;
  const actual=c.modeId==='secret'?c.methodId:c.modeId;
  const pos=QuipEditorialSelection.STORED_MODES.indexOf(actual);
  if(pos<0||actual==='approx')return null;
  try{
    validateEditorialReference(selection.edition);
    const record=editorialRecordForId(match,c.cardId);
    if(!record)return null;
    // The historical corrected idiom has a separate reviewed overlay. Its
    // metadata is in the pinned pool, not necessarily in the original tuple.
    if(selection.promptRevisionVersion!=null&&Object.hasOwn(QUIP_PROMPT_REVISIONS[selection.promptRevisionVersion]||{},c.cardId)){
      const choices={...QuipEditorialSelection.DEFAULT_CHOICES,[actual]:'general',secret:'method'};
      const settings={...match,taskDifficultyPolicy:QuipEditorialSelection.preferences({version:1,choices})};
      const tiers=QuipEditorialSelection.TIERS.filter(t=>editorialPoolFor(selection,settings,c.modeId,t,c.modeId==='secret'?actual:null).some(r=>r.id===c.cardId&&r.text===c.word));
      return tiers.length===1?tiers[0]:null;
    }
    const code=record[3]?.[pos];
    return /^[123]$/.test(code??'')?QuipEditorialSelection.TIERS[Number(code)-1]:null;
  }catch{return null;} // Unpinned, missing or unsupported metadata must not be guessed.
}
// View-only compact/large-text safety: reject overlap before paint. Neither
// observer moves the word, writes a save, nor changes the card's accessible name.
function installTaskDifficultyLayout(){
  if(typeof MutationObserver!=='function'||typeof ResizeObserver!=='function')return;
  const root=$('play-content');if(!root)return;
  let card=null,label=null,word=null;
  const fit=()=>{
    if(!label||!word||!card.isConnected)return;
    // Both elements are in the same rotated card plane. Compare their
    // unrotated layout boxes rather than overlapping screen-space AABBs.
    const shared=label.offsetParent===card&&word.offsetParent===card;
    const a=label.getBoundingClientRect(),b=word.getBoundingClientRect();
    const crowded=shared?label.offsetTop+label.offsetHeight+2>word.offsetTop:a.bottom+2>b.top;
    label.classList.toggle('is-crowded',crowded);
  };
  const resize=new ResizeObserver(fit);
  const connect=()=>{
    const next=root.querySelector('.challenge-card:has(.challenge-difficulty)');
    if(next===card)return;
    resize.disconnect();card=next;
    label=card?.querySelector('.challenge-difficulty');word=card?.querySelector('.challenge-word');
    if(label&&word){fit();resize.observe(card);resize.observe(word);resize.observe(label);}
  };
  new MutationObserver(connect).observe(root,{childList:true,subtree:true});connect();
}
if(typeof MutationObserver==='function')document.addEventListener('DOMContentLoaded',installTaskDifficultyLayout,{once:true});
function taskMarkup(hidden) {
  hidden=hidden||gpBriefPending(game.current)||taskIsCovered()||document.hidden===true;
  const word=displayPrompt(game.current.word);
  const wordLength=game.current.word.length;
  const lengthStyle=wordLength>45?' challenge-word--very-long':wordLength>23?' challenge-word--long':'';
  const tier=hidden?null:taskCardDifficulty(game,game.current),difficulty=TASK_LEVEL_LABELS[tier];
  const label=hidden?'Открыть задание':'Задание: '+game.current.word+(difficulty?'. '+difficulty:'')+'. Нажмите, чтобы скрыть';
  return '<button type="button" class="challenge-card '+(hidden?'is-hidden':'')+'" data-action="toggle-word" aria-pressed="'+!hidden+'" aria-label="'+escapeHTML(label)+'">'+
    '<span class="challenge-word '+(hidden?'challenge-word--hidden':lengthStyle)+'">'+
    (hidden?'НАЖМИ, ЧТОБЫ ОТКРЫТЬ':word)+'</span>'+
    (difficulty?'<span class="challenge-difficulty challenge-difficulty--'+tier+'" aria-hidden="true">'+difficulty+'</span>':'')+'</button>';
}

function approxUnitMarkup(q){
 const unit=typeof q?.unit==='string'?q.unit.trim():'';
 return unit?'<p class="approx-unit"><span>ЕДИНИЦА ОТВЕТА:</span> <strong>'+escapeHTML(unit)+'</strong></p>':'';
}
function showApprox(){
 const c=game.current,q=c.question,revealed=game.phase==='judge';
 $('play-content').className='play-inner is-approx';
 $('play-step').textContent='ОБЕ КОМАНДЫ НАЗЫВАЮТ ЧИСЛО';
 $('play-content').innerHTML=
  '<div class="approx-heading">'+symbol('approx')+'<h2 class="play-title">ПРИМЕРНО</h2>'+
  '<p class="play-subtitle">'+(revealed?'Решите вместе, кому начислить очки.':'Назовите ответы вслух, затем откройте правильный.')+'</p></div>'+
  '<div class="approx-card'+(revealed?' is-revealed':'')+'">'+
  (revealed?'<div class="approx-answer"><span>ПРАВИЛЬНЫЙ ОТВЕТ</span><strong>'+escapeHTML(q.answer)+' '+escapeHTML(q.unit||'')+'</strong></div>':'')+
  (!revealed?approxUnitMarkup(q):'')+
  '<div class="approx-copy" tabindex="0" aria-label="Вопрос и пояснение"><p class="approx-question">'+escapeHTML(q.question)+'</p>'+
   (revealed&&q.note?'<p class="approx-note">'+escapeHTML(q.note)+'</p>':'')+'</div></div>'+
  '<div class="approx-actions">'+(revealed?
   makeButton(escapeHTML(game.teams[0])+' +1','award-a','button-primary')+
   makeButton(escapeHTML(game.teams[1])+' +1','award-b','button-coral')+
   makeButton('Обе команды +1','award-both')+makeButton('Никому','award-none'):
   makeButton('Показать ответ','reveal-approx','button-primary button-big'))+'</div>';
}
function blitzStatus() {
  const c=game.current;
  const left=c.blitzQueue?.length ?? Math.max(0,c.blitzWords.length-c.blitzIndex);
  return '<div class="blitz-status"><b>ОСТАЛОСЬ: '+left+'</b>'+
    '<b>ОТГАДАНО: '+c.blitzCorrect+'</b></div>';
}
function allowsModifierResult(){
 return ruleSetForGame(game).splitModifierOutcome===true&&Boolean(game.current?.complication);
}
function resultControls(duringPlay=false){
 const modified=allowsModifierResult(),rules=gpConditions(game.current);
 const option=(icon,action,label,variant)=>'<div class="judgement-option">'+iconButton(icon,action,label,variant+' prominent')+'<span>'+label+'</span></div>';
 return '<div class="three-answer-actions verdict-actions'+(duringPlay?'':' judgement-grid')+'">'+
  option('x',duringPlay?'wrong-now':'no','НЕ УГАДАЛИ','danger')+
  (modified?option('check-minus',duringPlay?'base-now':'base',rules.length?'ТОЛЬКО ОТВЕТ':'БЕЗ УСЛОЖНЕНИЯ','partial'):
   '<span aria-hidden="true"></span>')+
  option('check',duringPlay?'correct-now':'yes',rules.length===2?'ОТВЕТ И ОБА УСЛОВИЯ':rules.length?'ОТВЕТ И УСЛОВИЕ':modified?'ВЫПОЛНИЛИ':'УГАДАЛИ','success')+'</div>';
}
