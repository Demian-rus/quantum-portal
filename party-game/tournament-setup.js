'use strict';
// Owns a tournament draft, not a save. Only START passes a snapshot to the
// tournament controller, which commits the draw before exposing its screen.
(function tournamentSetup(){
 if(typeof document.createElement!=='function')return;
 const scene=$('scene-wizard'),button=$('wizard-format-tournament');if(!scene||!button)return;
 const controller=()=>globalThis.QuipTournamentController;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const ids=[null,null,null,null],state={active:false,base:null,length:12,starting:false,lastPicker:'',storeId:null};
 const kicker=document.createElement('p');kicker.className='qt-wizard-kicker';kicker.textContent='Мастер турнира';$('wizard-title').before(kicker);
 const playerPage=scene.querySelector('[data-wizard-page="2"]'),panel=document.createElement('section');
 panel.id='tournament-players';panel.hidden=true;
 panel.innerHTML='<p class="qt-intro">4 игрока · 3 партии · Каждый сыграет с каждым в паре.</p><div id="qt-roster"></div><p class="qt-places-note"><svg class="qn-icon" aria-hidden="true"><use href="./assets/neon/icons.svg?v=1#ui-info"></use></svg>Выше тот, у кого больше побед. При равенстве решает разница очков.</p><p id="qt-roster-error" role="status" hidden></p>';
 playerPage.append(panel);
 const length=document.createElement('fieldset');length.id='tournament-length';length.hidden=true;
 length.innerHTML='<legend>Длина турнира</legend><div class="qt-length-choices" role="group" aria-label="Ходов в каждой из трёх партий">'+[[8,'Короткий'],[12,'Обычный'],[20,'Длинный']].map(([n,name])=>'<button type="button" data-tournament-rounds="'+n+'" aria-pressed="false">'+name+'<small>'+ruTurns(n)+'</small></button>').join('')+'</div><p id="qt-length-total"></p><small>Без учёта дополнительных ходов. Правила общие для всех трёх партий.</small><p id="qt-pool-notice" hidden></p>';
 $('wizard-finish').after(length);
 const startButton=$('start-game'),normalStart=startButton.textContent,slot=i=>profileStore?.profiles.find(p=>p.id===ids[i])||null;
 function slots(){return ids.map((_,i)=>slot(i));}
 function selected(){return slots().filter(Boolean).map(({id,name,color})=>({id,profileId:id,storeId:profileStore.storeId,name,color}));}
 function complete(){return !profileStoreProblem&&selected().length===4&&new Set(ids).size===4&&profileStore.storeId===state.storeId;}
 function stampRoster(){
  const p=slots(),key=JSON.stringify(p.map(v=>v?[v.id,v.name,v.color]:null));
  if(key!==state.lastPicker){const focus=document.activeElement?.closest('[data-tournament-slot],[data-tournament-create]');state.lastPicker=key;$('qt-roster').innerHTML=QuipTournamentView.picker(p);if(focus)($('qt-roster').querySelector(focus.hasAttribute('data-tournament-create')?'[data-tournament-create]':'[data-tournament-slot="'+focus.dataset.tournamentSlot+'"]'))?.focus({preventScroll:true});}
 }
 const goal=()=>ruTurns(state.length)+' в партии · '+ruTurns(3*state.length)+' за турнир';
 function paint(){
  if(!state.active)return;
  const step=Number(scene.querySelector('[data-wizard-step][aria-current=step]')?.dataset.wizardStep||1),full=complete();
  scene.classList.add('qt-wizard');
  for(const [id,on]of [['wizard-format-duel',false],['wizard-format-teams',false],['wizard-format-tournament',true]])$(id).setAttribute('aria-pressed',String(on));
  $('wizard-players').hidden=true;$('wizard-award').hidden=true;if($('team-setup'))$('team-setup').hidden=true;
  $('wizard-finish').hidden=true;panel.hidden=false;length.hidden=false;stampRoster();
  $('qt-roster-error').hidden=!profileStoreProblem;$('qt-roster-error').textContent=profileStoreProblem||'';
  length.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.tournamentRounds===state.length)));
  $('qt-length-total').textContent=goal();
  const poolNote=$('qt-pool-notice'),limited=baseContentPackSelection(options.contentPack)?.id!=='general'||!!validateGeneralCategorySelection(options.contentPack)?.excluded.length;
  poolNote.hidden=!limited;if(limited)poolNote.textContent='В узкой подборке задания выбранного режима и сложности могут закончиться. Тогда возможны повторы.';
  const next=$('wizard-next');next.disabled=step===2&&!full||step===3&&!options.modes.length;
  const caption=$('wizard-footer-caption');caption.textContent=step===2?(full?'Общие правила для трёх партий':'Выберите четырёх разных игроков'):goal();
  const rs=Array.from($('wizard-summary').children);for(const row of rs){
   const key=row.dataset.qnKey||row.querySelector('dt')?.textContent,dd=row.querySelector('dd');
   if(key==='Цель'&&dd)dd.textContent=goal();
   else if(key==='Очки получает'&&dd)dd.textContent='Пара в партии; личные места по итогам трёх встреч.';
  }
  startButton.textContent='Начать турнир';startButton.disabled=state.starting||!full||!options.modes.length||!$('setup-mode-notice').hidden||!!setupCategoryProblem(options.contentPack);
 }
 function leave(){
  if(!state.active)return;
  flushSetupRangeWrite();state.active=false;options=state.base;state.base=null;
  scene.classList.remove('qt-wizard');panel.hidden=true;length.hidden=true;$('wizard-finish').hidden=false;
  $('wizard-next').disabled=false;button.setAttribute('aria-pressed','false');
  startButton.textContent=normalStart;$('wizard-players').hidden=false;$('wizard-award').hidden=false;
 }
 function enter(){
  if(state.active)return;
  if(!controller()||!globalThis.QuipTournamentView){toast('Турнир недоступен. Обновите игру, когда появится сеть.');return;}
  flushSetupRangeWrite();
  // Preserve the actual wizard choices as the source for the tournament,
  // but preserve the exact duel draft separately for returning to 1x1.
  const source=copy(options);
  if(globalThis.QuipTeams?.active)QuipTeams.leaveSetup();
  try{readProfileStore();}catch{}if(state.storeId&&profileStore?.storeId!==state.storeId)ids.fill(null);
  state.storeId=profileStore?.storeId??null;state.base=options;options=QuipTeamsEngine.optionsFor(source);
  options.finishType='rounds';options.rounds=state.length;state.active=true;
  renderOptions();paint();
 }
 // The repeat button may refer to a legacy tournament whose only active
 // mode was the now unavailable numerical mode. Route to the native wizard
 // with its participant selection intact instead of inventing new modes.
 function rematchDraft(profileIds,raw,storeId){
  if(state.active)leave();
  setScene('setup');
  enter();
  if(!state.active)return false;
  try{readProfileStore();}catch{}
  if(!profileStore||profileStoreProblem||profileStore.storeId!==storeId||!Array.isArray(profileIds)||profileIds.length!==4||new Set(profileIds).size!==4||profileIds.some(id=>!profileStore.profiles.some(p=>p.id===id))){
   toast('Выберите четырёх разных доступных игроков.');return false;
  }
  state.storeId=storeId;ids.splice(0,ids.length,...profileIds);
  state.length=raw.rounds;
  options=QuipTeamsEngine.optionsFor(copy(raw));options.finishType='rounds';options.rounds=state.length;
  renderOptions();setScene('advanced');paint();
  return true;
 }
 function target(t){return state.active&&t?.format==='tournament'&&Number.isInteger(t.slot)&&t.slot>=-1&&t.slot<4;}
 function unavailable(t,id){return !target(t)||ids.some((v,i)=>i!==t.slot&&v===id);}
 function select(t,id){
  if(!target(t)||!profileStore?.profiles.some(p=>p.id===id)||unavailable(t,id))return false;
  if(state.storeId&&profileStore.storeId!==state.storeId){toast('Список профилей изменился. Выберите участников заново.');ids.fill(null);}
  state.storeId=profileStore.storeId;if(t.slot!==-1)ids[t.slot]=id;else toast('Профиль создан. Выберите строку турнира, чтобы заменить участника.');
  paint();return true;
 }
 function clear(t){if(!target(t)||t.slot===-1)return false;ids[t.slot]=null;paint();return true;}
 function disambiguate(p){
  const same=profileStore.profiles.filter(x=>profileNameKey(x.name)===profileNameKey(p.name));if(same.length<2)return '';
  const position=same.findIndex(x=>x.id===p.id)+1;return '<small>'+escapeHTML(QUIP_PROFILE_COLOR_NAMES[p.color])+' · '+position+' из '+same.length+'</small>';
 }
 function payload(){return {players:selected(),storeId:state.storeId,options:copy({...options,finishType:'rounds',rounds:state.length}),edition:options.contentPack?.version};}
 panel.addEventListener('click',e=>{
  const pick=e.target.closest('[data-tournament-slot],[data-tournament-create]');if(!pick)return;
  const adding=pick.hasAttribute('data-tournament-create'),i=adding?slots().indexOf(null):+pick.dataset.tournamentSlot;
  openProfilePanel({format:'tournament',slot:i});
  if(adding){profilePanelMode='create';renderProfilePanel();}
 });
 length.addEventListener('click',e=>{const b=e.target.closest('[data-tournament-rounds]');if(!b)return;state.length=+b.dataset.tournamentRounds;options.rounds=state.length;renderOptions();});
 button.addEventListener('click',enter);
 for(const id of ['wizard-format-duel','wizard-format-teams'])$(id).addEventListener('click',()=>{if(state.active){leave();renderOptions();}},true);
 scene.addEventListener('quip:setup-rendered',paint);
 document.addEventListener('quip:setup-values',paint);
 startButton.addEventListener('click',async e=>{
  if(!state.active)return;e.preventDefault();e.stopImmediatePropagation();if(state.starting)return;
  try{
   readProfileStore();if(!complete()){paint();toast('Выберите четырёх разных доступных игроков.');return;}
   if(!scene.querySelector('[data-wizard-step="4"][aria-current=step]'))return;
   flushSetupRangeWrite();
   if(!options.modes.length||!$('setup-mode-notice').hidden||setupCategoryProblem(options.contentPack)){paint();return;}
   const draft=payload();state.starting=true;paint();
   // Keep the draft and its controls until the controller succeeds. setScene
   // then leaves this setup exactly once, restoring the ordinary options.
   const ok=await controller().start(draft.players.map(p=>p.id),draft.options);
   if(ok!==false&&activeScene!=='wizard'&&state.active)leave();
  }catch(err){toast(err.message||'Не удалось начать турнир.');}
  finally{state.starting=false;paint();}
 },true);
 window.addEventListener('storage',e=>{if(state.active&&e.key===QUIP_PROFILES_KEY){try{readProfileStore();}catch{}paint();}});
 // The published ordinary home keeps its historical controls until there is
 // tournament data. With a tournament, a single Continue owns all live slots.
 const modal=document.createElement('div');modal.id='tournament-continue-dialog';modal.className='dialog-backdrop';modal.hidden=true;
 modal.innerHTML='<section class="dialog qt-resume-sheet" role="dialog" aria-modal="true" aria-labelledby="tournament-resume-title"><h2 id="tournament-resume-title">Продолжить</h2><p>Выберите игру на этом устройстве.</p><div id="qt-resume-list"></div><button id="qt-resume-close" type="button" class="button button-secondary">Закрыть</button></section>';
 document.body.append(modal);
 const phaseText={draw:'Жеребьёвка',playing:'Идёт партия',review:'Проверка результата',tiebreak:'Тай-брейк',between:'Смена напарников',completed:'Итоги'};
 function tournamentDetail(t){const stage=phaseText[t.phase]||'Продолжить турнир',score=homeScore(t.nativeRecord?.game?.scores||t.record?.game?.scores);return [stage,Number.isInteger(t.matchIndex)&&t.phase!=='completed'?'Партия '+(t.matchIndex+1)+' из 3':'',score].filter(Boolean).join(' · ');}
 function entries(){
  const summary=controller()?.summary();if(!summary?.active&&!summary?.lastCompleted&&summary?.status!=='blocked')return [];
  const rows=[];
  if(summary.active)rows.push({id:'tournament',label:'Турнир',detail:tournamentDetail(summary.active),open:()=>controller().resume()});
  else if(summary.status==='blocked')rows.push({id:'tournament',label:'Восстановить турнир',detail:'Турнирное сохранение защищено',open:()=>controller().resume()});
  if(hasUnfinishedGame())rows.push({id:'duel',label:'1 на 1',detail:homeScore(game.scores),open:()=>continueGame()});
  const teamButton=$('continue-teams');
  if(teamButton&&!teamButton.closest('[hidden]')){const rec=globalThis.QuipTeams?.record();rows.push({id:'teams',label:rec?'2 на 2':'Восстановить 2 на 2',detail:rec?homeScore(rec.game.scores):'Сохранение защищено',open:()=>QuipTeams.continue()});}
  if(summary.lastCompleted)rows.push({id:'last',label:'Итоги турнира',detail:'Последний завершённый турнир',open:()=>controller().showLast()});
  return rows;
 }
 function paintHome(){
  if(activeScene!=='home')return;
  const list=entries(),home=$('scene-home'),cont=$('continue-game');home.classList.toggle('qt-resume-active',!!list.length);
  if(!list.length)return;
  cont.disabled=false;cont.setAttribute('aria-disabled','false');$('gp-duel-score').textContent=list.length===1?[list[0].label,list[0].detail].join(' · '):list.map(r=>r.label).join(' · ');
 }
 let focus=null,wasInert=false;
 function closeModal(restore=true){if(modal.hidden)return;modal.hidden=true;document.querySelector('.site-shell').inert=wasInert;if(restore)focus?.focus({preventScroll:true});focus=null;}
 function openModal(rows){
  focus=document.activeElement;const shell=document.querySelector('.site-shell');wasInert=shell.inert;shell.inert=true;
  $('qt-resume-list').innerHTML=rows.map(r=>'<button type="button" class="qt-resume-item" data-resume="'+r.id+'"><b>'+escapeHTML(r.label)+'</b><small>'+escapeHTML(r.detail)+'</small></button>').join('');
  modal.hidden=false;modal.querySelector('[data-resume]').focus({preventScroll:true});
 }
 $('continue-game').addEventListener('click',e=>{
  const list=entries();if(!list.length)return;e.preventDefault();e.stopImmediatePropagation();
  if(list.length===1){list[0].open();return;}openModal(list);
 },true);
 modal.addEventListener('click',e=>{
  const choice=e.target.closest('[data-resume]');if(choice){const item=entries().find(r=>r.id===choice.dataset.resume);closeModal(!item);if(item)item.open();}
  else if(e.target===modal||e.target.closest('#qt-resume-close'))closeModal();
 });
 document.addEventListener('keydown',e=>{if(modal.hidden)return;const buttons=[...modal.querySelectorAll('button')];if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeModal();}else if(e.key==='Tab'&&(e.shiftKey?document.activeElement===buttons[0]:document.activeElement===buttons.at(-1))){e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();}},true);
 window.addEventListener('popstate',e=>{if(modal.hidden)return;e.stopImmediatePropagation();closeModal();backGuardArmed=false;armBrowserBackGuard();},true);
 function refreshHome(){if(activeScene==='home')updateContinue();}
 window.addEventListener('quip:tournament-updated',refreshHome);document.addEventListener('quip:tournament-updated',refreshHome);
 globalThis.QuipTournamentSetup=Object.freeze({get active(){return state.active;},complete,selected,payload,paint,paintHome,leave,enter,rematchDraft,isProfileTarget:target,selectedId:t=>ids[t?.slot]??null,unavailable,select,clear,disambiguate});
 button.disabled=!controller();paintHome();
})();
