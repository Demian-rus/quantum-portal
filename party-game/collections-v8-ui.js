'use strict';
// Only setup nodes are touched. Selection is a draft until explicitly applied.
(()=>{
 if(typeof document.createElement!=='function')return;
 const api=QuipExpansion08,hol=api.packs.find(p=>p.id==='cx-new-year'),legacy=api.legacy;
 const catalog=[...api.packs,...legacy.map(id=>getContentPack(latestContentPackSelection(id)))],all=new Map(catalog.map(p=>[p.id,p]));
 const store='kvip.collection-draft.v8',norm=s=>s.normalize('NFKC').toLowerCase().replace(/ё/g,'е').trim();
 const words=n=>n.toLocaleString('ru-RU')+' '+ruCountText(n,['задание','задания','заданий']).split(' ').at(-1),themes=n=>ruCountText(n,['тема','темы','тем']),esc=escapeHTML;
 let selected=new Set(),priority=null,filter='',open=false,dirty=false;
 try{const j=JSON.parse(localStorage.getItem(store));if(Array.isArray(j?.ids)&&j.ids.every(x=>all.has(x))){selected=new Set(j.ids);priority=selected.has(j.priority)?j.priority:null;}}catch{}
 function persistDraft(){try{localStorage.setItem(store,JSON.stringify({ids:[...selected],priority}));}catch{}}
 const card=document.createElement('button');card.type='button';card.id='new-year-game';card.className='game-type-choice collection-holiday';card.innerHTML='<span class="choice-number" aria-hidden="true"><svg class="holiday-art" width="46" height="46" viewBox="0 0 48 48" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="2.4" d="M24 5v38M7.5 14.5l33 19M7.5 33.5l33-19"/><path stroke-width="2" d="m18.7 9 5.3 5.2L29.3 9m-10.6 30 5.3-5.2 5.3 5.2M8.8 20.6l7.1-1.6-2-7.2m25.3 15.6L32.1 29l2 7.2M8.8 27.4l7.1 1.6-2 7.2m25.3-15.6L32.1 19l2-7.2"/></g><circle cx="24" cy="24" r="3" fill="currentColor"/></svg></span><strong>Новый год</strong><span class="choice-count">'+words(hol.unionSize)+'</span><span class="holiday-copy">'+esc(hol.description)+'</span><span class="choice-next" aria-hidden="true">→</span>';card.onclick=()=>selectTheme(hol.id,2);$('thematic-game').before(card);$('thematic-game').querySelector('strong').textContent='Тематические подборки';
 const number=$('thematic-game').querySelector('.choice-number')?.firstChild;if(number?.nodeType===3)number.textContent='03';
 const choiceDesc=$('thematic-game').querySelector(':scope > strong + span');if(choiceDesc)choiceDesc.textContent='Одна или несколько тем · единая колода';
 const native=()=>gameTypeCountSnapshot().themes, extras=new Map();
 const playable=t=>!!t.pack.enabled&&(t.available||configurableEditorialTheme(t.pack));
 const renderOld=renderGameTypeCounts;renderGameTypeCounts=function(){renderOld();$('thematic-content-count').textContent=ruCountText(api.packs.length+native().filter(playable).length,['подборка','подборки','подборок']);};
 const list=$('theme-list'),toolbar=document.createElement('section'),footer=document.createElement('section');
 toolbar.className='mix-toolbar';footer.className='mix-footer';toolbar.innerHTML='<label class="collection-search"><span>Найти подборку</span><input id="collection-search" type="search" autocomplete="off" placeholder="Например, кухня" maxlength="80"></label><details id="mix-quick"><summary>Готовые смеси</summary><div id="mix-presets"></div></details><div class="mix-selected"><strong id="mix-total" aria-live="polite"></strong><button id="mix-clear" type="button">Очистить</button></div><div id="mix-chips" aria-label="Выбранные темы"></div><label id="mix-priority-box" hidden>Основная тема<select id="mix-priority"></select></label>';
 footer.innerHTML='<p id="collection-empty" role="status" hidden>По этому запросу подборок нет. Выбор сохранён.</p><p id="mix-capacity"></p><button id="mix-apply" class="button button-primary" type="button">Продолжить</button>';
 const desc={animals:'Звери, птицы и обитатели планеты.',geography:'Страны, места и природные ориентиры.',science:'Открытия, вещества и явления.'},icons={animals:'♞',geography:'◎',science:'⚗'};
 const presets=[['Новогодний вечер',['cx-new-year','cx-kitchen','cx-actions']],['Семейный вечер',['cx-home','cx-nature','cx-school','cx-kitchen']],['Весёлая компания',['cx-funny-actions','cx-emotions','cx-entertainment']],['Эрудиты',['science','cx-history','cx-space','geography']],['Современный мир',['cx-tech','cx-video-games','cx-entertainment']],['Приключения',['cx-travel','cx-fantasy','cx-nature']],['Активная игра',['cx-sport','cx-actions','cx-professions']]];
 function draft(){return selected.size?api.compose([...selected],priority):null;}
 function totals(){const s=draft();return s?contentPackCount(s):0;}
 function state(){const n=totals();$('mix-total').textContent=selected.size?themes(selected.size)+' · '+words(n)+' без повторов':'Выберите одну или несколько тем';$('mix-clear').disabled=!selected.size;$('mix-apply').disabled=!selected.size;
  $('mix-chips').innerHTML=[...selected].map(id=>'<button type="button" data-remove="'+esc(id)+'" aria-label="Убрать '+esc(api.name(id))+'">'+(priority===id?'★ ':'')+esc(api.name(id))+' ×</button>').join('');
  $('mix-priority-box').hidden=selected.size<2;$('mix-priority').innerHTML='<option value="">Поровну, с учётом размера</option>'+[...selected].map(id=>'<option value="'+esc(id)+'"'+(priority===id?' selected':'')+'>'+esc(api.name(id))+'</option>').join('');
  $('mix-capacity').textContent=!n?'':selected.size>1?'Только обычные слова. Совпадающие задания считаются один раз.':legacy.includes([...selected][0])?'В одиночной теме доступны её собственные режимы. В смеси используются только слова.':'Режимы и сложность настраиваются дальше.';
  for(const node of list.querySelectorAll('[data-theme]')){if(!node.querySelector('.mix-check'))continue;const on=selected.has(node.dataset.theme);node.setAttribute('aria-pressed',String(on));node.querySelector('.mix-check').textContent=on?'✓':'+';}
  const next=$('wizard-next');if(open){const cap=$('wizard-footer-caption');if(cap){cap.textContent=selected.size?themes(selected.size)+' · '+words(n):'Сначала отметьте темы';}if(isOpen())$('wizard-title').textContent='Выберите темы';next.disabled=!selected.size;next.setAttribute('aria-label','Продолжить с выбранными темами');}}
 function apply(){if(!selected.size)return;const s=draft();open=false;$('wizard-next').disabled=false;$('wizard-next').removeAttribute('aria-label');selectTheme(s.id,s.version);}
 function changed(){dirty=true;if(!selected.has(priority)||selected.size<2)priority=null;persistDraft();state();}
 function toggle(id){if(!all.has(id))return;selected.has(id)?selected.delete(id):selected.add(id);changed();}
 function search(){filter=norm($('collection-search').value);let k=0;for(const node of list.querySelectorAll('[data-theme]')){const p=all.get(node.dataset.theme)||extras.get(node.dataset.theme)?.pack;if(!p)continue;node.hidden=!!filter&&!norm(p.name+' '+(p.description||desc[p.id]||'')).includes(filter);if(!node.hidden)k++;} $('collection-empty').hidden=!!k;}
 renderThemes=function(){open=true;const info=api.selectionInfo(options.contentPack);if(!dirty&&!selected.size&&info){selected=new Set(info.ids);priority=info.priority;}
  const nativeRows=native(), labels=new Set(catalog.map(p=>norm(p.name)));
  extras.clear();for(const t of nativeRows){if(!all.has(t.pack.id)&&(playable(t)||!labels.has(norm(t.pack.name))))extras.set(t.pack.id,t);}
  function tile(p,extra){const on=extra?playable(extra):true,old=legacy.includes(p.id),count=old||extra?on?contentPackCount(p):0:p.unionSize;
   return '<button class="theme-choice collection-tile" type="button" data-theme="'+esc(p.id)+'" data-version="'+p.version+'" '+(extra?on?'':'disabled aria-disabled="true"':'aria-pressed="false"')+'><i class="collection-icon" aria-hidden="true">'+esc(p.icon||icons[p.id]||'◇')+'</i><strong>'+esc(p.name)+'</strong>'+(extra?'':'<span class="mix-check" aria-hidden="true">+</span>')+'<small><span class="collection-size">'+(on?words(count):'Скоро')+'</span>'+(old?' · '+ruCountText(api.size(p.id),['слово','слова','слов'])+' для смеси':'')+(p.description||desc[p.id]?' · '+esc(p.description||desc[p.id]):'')+'</small></button>';}
  list.classList.add('collection-library');list.innerHTML=catalog.map(p=>tile(p)).join('')+[...extras.values()].sort((a,b)=>Number(playable(b))-Number(playable(a))).map(t=>tile(t.pack,t)).join('');
  list.before(toolbar);list.after(footer);$('themes-caption').textContent='Отметьте темы для одной партии. Повторный тап убирает тему.';
  $('mix-presets').innerHTML=presets.map(([n,ids],i)=>ids.every(id=>all.has(id))?'<button type="button" data-preset="'+i+'">'+esc(n)+'</button>':'').join('');$('collection-search').value=filter;search();state();};
 list.addEventListener('click',ev=>{const b=ev.target.closest('[data-theme]');if(!b)return;ev.stopImmediatePropagation();const extra=extras.get(b.dataset.theme);if(extra){if(playable(extra)){open=false;selectTheme(extra.pack.id,extra.pack.version);}return;}toggle(b.dataset.theme);},true);
 toolbar.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.remove)toggle(b.dataset.remove);else if(b.id==='mix-clear'){selected.clear();changed();}else if(b.hasAttribute('data-preset')){selected=new Set(presets[+b.dataset.preset][1]);changed();}});
 toolbar.addEventListener('input',ev=>{if(ev.target.id==='collection-search')search();});
 toolbar.addEventListener('change',ev=>{if(ev.target.id==='mix-priority'){priority=ev.target.value||null;changed();}});
 footer.addEventListener('click',ev=>{if(ev.target.closest('#mix-apply'))apply();});
 const isOpen=()=>!$('wizard-themes').hidden&&activeScene==='wizard'&&!$('wizard-themes').closest('[hidden]');
 $('wizard-next').addEventListener('click',ev=>{if(isOpen()){ev.stopImmediatePropagation();apply();}},true);
 $('scene-wizard').addEventListener('click',ev=>{if(isOpen()&&ev.target.closest('[data-wizard-step]')&&Number(ev.target.closest('[data-wizard-step]').dataset.wizardStep)>1){ev.stopImmediatePropagation();apply();}},true);
 const originalScene=setScene;setScene=function(next){if(next!=='themes'&&open){open=false;$('wizard-next').disabled=false;}return originalScene(next);};
 function details(){if(!isOpen()&&open){open=false;$('wizard-next').disabled=false;$('wizard-next').removeAttribute('aria-label');}if(isOpen()){open=true;if($('mix-total'))state();}
  const s=options.contentPack,info=api.selectionInfo(s),oldRow=$('mix-summary-priority'),main=$('wizard-pack-current');
  if(info?.priority){const label=api.name(info.priority),txt='Основная тема: '+label;if(main&&!main.textContent.endsWith(txt))main.textContent+=' · '+txt;
   if(!oldRow){const row=document.createElement('div');row.id='mix-summary-priority';row.innerHTML='<dt>Основная тема</dt><dd>'+esc(label)+'</dd>';$('wizard-summary').firstElementChild?.after(row);}else oldRow.lastElementChild.textContent=label;
  }else if(oldRow)oldRow.remove();
const note=$('collection-mode-note')||document.createElement('p');if(!note.id){note.id='collection-mode-note';note.className='collection-mode-note';$('wizard-modes').before(note);}note.hidden=!info;if(!info)return;
  const settings={...options,...setupEditorialPolicy(),...setupSongPolicy(options)},freq=[],levels=options.difficulty==='mixed'?['easy','medium','hard']:[options.difficulty];
  for(const mode of options.modes.filter(m=>['talk','mime','draw','blitz','secret'].includes(m))){let low=Infinity;for(const tier of levels)if(mode==='secret'){const methods=editorialSecretMethods(s,settings,tier);if(!methods.length)low=0;else for(const method of methods)low=Math.min(low,editorialAvailability(s,settings,mode,tier,method).count);}else low=Math.min(low,editorialAvailability(s,settings,mode,tier).count);if(low<50)freq.push(getModeConfig(mode).title+': '+low+' ('+(low<10?'очень мало':low<20?'мало':low<30?'небольшой запас':'ограниченный запас')+')');}
  const msg='Только слова: «Напой», «Данетки» и «Примерно» недоступны.'+(freq.length?' Возможны повторы в длинной партии. Минимальный запас при этих настройках: '+freq.join('; ')+'.':'');if(note.textContent!==msg)note.textContent=msg;}
 // The team controller swaps durable format contexts. A *new wizard* source
 // was chosen before the format and must not be replaced by an old party's
 // source/settings. Keep old records and archives untouched; only repair the
 // setup draft, synchronously before paint, in either direction.
 for(const id of ['wizard-format-teams','wizard-format-duel']){
  const b=$(id);let ref=null;
  b.addEventListener('click',()=>{ref=b.getAttribute('aria-pressed')==='false'&&activeScene==='wizard'?options.contentPack:null;},true);
  b.addEventListener('click',()=>{const source=ref;ref=null;if(!source||b.getAttribute('aria-pressed')!=='true'||activeScene!=='wizard')return;
   const now=options.contentPack;if(source.id===now.id&&source.version===now.version)return;
   options=packSetupSettings(source,options);renderOptions();});
 }
 $('scene-wizard').addEventListener('quip:setup-rendered',()=>queueMicrotask(details));renderGameTypeCounts();
})();
