'use strict';
// Existing navigation behavior extracted intact; no storage or gameplay migration.
function hasUnfinishedGame() {
  return Boolean(game && !['results','home'].includes(game.phase));
}
// Home may show the settled public score, never the active task or its answer.
function homeScore(scores){return Array.isArray(scores)&&scores.length===2&&scores.every(Number.isSafeInteger)?'Счёт '+scores.join(' : '):'';}
function updateContinue() {
  const button=$('continue-game');
  if(!button)return;
  const possible=hasUnfinishedGame();
  button.disabled=!possible;button.hidden=!possible;
  button.setAttribute('aria-disabled',String(!possible));
  const score=$('gp-duel-score');if(score)score.textContent=possible?['1 на 1',homeScore(game.scores)].filter(Boolean).join(' · '):'Нет начатой партии';
  globalThis.QuipTournamentSetup?.paintHome();
}
function setScene(which) {
  if(which!=='game')closeModifierCard(false,false);
  if(which!=='statistics'&&activeScene==='statistics')globalThis.QuipProfileAchievementsView?.close?.();
  if(!['results','tournament'].includes(which))globalThis.QuipAchievementCelebration?.reset?.();
  activeScene=which;
  for(const scene of ['home','other-games','preferences','statistics','game-type','themes','setup','advanced','game','results','tournament'])
    {const node=$('scene-'+scene);if(node)node.hidden=scene!==which;}
  document.body.dataset.screen=which;
  updateContinue();
}
// A single browser-history guard converts Android Back into app navigation.
// No per-round history entries: exiting a round must never replay old answers.
const KVIP_BACK_GUARD='__kvipBackGuard';
let backGuardArmed=false;
let lastHomeBackAt=0;
function armBrowserBackGuard(){
  if(!window.history?.pushState||!window.location?.href)return;
  try{
    window.history.pushState({[KVIP_BACK_GUARD]:true},'',window.location.href);
    backGuardArmed=true;
  }catch{backGuardArmed=false;}
}
function backWithinKvip(){
  if(globalThis.QuipTournamentView?.closeDetails())return;
  if(!$('result-history-backdrop').hidden){closeResultHistory(false);return;}
  if(!$('backup-backdrop').hidden){closeBackupPanel();return;}
  if(!$('report-backdrop').hidden){closeReportPanel();return;}
  if(!$('profile-backdrop').hidden){backProfilePanel();return;}
  if(!$('mode-options-backdrop').hidden){closeModeSettings();return;}
  if(!$('rules-backdrop').hidden){closeRules();return;}
  if(activeScene==='statistics'&&globalThis.QuipProfileAchievementsView?.back?.())return;
  switch(activeScene){
    case 'advanced':closeAdvanced();return;
    case 'setup':setupReturn==='themes'?openThemes():openGameType();return;
    case 'themes':openGameType();return;
    case 'statistics':case 'game-type':case 'preferences':case 'other-games':setScene('home');return;
    case 'game':case 'results':backToMenu();return;
    case 'tournament':setScene('home');return;
  }
}
function onBrowserBack(){
  if(modifierCardConsumeBack())return;
  if(!backGuardArmed)return;
  backGuardArmed=false;
  if(activeScene==='home'&&$('backup-backdrop').hidden&&$('report-backdrop').hidden&&$('profile-backdrop').hidden&&$('rules-backdrop').hidden&&$('mode-options-backdrop').hidden){
    const now=Date.now();
    if(lastHomeBackAt&&now-lastHomeBackAt<2000){
      lastHomeBackAt=0;
      // Explicit second Back at home may exit to the calling browser/app.
      window.history?.back?.();
      return;
    }
    lastHomeBackAt=now;
    toast('Нажмите «Назад» ещё раз, чтобы выйти');
  }else{
    lastHomeBackAt=0;
    backWithinKvip();
  }
  armBrowserBackGuard();
}
function installBrowserBackNavigation(){
  if(!window.addEventListener||!window.history?.pushState)return;
  window.addEventListener('popstate',onBrowserBack);
  armBrowserBackGuard();
}
function openPreferences() {
  setSoundIcon();
  renderBackupPreferences();
  renderReportsCount();
  setScene('preferences');
}
// Counts come from the installed versioned catalogs, independent of user saves.
// This preview cache never authorizes START; the game performs full validation.
let gameTypeCountCache=null;
function contentCountLabel(n){return n.toLocaleString('ru-RU')+' заданий';}
function contentPackCount(pack){return new Set(pack.criteria.cardIds).size;}
function configurableEditorialTheme(pack){
 return typeof QUIP_EDITORIAL_PACK_VERSIONS!=='undefined'&&pack.id!=='general'&&pack.enabled&&QUIP_EDITORIAL_PACK_VERSIONS[pack.id]===pack.version&&QUIP_CONTENT_PACKS[pack.id+'@'+pack.version]===pack;
}
function gameTypeCountSnapshot(){
 const {duration,targetScore,rounds,modifierChance,...catalogSettings}=options;
 // Category preferences affect only the general count, never theme eligibility.
 const selected=baseContentPackSelection(catalogSettings.contentPack);
 const key=JSON.stringify({...catalogSettings,...setupEditorialPolicy(),contentPack:selected?{id:selected.id,version:selected.version}:null});
 if(!gameTypeCountCache||gameTypeCountCache.cards!==PARTY_CARDS||gameTypeCountCache.questions!==QUIP_APPROX_QUESTIONS||gameTypeCountCache.packs!==QUIP_CONTENT_PACKS)
  gameTypeCountCache={cards:PARTY_CARDS,questions:QUIP_APPROX_QUESTIONS,packs:QUIP_CONTENT_PACKS,entries:new Map()};
 const cache=gameTypeCountCache.entries;
 if(!cache.has(key)){
  const general=getContentPack(latestGeneralPackSelection()),selectPool=getPackCardPool,pools=new Map();let themes;
  // Like TASK029: share only identical read-only pools inside this synchronous
  // preview calculation. START and every later selector see the original API.
  getPackCardPool=function(selection,kind,level,types,cards=PARTY_CARDS,registry=QUIP_CONTENT_PACKS){
   if(cards!==PARTY_CARDS||registry!==QUIP_CONTENT_PACKS)return selectPool.apply(this,arguments);
   const poolKey=JSON.stringify([selection,kind,level,types]);
   if(!pools.has(poolKey))pools.set(poolKey,selectPool.apply(this,arguments));
   return pools.get(poolKey);
  };
  try{themes=listThematicPacks({...options,...setupSongPolicy(options)});}finally{getPackCardPool=selectPool;}
  const active=themes.filter(entry=>(entry.available||configurableEditorialTheme(entry.pack))&&entry.pack.enabled);
  const snapshot={general:contentPackCount(general),thematic:active.reduce((sum,entry)=>sum+contentPackCount(entry.pack),0),themes};
  if(cache.size>=8)cache.delete(cache.keys().next().value);
  cache.set(key,snapshot);
 }
 const snapshot=cache.get(key),preferences=readGeneralCategoryPreferences();
 return {...snapshot,general:preferences.problem?null:preferences.policy.excluded.length?generalCategoryCounts(latestGeneralPackSelection(),preferences.policy).available:snapshot.general};
}
function renderGameTypeCounts(){
 try{const counts=gameTypeCountSnapshot();
  $('standard-content-count').textContent=counts.general===null?'Настройки защищены':contentCountLabel(counts.general);
  $('thematic-content-count').textContent=contentCountLabel(counts.thematic);
 }catch{
  $('standard-content-count').textContent='Количество недоступно';
  $('thematic-content-count').textContent='Количество недоступно';
 }
}
function openGameType(){renderGameTypeCounts();setScene('game-type');}
function rememberPackSettings(){
 const selection=baseContentPackSelection(options.contentPack),key=selection.id+'@'+selection.version;
 options.packPreferences={...(options.packPreferences||{}),[key]:{modes:options.modes.slice(),promptTypes:options.promptTypes.slice()}};
}
function changeSetupPack(selection,from){
 const next=filterSetupFormatModes(packSetupSettings(selection,options));
 rememberPackSettings();options={...options,...next,packPreferences:options.packPreferences};
 persist();openSetup(from);
}
function selectStandardGame(){changeSetupPack(latestGeneralPackSelection(),'game-type');}
function renderThemes(){
 const entries=gameTypeCountSnapshot().themes;
 $('theme-list').innerHTML=entries.map(({pack,available,problems})=>
  '<button type="button" class="theme-choice" data-theme="'+pack.id+'" data-version="'+pack.version+'"'+
  (available||configurableEditorialTheme(pack)?'':' disabled aria-disabled="true"')+' title="'+escapeHTML(!available&&configurableEditorialTheme(pack)?(problems||[]).join(' ')||'Измените сложность или активные режимы.':'')+'"><strong>'+escapeHTML(pack.name)+'</strong><span>'+
  (available?contentPackCount(pack).toLocaleString('ru-RU'):configurableEditorialTheme(pack)?'Нужна настройка':'Скоро')+'</span></button>').join('');
 $('themes-caption').textContent=entries.some(entry=>entry.available||configurableEditorialTheme(entry.pack))?
  'Выберите тему, затем настройте партию.':'Тематические наборы ещё готовятся. Пока можно сыграть в стандартную игру.';
}
function openThemes(){renderThemes();setScene('themes');$('themes-scroll').scrollTop=0;}
function selectTheme(id,version){
 const selection={id,version};
 try{
  const pack=getContentPack(selection);
  const setup=filterSetupFormatModes(packSetupSettings(selection,options));
  if(pack.id==='general'||!pack.enabled||(!configurableEditorialTheme(pack)&&setup.modes.length&&!checkContentPack(selection,{...setup,...setupSongPolicy(setup)}).available)){toast('Эта тема пока недоступна.');return false;}
 }catch{toast('Эта тема пока недоступна.');return false;}
 changeSetupPack(selection,'themes');return true;
}
function openSetup(from='game-type') {
  setupReturn=from;
  // Opening setup keeps any unfinished session untouched until the user starts a new one.
  renderOptions();
  setScene('setup');
  $('setup-scroll').scrollTop=0;
}
function openAdvanced(from='setup') {
  advancedReturn=from;
  $('mode-settings').open=false;
  $('content-settings').open=false;
  renderOptions();
  setScene('advanced');
  $('advanced-scroll').scrollTop=0;
}
function closeAdvanced() {
  renderOptions();
  setScene(advancedReturn);
}
