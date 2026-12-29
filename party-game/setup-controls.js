'use strict';
// The format policy is shared with the engine; it applies to next-party
// drafts only, never to the options or rounds of a historical game.
function setupNewFormat(settings=options){
  return globalThis.QuipTournamentSetup?.active?'tournament':settings?.playFormat==='teams-2x2'?'teams-2x2':'duel';
}
function setupFormatAllowsMode(id,settings=options){
  if(!DEFAULT_MODES.includes(id))return false;
  const format=setupNewFormat(settings);
  // App boot precedes the team engine script and can only render the duel.
  return typeof globalThis.quipModeAvailableForNewFormat==='function'?globalThis.quipModeAvailableForNewFormat(id,format):format==='duel';
}
function filterSetupFormatModes(settings){
  const modes=settings.modes.filter(id=>setupFormatAllowsMode(id,settings));
  return modes.length===settings.modes.length?settings:{...settings,modes};
}
// Menu preferences are copied into the existing versioned song policy at START.
function sanitizeModeSettings(raw){
  const requested=raw?.sing?.songLanguages;
  const languages=Array.isArray(requested)?['ru','en'].filter(language=>requested.includes(language)):[];
  return {sing:{songLanguages:languages.length?languages:['ru']}};
}
function setupSongPolicy(settings){
  return {...setupEditorialPolicy(),...(settings.modes.some(id=>id==='sing'||id==='secret')?{songLanguagePolicyVersion:QUIP_SONG_LANGUAGE_POLICY_VERSION,
    songLanguages:sanitizeModeSettings(settings.modeSettings).sing.songLanguages}:{})};
}
function selectSongLanguage(language){
  if(!['ru','en'].includes(language))return false;
  const settings=sanitizeModeSettings(options.modeSettings),languages=settings.sing.songLanguages;
  if(languages.includes(language)&&languages.length===1){
    $('mode-source-status').textContent='Оставьте хотя бы один источник слов.';return false;
  }
  settings.sing.songLanguages=['ru','en'].filter(value=>value===language?!languages.includes(value):languages.includes(value));
  options.modeSettings=settings;$('mode-source-status').textContent='';return true;
}
let modeSettingsReturnFocus=null;
function openModeSettings(id){
  if(!setupFormatAllowsMode(id)||activeScene!=='advanced')return;
  modeSettingsReturnFocus=document.activeElement;
  $('mode-options-backdrop').dataset.mode=id;
  $('mode-source-status').textContent='';renderModeSettings();
  $('mode-options-backdrop').hidden=false;
  $('mode-options-dialog').scrollTop=0;
  document.querySelector('.site-shell').inert=true;
  $('close-mode-options').focus({preventScroll:true});
}
function closeModeSettings(){
  if($('mode-options-backdrop').hidden)return;
  $('mode-options-backdrop').hidden=true;
  document.querySelector('.site-shell').inert=false;
  modeSettingsReturnFocus?.focus({preventScroll:true});modeSettingsReturnFocus=null;
}
function modeSettingsKeydown(event){
  if($('mode-options-backdrop').hidden)return;
  if(event.key==='Escape'){event.preventDefault();closeModeSettings();return;}
  if(event.key==='Tab'){
    const items=[...$('mode-options-backdrop').querySelectorAll('button:not([hidden])')].filter(button=>!button.closest('[hidden]'));
    const first=items[0],last=items[items.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  }
}
// Only UI preference writes are coalesced. options is authoritative on every input.
function setupRangeDefinitions(){
 const policy=QUIP_MODIFIER_SELECTION_POLICIES[QUIP_MODIFIER_SELECTION_VERSION];
 return [['modifier-chance','modifierChance',policy.minChance,policy.maxChance,policy.step],
  ['base-duration','duration',30,90,5],['target-score','targetScore',15,100,5],['custom-rounds','rounds',2,100,2]];
}
let setupRangeWrite=null,gpChanceDirty=false;
function flushSetupRangeWrite(){
 if(setupRangeWrite===null)return;
 clearTimeout(setupRangeWrite);setupRangeWrite=null;
 if(gpChanceDirty){gpChanceDirty=false;gpWriteDraft();}
 if(globalThis.QuipTournamentSetup?.active)return;
 if(window.QuipTeams?.active)QuipTeams.persistSetupRanges();else persist();
}
function scheduleSetupRangeWrite(){
 if(setupRangeWrite!==null)clearTimeout(setupRangeWrite);
 setupRangeWrite=setTimeout(flushSetupRangeWrite,150);
}
// Setup selection guards and existing UI event handlers, extracted without changing their bodies.
function selectAwardTo(value){
  if(!['setter','guesser'].includes(value)||value===options.awardTo)return;
  options.awardTo=value;
  const before=options.modes.length;
  options.modes=filterSetupFormatModes({...options,modes:compatibleAwardModes({...options,modeCompatibilityVersion:QUIP_MODE_COMPATIBILITY_VERSION})}).modes;
  if(options.modes.length!==before)toast(options.modes.length?'Несовместимые режимы отключены.':'Выберите подходящий режим в тонкой настройке.');
}
function selectSetupMode(id,enabled){
  if(!setupFormatAllowsMode(id))return false;
  if(enabled){
    const settings={...options,modes:[...new Set([...options.modes,id])],modeCompatibilityVersion:QUIP_MODE_COMPATIBILITY_VERSION};
    const status=packModeAvailability(options.contentPack,{...settings,...setupSongPolicy(settings)},id);
    if(!status.available){toast(status.reason);return false;}
  }
  const modes=enabled?[...new Set([...options.modes,id])]:options.modes.filter(mode=>mode!==id);
  if(!modes.length){toast('Выберите хотя бы один режим');return false;}
  options.modes=DEFAULT_MODES.filter(mode=>modes.includes(mode)&&setupFormatAllowsMode(mode));return true;
}
const GP_DIFFICULTIES=Object.freeze({party:'Как в партии',easy:'Лёгкая',medium:'Средняя',hard:'Сложная',mixed:'Микс'});
const GP_GROUPS=Object.freeze({letters:'Буквы',speech:'Речевые',story:'Сюжетные',gestures:'Жесты',draw:'Рисование',blitz:'Блиц',sing:'Напой',guesser:'Отгадывающий'});
const gpDraftKeys=['kvip:modifier-draft:v1','kvip:teams-2x2:modifier-draft:v1'];
// The last explicit edit follows a setup across formats/themes. Never rewrite a
// saved match, and never write to the duel namespace from the team controller.
function gpLastDraft(){
 let latest=null;
 try{for(const key of gpDraftKeys){const v=JSON.parse(localStorage.getItem(key));if(v&&Number.isSafeInteger(v.seq)&&v.seq>0&&typeof v.complications==='boolean'&&(!latest||v.seq>latest.seq))latest=v;}}catch{}
 return latest;
}
function gpWriteDraft(){
 if(globalThis.QuipTournamentSetup?.active)return;
 if(typeof sanitizeModifierSettings!=='function')return;
 const value={seq:(gpLastDraft()?.seq||0)+1,complications:options.complications,modifierChance:options.modifierChance,modifierSettings:sanitizeModifierSettings(options.modifierSettings)};
 try{localStorage.setItem(gpDraftKeys[window.QuipTeams?.active?1:0],JSON.stringify(value));}catch{/* The live draft remains usable. */}
}
function gpReadDraft(){
 if(globalThis.QuipTournamentSetup?.active)return;
 if(typeof sanitizeModifierSettings!=='function'||gpChanceDirty)return;
 const v=gpLastDraft();if(!v)return;
 options.complications=v.complications;options.modifierChance=sanitizeModifierChance(v.modifierChance);options.modifierSettings=sanitizeModifierSettings(v.modifierSettings);
}
function gpNotice(o,teamed){
 const s=sanitizeModifierSettings(o.modifierSettings);
 if(!o.complications)return '';
 if(!s.groups.length)return 'Усложнения выключены: не выбрана ни одна группа.';
 const modes=o.modes||[];
 if(!teamed&&modes.length&&modes.every(id=>id==='approx'))return 'В «Примерно» ход всегда без усложнений.';
 if(!teamed&&((o.awardTo==='guesser'&&!s.groups.includes('guesser'))||(o.awardTo!=='guesser'&&s.groups.every(id=>id==='guesser'))))return 'В дуэли условие получает участник, которому начисляются очки. Для него нет выбранной группы.';
 const eligibleMode=id=>id==='secret'||(['talk','yesno'].includes(id)?s.groups.some(g=>['letters','speech','story','guesser'].includes(g)):s.groups.includes(({mime:'gestures',draw:'draw',blitz:'blitz',sing:'sing'})[id]));
 return modes.length&&!modes.some(eligibleMode)?'Для выбранных режимов и групп нет совместимых условий. Режимы останутся включёнными.':'';
}
function gpModifierSummary(full=false){
 if(!options.complications)return 'Усложнения · Выкл.';
 if(typeof sanitizeModifierSettings!=='function')return 'Усложнения · '+options.modifierChance+'%';
 const s=sanitizeModifierSettings(options.modifierSettings),teamed=!!window.QuipTeams?.active||!!globalThis.QuipTournamentSetup?.active;
 let text='Усложнения · '+options.modifierChance+'% · '+GP_DIFFICULTIES[s.difficulty];
 if(!full)return s.groups.length?text:'Усложнения · Нет групп';
 const groups=s.groups.length===Object.keys(GP_GROUPS).length?'все':s.groups.map(id=>GP_GROUPS[id]).join(', ')||'нет';
 const rival=s.opponentChoice?(teamed&&s.groups.includes('letters')?'вкл.':'только в 2 на 2 с буквами'):'выкл.';
 return text+'. Группы: '+groups+'. Два условия: '+(s.doubleEnabled?s.doubleChance+'% среди усложнений':'выкл.')+'. Выбор буквы соперниками: '+rival+'. '+gpNotice(options,teamed);
}
function gpRenderSettings(){
 if(typeof sanitizeModifierSettings!=='function')return;
 const s=sanitizeModifierSettings(options.modifierSettings),off=!options.complications;
 const wrapper=$('gp-modifier-options');if(!wrapper)return;
 wrapper.hidden=off;
 $('gp-mod-enabled-help').textContent=off?'Отключены во всех режимах, включая Секретку.':'В Секретке — всегда, если есть подходящее условие.'+(setupFormatAllowsMode('approx')?' В Примерно — никогда.':'');
 $('gp-mod-difficulty').value=s.difficulty;$('gp-mod-double').checked=s.doubleEnabled;$('gp-mod-share').value=String(s.doubleChance);
 $('gp-mod-share-row').hidden=!s.doubleEnabled;$('gp-mod-share').disabled=!s.doubleEnabled||off;
 $('gp-mod-opponent').checked=s.opponentChoice;$('gp-mod-opponent').disabled=off||!(window.QuipTeams?.active||globalThis.QuipTournamentSetup?.active)||!s.groups.includes('letters');
 document.querySelectorAll('[data-gp-group]').forEach(x=>{x.checked=s.groups.includes(x.dataset.gpGroup);});
 $('gp-mod-reset').hidden=!!s.groups.length;
 const notice=gpNotice(options,!!window.QuipTeams?.active||!!globalThis.QuipTournamentSetup?.active);$('gp-mod-notice').hidden=!notice;$('gp-mod-notice').textContent=notice;
 const badge=$('gp-mod-summary');if(badge)badge.textContent=(options.riskRounds?'Риск · Вкл.':'Риск · Выкл.')+' · '+gpModifierSummary();
}
function gpRegisterSettings(){
 if(typeof sanitizeModifierSettings!=='function')return;
 const guide=$('gp-letter-guide');
 if(guide&&typeof QuipGameplayWords!=='undefined')guide.innerHTML=Object.values(QuipGameplayWords.guide).map(t=>'<p>'+escapeHTML(t)+'</p>').join('');
 const change=fn=>{const s=sanitizeModifierSettings(options.modifierSettings);fn(s);options.modifierSettings=sanitizeModifierSettings(s);gpWriteDraft();persist();renderOptions();sfx('button');};
 $('gp-mod-difficulty').addEventListener('change',e=>change(s=>s.difficulty=e.target.value));
 $('gp-mod-double').addEventListener('change',e=>change(s=>s.doubleEnabled=e.target.checked));
 $('gp-mod-share').addEventListener('change',e=>change(s=>s.doubleChance=Number(e.target.value)));
 $('gp-mod-opponent').addEventListener('change',e=>change(s=>s.opponentChoice=e.target.checked));
 $('gp-mod-groups').addEventListener('change',e=>{const id=e.target.dataset.gpGroup;if(Object.hasOwn(GP_GROUPS,id))change(s=>s.groups=e.target.checked?[...s.groups,id]:s.groups.filter(g=>g!==id));});
 $('gp-mod-reset').addEventListener('click',()=>change(s=>s.groups=Object.keys(GP_GROUPS)));
}

function registerSetupControls() {
  gpRegisterSettings();
  $('mode-options-backdrop').hidden=true;
  $('mode-toggles').addEventListener('click',event=>{
    const button=event.target.closest('[data-mode-settings]');
    if(button)openModeSettings(button.dataset.modeSettings);
  });
  $('mode-song-sources').addEventListener('click',event=>{
    const button=event.target.closest('[data-song-language]');
    if(!button)return;
    if(selectSongLanguage(button.dataset.songLanguage)){persist();sfx('button');renderOptions();}
    renderModeSettings();
  });
  $('close-mode-options').addEventListener('click',closeModeSettings);
  $('mode-options-done').addEventListener('click',closeModeSettings);
  $('mode-options-backdrop').addEventListener('click',event=>{if(event.target.id==='mode-options-backdrop')closeModeSettings();});
  document.addEventListener('keydown',modeSettingsKeydown);
  document.querySelectorAll('.choices').forEach(group=>{
    group.addEventListener('click',event=>{
      const button=event.target.closest('button[data-value]');
      if(!button)return;
      const setting=group.dataset.setting;
      const value=button.dataset.value;
      if(setting==='awardTo')selectAwardTo(value);
      else options[setting]=setting==='difficulty'?value:Number(value);
      renderOptions();persist();sfx('button');
    });
  });
  for(const [id,key,min,max,step] of setupRangeDefinitions()) {
    const input=$(id);
    input.addEventListener('input',event=>{
      const requested=Number(event.target.value);
      if(!Number.isFinite(requested)){renderSetupValues();return;}
      options[key]=Math.max(min,Math.min(max,step*Math.round(requested/step)));
      input.value=String(options[key]);
      if(key==='modifierChance')gpChanceDirty=true;
      renderSetupValues();
      document.dispatchEvent(new CustomEvent('quip:setup-values'));
      scheduleSetupRangeWrite();
    });
    for(const event of ['change','blur','pointercancel'])input.addEventListener(event,flushSetupRangeWrite);
  }
  // Commit the last live value before navigation, START, reload or backgrounding.
  document.addEventListener('click',event=>{if(!event.target.matches('input[type="range"]'))flushSetupRangeWrite();},true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flushSetupRangeWrite();});
  for(const event of ['pagehide','beforeunload','popstate'])window.addEventListener?.(event,flushSetupRangeWrite);
  for(const [id,key] of [['mode-toggles','modes'],['content-toggles','promptTypes']]) {
    $(id).addEventListener('change',event=>{
      if(!event.target.matches('input[type="checkbox"]'))return;
      if(key==='modes'){
        const changed=selectSetupMode(event.target.value,event.target.checked);
        renderOptions();if(changed)persist();return;
      }
      const inputs=[...$(id).querySelectorAll('input:checked')];
      if(!inputs.length){
        event.target.checked=true;
        toast(key==='modes'?'Нужен хотя бы один режим':'Выберите хотя бы один тип заданий');
        return;
      }
      options[key]=inputs.map(input=>input.value);
      persist();renderOptions();
    });
  }
  document.querySelectorAll('input[name="finish-type"]').forEach(input=>input.addEventListener('change',event=>{
    options.finishType=event.target.value;persist();renderOptions();sfx('button');
  }));
  $('toggle-risk').addEventListener('change',event=>{
    options.riskRounds=event.target.checked;persist();gpRenderSettings();
  });
  $('toggle-complications').addEventListener('change',event=>{
    options.complications=event.target.checked;gpWriteDraft();persist();renderOptions();
  });
}
