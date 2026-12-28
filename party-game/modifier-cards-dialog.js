'use strict';
// Transient modal: no changes to match state or storage. The existing timer is authoritative.
let modifierCardSession=null,modifierCardBackPending=false;
const MODIFIER_CARD_HISTORY="__quipModifierCard";
function modifierCardIsOpen(){return !!modifierCardSession;}
function modifierCardRoundMatches(){
 const s=modifierCardSession;
 return !!s&&activeScene==='game'&&game?.current&&s.match===(game.matchId||game)&&s.round===game.roundIndex&&['task','countdown','play','judge'].includes(game.phase)&&!(game.phase==='judge'&&s.phase!=='judge');
}
function modifierCardHideTask(){
 const card=$('play-content').querySelector?.('.challenge-card');
 if(card){card.outerHTML=taskMarkup(true);const hidden=$('play-content').querySelector?.('.challenge-card');hidden?.setAttribute('aria-hidden','true');}
 const answer=$('play-content').querySelector?.('.judge-copy .score-note b');
 if(answer)answer.textContent='Задание скрыто';
}
function fitModifierCard(){
 const s=modifierCardSession;if(!s)return;const dialog=s.layer.querySelector('.mc-live-dialog'),timer=$('play-content').querySelector?.('.timer-ring');
 dialog.style.removeProperty('position');dialog.style.removeProperty('top');dialog.style.removeProperty('max-height');
 const badge=s.layer.querySelector('.mc-live-clock');badge.hidden=true;
 if(!timer)return;const t=timer.getBoundingClientRect(),m=dialog.getBoundingClientRect();
 if(t.bottom<=m.top||t.right<=m.left||t.left>=m.right)return;
 const floor=Math.ceil(t.bottom+10),available=innerHeight-floor-12;
 if(innerHeight>innerWidth&&available>=180){dialog.style.position='absolute';dialog.style.top=floor+'px';dialog.style.maxHeight=available+'px';}
 else{badge.hidden=false;badge.textContent=timer.querySelector('.play-timer')?.textContent||'';}
}
function syncModifierCard(){
 if(!modifierCardSession)return;
 if(!modifierCardRoundMatches()){closeModifierCard(false,false);return;}
 modifierCardHideTask();fitModifierCard();
}
function openModifierCard(index,trigger){
 if(modifierCardSession||modifierCardBackPending||activeScene!=='game'||game?.current?.feedbackHold||!['task','countdown','play','judge'].includes(game?.phase))return false;
 const c=game.current,rules=QuipModifierCards.roundRules(c),r=rules[index];
 if(!r||gpBriefPending(c)&&r.actor!=='guesser')return false;
 const info=QuipModifierCards.describe(r,c);
 if(!info)return false;
 const shell=document.querySelector('.site-shell');
 if(shell?.inert)return false;
 const layer=document.createElement('div');layer.id='modifier-card-backdrop';layer.className='mc-live-layer';
 layer.innerHTML='<section class="mc-live-dialog" role="dialog" aria-modal="true" aria-labelledby="modifier-card-title"><header class="mc-live-head"><span>УСЛОЖНЕНИЕ'+(rules.length>1?' '+(index+1)+' / '+rules.length:'')+'</span><span class="mc-live-clock" hidden></span><button type="button" class="mc-live-close" aria-label="Закрыть">×</button></header><h2 id="modifier-card-title">'+escapeHTML(info.title)+'</h2><p>'+escapeHTML(info.rule)+'</p>'+(info.example?'<span class="mc-live-example-label">ПРИМЕР</span><p class="mc-live-example">'+escapeHTML(info.example)+'</p>':'')+'<button type="button" class="mc-live-confirm">Понятно</button></section>';
 modifierCardSession={match:game.matchId||game,round:game.roundIndex,phase:game.phase,layer,shell,index,trigger,history:false};
 try{window.history.pushState({...window.history.state,[MODIFIER_CARD_HISTORY]:true},'',window.location.href);modifierCardSession.history=true;}catch{}
 shell.inert=true;modifierCardHideTask();document.body.append(layer);
 layer.querySelector('.mc-live-close').addEventListener('click',()=>closeModifierCard());
 layer.querySelector('.mc-live-confirm').addEventListener('click',()=>closeModifierCard());
 fitModifierCard();window.addEventListener('resize',fitModifierCard);modifierCardSession.clock=setInterval(()=>{const badge=layer.querySelector('.mc-live-clock');if(!badge.hidden){const text=$('play-content').querySelector?.('.timer-ring .play-timer')?.textContent||'';if(badge.textContent!==text)badge.textContent=text;}},150);
 layer.querySelector('.mc-live-close').focus({preventScroll:true});
 return true;
}
function closeModifierCard(restore=true,focus=true,fromBack=false){
 const s=modifierCardSession;if(!s)return false;
 const same=modifierCardRoundMatches();modifierCardSession=null;clearInterval(s.clock);window.removeEventListener('resize',fitModifierCard);s.layer.remove();s.shell.inert=false;
 if(!restore&&same)$('play-content').querySelector?.('.challenge-card')?.removeAttribute('aria-hidden');
 if(restore&&same){
  const card=$('play-content').querySelector?.('.challenge-card');
  if(card)card.outerHTML=taskMarkup(!game.current.visible);
  const answer=$('play-content').querySelector?.('.judge-copy .score-note b');
  if(answer&&!taskIsCovered())answer.textContent=game.current.word;
 }
 if(s.history&&!fromBack&&window.history?.state?.[MODIFIER_CARD_HISTORY]){modifierCardBackPending=true;window.history.back();}
 if(focus&&same)(s.trigger?.isConnected?s.trigger:$('play-content').querySelector?.('[data-modifier-card="'+s.index+'"]'))?.focus({preventScroll:true});
 return true;
}
function modifierCardConsumeBack(){
 if(modifierCardBackPending){modifierCardBackPending=false;return true;}
 if(modifierCardSession){closeModifierCard(true,true,true);return true;}
 return false;
}
function registerModifierCards(){
 $('play-content').addEventListener('click',event=>{
  const button=event.target.closest?.('[data-modifier-card]');
  if(button){event.preventDefault();event.stopPropagation();openModifierCard(Number(button.dataset.modifierCard),button);}
 });
 document.addEventListener('keydown',event=>{
  if(!modifierCardSession)return;
  if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();closeModifierCard();return;}
  if(event.key==='Tab'){
   const buttons=[...modifierCardSession.layer.querySelectorAll('button')],first=buttons[0],last=buttons.at(-1);
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  }
 },true);
}
