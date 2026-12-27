'use strict';
// Extend the first step of the existing mobile wizard; no listeners on timers,
// storage or the gameplay canvas. Returning to a round never rebuilds its card.
(()=>{
 if(typeof document.createElement!=='function'||typeof QuipExpansion07==='undefined')return;
 const packs=QuipExpansion07.packs,holiday=packs.find(p=>p.id==='cx-new-year');
 if(!holiday)return;
 const taskLabel=n=>n.toLocaleString('ru-RU')+' '+ruCountText(n,['задание','задания','заданий']).split(' ').at(-1);
 const thematic=$('thematic-game'),button=document.createElement('button');
 button.type='button';button.id='new-year-game';button.className='game-type-choice collection-holiday';
 const snow='<svg class="holiday-art" width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="2.4" d="M24 5v38M7.5 14.5l33 19M7.5 33.5l33-19"/><path stroke-width="2" d="m18.7 9 5.3 5.2L29.3 9m-10.6 30 5.3-5.2 5.3 5.2M8.8 20.6l7.1-1.6-2-7.2m25.3 15.6L32.1 29l2 7.2M8.8 27.4l7.1 1.6-2 7.2m25.3-15.6L32.1 19l2-7.2"/></g><circle cx="24" cy="24" r="3" fill="currentColor"/></svg>';
 button.innerHTML='<span class="choice-number" aria-hidden="true">'+snow+'</span><strong>Новый год</strong><span class="choice-count">'+taskLabel(holiday.criteria.cardIds.length)+'</span><span class="holiday-copy">'+escapeHTML(holiday.description)+'</span><span class="choice-next" aria-hidden="true">→</span>';
 button.addEventListener('click',()=>selectTheme(holiday.id,1));thematic.before(button);
 thematic.querySelector('strong').textContent='Тематические подборки';
 const number=thematic.querySelector('.choice-number')?.firstChild;if(number?.nodeType===3)number.textContent='03';
 const describeCount=n=>ruCountText(n,['подборка','подборки','подборок']);
 const classicRender=renderGameTypeCounts;
 renderGameTypeCounts=function(){classicRender();try{
  const themes=gameTypeCountSnapshot().themes.filter(({pack,available})=>pack.enabled&&(available||configurableEditorialTheme(pack)));
  $('thematic-content-count').textContent=describeCount(themes.length+packs.filter(p=>p!==holiday).length);
 }catch{}};
 const search=document.createElement('label');search.className='collection-search';
 search.innerHTML='<span>Найти подборку</span><input id="collection-search" type="search" placeholder="Например, кухня" autocomplete="off" maxlength="60">';
 const note=document.createElement('p');note.className='collection-empty';note.id='collection-empty';note.setAttribute('role','status');note.hidden=true;note.textContent='Нет подборок с таким названием.';
 const lookup=t=>String(t).normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
 function filter(){const q=lookup(search.querySelector('input').value);let hits=0;
  for(const node of $('theme-list').querySelectorAll('[data-theme]')){const name=node.querySelector('strong').textContent;node.hidden=!!q&&!lookup(name).includes(q);if(!node.hidden)hits++;}
  note.hidden=hits>0;
 }
 search.addEventListener('input',filter);
 const original=renderThemes;
 renderThemes=function(){
  original();
  $('themes-caption').textContent='Вся партия пройдёт на выбранную тему.';
  const list=$('theme-list');list.classList.add('collection-library');
  // Do not lose the event delegation installed on this list by the original menu.
  const legacy=[...list.querySelectorAll('[data-theme]')];
  for(const node of legacy){
   const pack=getContentPack({id:node.dataset.theme,version:Number(node.dataset.version)}),status=node.querySelector('span');
   if(!pack.enabled&&packs.some(p=>lookup(p.name)===lookup(pack.name))){node.remove();continue;}if(!node.disabled&&pack.enabled)status.textContent=taskLabel(contentPackCount(pack));
   const descriptions={animals:'Звери, птицы и другие обитатели планеты.',geography:'Страны, места и природные ориентиры.',science:'Открытия, вещества и явления.'};if(descriptions[pack.id]){const d=document.createElement('small');d.textContent=descriptions[pack.id];node.append(d);}
   const ico=document.createElement('i');ico.className='collection-icon';ico.setAttribute('aria-hidden','true');ico.textContent=({animals:'♞',geography:'◎',science:'⚗'})[pack.id]||'◇';node.prepend(ico);
  }
  for(const pack of packs.filter(p=>p!==holiday)){
   const tile=document.createElement('button');tile.type='button';tile.className='theme-choice collection-tile';tile.dataset.theme=pack.id;tile.dataset.version=String(pack.version);
   tile.innerHTML='<i class="collection-icon" aria-hidden="true">'+escapeHTML(pack.icon)+'</i><strong>'+escapeHTML(pack.name)+'</strong><span class="collection-size">'+taskLabel(pack.criteria.cardIds.length)+'</span><small>'+escapeHTML(pack.description)+'</small>';list.append(tile);
  }
  // The catalog opens on actionable new themes; retained legacy/coming-soon
  // entries remain searchable and do not interrupt the list of playable choices.
  for(const node of legacy.filter(n=>n.isConnected).sort((a,b)=>Number(a.disabled)-Number(b.disabled)))list.append(node);
  list.before(search);list.after(note);search.querySelector('input').value='';filter();
 };
 $('scene-wizard').addEventListener('quip:setup-rendered',()=>{
  let pack;try{pack=getContentPack(options.contentPack);}catch{return;}
  const on=QuipExpansion07.isCollection(pack),summary=$('wizard-pack-current');
  if(summary)summary.dataset.collection=on?pack.id:'';
  const notice=$('collection-mode-note')||document.createElement('p');
  if(!notice.id){notice.id='collection-mode-note';notice.className='collection-mode-note';$('wizard-modes').before(notice);}
  if(on){const msg='В этой подборке только слова: «Напой», «Данетки» и «Примерно» недоступны.';if(notice.textContent!==msg)notice.textContent=msg;}notice.hidden=!on;
 });
 renderGameTypeCounts();
})();
