'use strict';
// The picker edits the v8 draft. Only an explicit wizard advance commits it.
(()=>{
 if(typeof document.createElement!=='function')return;
 const api=QuipExpansion10,hol=api.packs.find(p=>p.id==='cx-new-year'),legacy=api.legacy;
 const catalog=[...api.packs,...legacy.map(id=>getContentPack(latestContentPackSelection(id)))],all=new Map(catalog.map(p=>[p.id,p]));
 const store='kvip.collection-draft.v8',norm=s=>s.normalize('NFKC').toLowerCase().replace(/ё/g,'е').trim();
 const words=n=>n.toLocaleString('ru-RU')+' '+ruCountText(n,['задание','задания','заданий']).split(' ').at(-1),themes=n=>ruCountText(n,['тема','темы','тем']),esc=escapeHTML;
 const liked=n=>n%10===1&&n%100!==11?'Выбрана '+themes(n):n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?'Выбраны '+themes(n):'Выбрано '+themes(n);
 const art=(id,cl='')=>'<svg class="qn-art '+cl+'" aria-hidden="true" focusable="false"><use href="./assets/neon/icons.svg?v=1#'+esc(id)+'"></use></svg>';
 const btn=(id,cls,name,icon)=>'<button type="button" id="'+id+'" class="'+cls+'" aria-label="'+name+'">'+art('ui-'+icon)+'</button>';
 let selected=new Set(),priority=null,filter='',open=false,dirty=false,layer=null,cachedPresetTotals=null,savedFocus=null,background=[];
 try{const j=JSON.parse(localStorage.getItem(store));if(Array.isArray(j?.ids)&&j.ids.every(x=>all.has(x))){dirty=true;selected=new Set(j.ids);priority=selected.size>1&&selected.has(j.priority)?j.priority:null;}}catch{}
 function persistDraft(){try{localStorage.setItem(store,JSON.stringify({ids:[...selected],priority}));}catch{}}
 function draft(){return selected.size?api.compose([...selected],priority):null;}
 function totals(){const s=draft();return s?contentPackCount(s):0;}
 const card=document.createElement('button');card.type='button';card.id='new-year-game';card.className='game-type-choice collection-holiday';card.innerHTML='<span class="choice-number" aria-hidden="true"></span><strong>Новый год</strong><span class="choice-count">'+words(hol.unionSize)+'</span><span class="qn-description holiday-copy">Зимние традиции, забавы и угощения.</span><span class="choice-next" aria-hidden="true"></span>';card.onclick=()=>selectTheme(hol.id,hol.version);$('thematic-game').before(card);
 for(const [id,pic,description] of [['standard-game','hero-standard','Общий словарь и все игровые режимы.'],['new-year-game','hero-new-year',null],['thematic-game','hero-collections','Одна тема или смесь из нескольких.']]){
  const el=$(id),head=el.querySelector('.choice-number'),count=head.querySelector('.choice-count');
  if(count)el.insertBefore(count,el.querySelector('strong').nextSibling);
  head.innerHTML=art(pic)+'<i class="qn-source-check">'+art('ui-check')+'</i>';el.querySelector('.choice-next').innerHTML=art('ui-chevron');
  const desc=el.querySelector(':scope > span:not(.choice-count):not(.choice-number):not(.choice-next)');
  if(desc){desc.classList.add('qn-description');if(description)desc.textContent=description;}
 }
 $('thematic-game').querySelector('strong').textContent='Тематические подборки';
 const native=()=>gameTypeCountSnapshot().themes,extras=new Map(),playable=t=>!!t.pack.enabled&&(t.available||configurableEditorialTheme(t.pack));
 function markSource(){const src=options?.contentPack?.id||'general',on=src==='general'?'standard-game':src===hol.id?'new-year-game':'thematic-game';
  for(const id of ['standard-game','new-year-game','thematic-game']){const el=$(id);if(el){el.classList.toggle('qn-source-current',id===on);if(id===on)el.setAttribute('aria-current','true');else el.removeAttribute('aria-current');}}}
 const renderOld=renderGameTypeCounts;renderGameTypeCounts=function(){renderOld();$('thematic-content-count').textContent=ruCountText(api.packs.length+native().filter(playable).length,['подборка','подборки','подборок']);markSource();};
 const list=$('theme-list'),scene=$('scene-wizard'),toolbar=document.createElement('section'),empty=document.createElement('section'),manage=document.createElement('button');
 toolbar.className='qn-toolbar';toolbar.innerHTML='<div class="qn-search">'+art('ui-search')+'<input id="collection-search" type="search" aria-label="Поиск по темам" autocomplete="off" enterkeyhint="done" placeholder="Поиск по темам" maxlength="80">'+btn('collection-search-clear','qn-search-clear','Сбросить поисковый запрос','clear')+'</div><div class="qn-catalog-line"><h2>Каталог тем</h2><button id="mix-quick" type="button" aria-haspopup="dialog" aria-controls="mix-preset-sheet">'+art('ui-shuffle')+'Готовые наборы</button></div>';
 empty.id='collection-empty';empty.className='qux-empty';empty.setAttribute('role','status');empty.hidden=true;empty.innerHTML='<div class="qux-radar">'+art('ui-search')+'</div><h3>Ничего не найдено</h3><p>Попробуйте другое слово.<br>Выбранные темы сохранены.</p><button class="qux-reset" type="button">Сбросить поиск</button>';
 manage.id='mix-manage';manage.className='qn-manage';manage.type='button';manage.hidden=true;manage.setAttribute('aria-haspopup','dialog');manage.setAttribute('aria-controls','mix-manager');manage.innerHTML='<span id="mix-total" aria-live="polite"><strong></strong><small></small></span>'+art('ui-chevron');
 $('wizard-footer-caption').after(manage);
 const desc={animals:'Звери, птицы и обитатели планеты.',geography:'Страны, места и природные ориентиры.',science:'Открытия, вещества и явления.'};
 const presets=[
  ['Новогодний вечер','Новый год, кухня и действия',['cx-new-year','cx-kitchen','cx-actions']],['Семейный вечер','Дом, природа, школа и кухня',['cx-home','cx-nature','cx-school','cx-kitchen']],
  ['Весёлая компания','Смешные действия, эмоции и кино',['cx-funny-actions','cx-emotions','cx-entertainment']],['Эрудиты','Наука, история, космос и география',['science','cx-history','cx-space','geography']],
  ['Современный мир','Техника, видеоигры и кино',['cx-tech','cx-video-games','cx-entertainment']],['Приключения','Путешествия, фантастика и природа',['cx-travel','cx-fantasy','cx-nature']],['Активная игра','Спорт, действия и профессии',['cx-sport','cx-actions','cx-professions']]];
 const isOpen=()=>!$('wizard-themes').hidden&&activeScene==='wizard'&&!$('wizard-themes').closest('[hidden]');
 const put=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
 function state(){
  const n=totals(),next=$('wizard-next');manage.disabled=!selected.size;manage.setAttribute('aria-label',selected.size?'Управление выбранными темами: '+themes(selected.size)+', '+words(n):'Сначала выберите темы');
  put(manage.querySelector('strong'),selected.size?liked(selected.size):'Темы не выбраны');put(manage.querySelector('small'),selected.size?words(n)+(selected.size>1?' без повторов':''):'Отметьте тему в списке');
  for(const node of list.querySelectorAll('[data-theme][aria-pressed]')){const on=selected.has(node.dataset.theme);if(node.getAttribute('aria-pressed')!==String(on)){node.setAttribute('aria-pressed',String(on));node.querySelector('.mix-check').innerHTML=art(on?'ui-check':'ui-plus');}}
  if(open&&isOpen()){$('wizard-footer-caption').hidden=true;manage.hidden=false;scene.classList.add('qn-in-catalog');put($('wizard-title'),'Выберите темы');next.disabled=!selected.size;next.setAttribute('aria-label','Продолжить с выбранными темами');}
 }
 function clearChrome(){open=false;manage.hidden=true;scene.classList.remove('qn-in-catalog');$('wizard-next').disabled=false;$('wizard-next').removeAttribute('aria-label');}
 function apply(){if(!selected.size)return;const s=draft();if(selectTheme(s.id,s.version)!==false)clearChrome();}
 function changed(){dirty=true;if(!selected.has(priority)||selected.size<2)priority=null;persistDraft();state();}
 function toggle(id){if(!all.has(id))return;selected.has(id)?selected.delete(id):selected.add(id);changed();}
 function search(){const field=$('collection-search');filter=field.value;const term=norm(filter);let hits=0;for(const node of list.querySelectorAll('[data-theme]')){const p=all.get(node.dataset.theme)||extras.get(node.dataset.theme)?.pack;if(!p)continue;node.hidden=!!term&&!norm(p.name+' '+(p.description||desc[p.id]||'')).includes(term);if(!node.hidden)hits++;}empty.hidden=!!hits;$('collection-search-clear').hidden=!filter.length;}
 function resetQuery(){const field=$('collection-search');field.value='';search();field.focus({preventScroll:true});}
 function presetRows(){
  if(!cachedPresetTotals)cachedPresetTotals=presets.map(([, ,ids])=>ids.every(x=>all.has(x))?contentPackCount(api.compose(ids)):0);
  return presets.map(([label,descr,ids],i)=>!cachedPresetTotals[i]?'':'<button class="qux-preset" data-preset="'+i+'" type="button" aria-label="Выбрать набор: '+esc(label)+'"><span class="qux-emblem">'+art('preset-'+i)+'</span><span class="qux-copy"><strong>'+esc(label)+'</strong><span class="qux-hint">'+esc(descr)+'</span><small>'+themes(ids.length)+' <span>·</span> '+words(cachedPresetTotals[i])+'</small></span><i class="qux-tail">'+art('ui-chevron')+'</i></button>').join('');
 }
 function managerRows(){
  if(!selected.size)return '<li class="qux-none">Темы пока не выбраны. Вернитесь в каталог, чтобы добавить их.</li>';
  return [...selected].map(id=>{const p=all.get(id),on=id===priority;
   return '<li class="qux-chosen'+(on?' qux-main':'')+(selected.size===1?' qux-single':'')+'"><span class="qux-emblem">'+art(id)+'</span><span class="qux-copy"><strong>'+esc(p.name)+'</strong><small>'+(on?'<b>Основная</b> <span>·</span> ':'')+words(legacy.includes(id)?(selected.size>1?api.size(id):contentPackCount(p)):contentPackCount(p))+'</small></span>'+(selected.size>1?'<button class="qux-action qux-star" type="button" data-priority="'+esc(id)+'" aria-label="Основная тема: '+esc(p.name)+'" aria-pressed="'+on+'">'+art(on?'ui-star-on':'ui-star')+'</button>':'')+'<button class="qux-action" type="button" data-remove="'+esc(id)+'" aria-label="Убрать тему: '+esc(p.name)+'">'+art('ui-clear')+'</button></li>';}).join('');
 }
 function paintManager(focusType=null,focusId=null){
  const sheet=$('mix-manager');if(!sheet)return;
  const scroll=sheet.querySelector('.qux-scroll'),y=scroll.scrollTop;
  sheet.querySelector('.qux-desc').textContent=selected.size>1?'Звезда отмечает основную тему. Нажмите ещё раз, чтобы снять её.':selected.size?'Одна тема для этой партии.':'Можно выбрать любую доступную тему.';
  sheet.querySelector('.qux-list').innerHTML=managerRows();sheet.querySelector('#mix-clear').disabled=!selected.size;
  sheet.querySelector('.qux-meta strong').textContent=themes(selected.size);
  sheet.querySelector('.qux-meta small').textContent=words(totals())+(selected.size>1?' без повторов':'');
  if(focusType){const target=focusId&&sheet.querySelector('[data-'+focusType+'="'+CSS.escape(focusId)+'"]')||sheet.querySelector('.qux-done');target.focus({preventScroll:true});}scroll.scrollTop=y;
 }
 function closeSheet(restore=true){if(!layer)return false;
  layer.remove();layer=null;for(const el of background)el.inert=false;background=[];const target=savedFocus?.isConnected&&!savedFocus.disabled?savedFocus:$('mix-quick');savedFocus=null;
  if(restore&&isOpen())target?.focus({preventScroll:true});return true;
 }
 function showSheet(kind,trigger){
  if(layer||!isOpen()||(kind==='manager'&&!selected.size))return;
  savedFocus=trigger;const manager=kind==='manager',title=manager?'Выбранные темы':'Готовые наборы';
  layer=document.createElement('div');layer.className='qux-layer';layer.innerHTML='<div class="qux-shade" data-sheet-scrim></div><section id="'+(manager?'mix-manager':'mix-preset-sheet')+'" class="mix-sheet qux-sheet '+(manager?'qux-s-manager':'qux-s-presets')+'" role="dialog" aria-modal="true" aria-labelledby="mix-sheet-title" tabindex="-1"><div class="qux-handle" aria-hidden="true"></div><header class="qux-header"><p class="qux-label">'+(manager?'СОСТАВ ПАРТИИ':'БЫСТРЫЙ ВЫБОР')+'</p><h2 id="mix-sheet-title">'+title+'</h2><button type="button" class="qux-close" data-sheet-close aria-label="Закрыть панель">'+art('ui-clear')+'</button><p class="qux-desc">'+(manager?'':'Выберите набор вместо текущих тем.')+'</p></header><div class="qux-scroll">'+(manager?'<ul class="qux-list"></ul><button id="mix-clear" class="qux-clear-all" type="button">Очистить выбор</button>':'<div class="qux-presets">'+presetRows()+'</div>')+'</div>'+(manager?'<footer class="qux-foot"><div class="qux-meta"><strong></strong><small></small></div><button class="qux-done" type="button" data-sheet-close>Готово '+art('ui-check')+'</button></footer>':'')+'</section>';
  background=[...scene.children].filter(el=>!el.inert);for(const el of background)el.inert=true;scene.append(layer);if(manager)paintManager();layer.querySelector('[role=dialog]').focus({preventScroll:true});
  layer.addEventListener('click',ev=>{
   if(ev.target.hasAttribute('data-sheet-scrim')){closeSheet();return;}
   const b=ev.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-sheet-close')){closeSheet();return;}
   if(b.hasAttribute('data-preset')){const item=presets[Number(b.dataset.preset)];if(!item)return;selected=new Set(item[2]);changed();closeSheet();return;}
   if(b.hasAttribute('data-priority')&&selected.size>1&&selected.has(b.dataset.priority)){const id=b.dataset.priority;priority=priority===id?null:id;changed();paintManager('priority',id);return;}
   if(b.hasAttribute('data-remove')){const ids=[...selected],id=b.dataset.remove,k=ids.indexOf(id);toggle(id);const next=[...selected];paintManager('remove',next[Math.min(k,next.length-1)]);return;}
   if(b.id==='mix-clear'){selected.clear();changed();paintManager('done');}
  });
 }
 let entriesLoaded=false;
 renderThemes=function(){open=true;const info=api.selectionInfo(options.contentPack);if(!dirty&&!selected.size&&info){selected=new Set(info.ids);priority=info.priority;}
  const nativeRows=native(), labels=new Set(catalog.map(p=>norm(p.name)));extras.clear();
  for(const t of nativeRows){if(!all.has(t.pack.id)&&(playable(t)||!labels.has(norm(t.pack.name))))extras.set(t.pack.id,t);}
  function tile(p,extra){const on=extra?playable(extra):true,old=legacy.includes(p.id),count=old||extra?on?contentPackCount(p):0:contentPackCount(p),pick=!extra&&selected.has(p.id);
   return '<button class="theme-choice collection-tile qn-tile" type="button" data-theme="'+esc(p.id)+'" data-version="'+p.version+'" '+(extra?on?'':'disabled aria-disabled="true"':'aria-pressed="'+pick+'"')+'><span class="collection-icon" aria-hidden="true">'+art(all.has(p.id)?p.id:on?'ui-shuffle':'ui-clock')+'</span><span class="qn-topic-copy"><strong>'+esc(p.name)+'</strong><span class="collection-size">'+(on?words(count):'Скоро')+'</span><small>'+esc(p.description||desc[p.id]||'')+(old?' · '+ruCountText(api.size(p.id),['слово','слова','слов'])+' для смеси':'')+'</small></span>'+(extra?'':'<i class="mix-check qn-mark" aria-hidden="true">'+art(pick?'ui-check':'ui-plus')+'</i>')+'</button>';}
  list.classList.add('collection-library','qn-library');list.innerHTML=catalog.map(p=>tile(p)).join('')+[...extras.values()].sort((a,b)=>Number(playable(b))-Number(playable(a))).map(t=>tile(t.pack,t)).join('');
  list.before(toolbar);list.after(empty);$('themes-caption').textContent='Одна или несколько тем для общей колоды.';$('collection-search').value=filter;entriesLoaded=true;search();state();
 };
 list.addEventListener('click',ev=>{const b=ev.target.closest('[data-theme]');if(!b)return;ev.stopImmediatePropagation();const extra=extras.get(b.dataset.theme);if(extra){if(playable(extra)){if(selectTheme(extra.pack.id,extra.pack.version)!==false)clearChrome();}return;}toggle(b.dataset.theme);},true);
 toolbar.addEventListener('click',ev=>{const b=ev.target.closest('button');if(b?.id==='mix-quick')showSheet('presets',b);else if(b?.id==='collection-search-clear')resetQuery();});
 toolbar.addEventListener('input',ev=>{if(ev.target.id==='collection-search')search();});
 toolbar.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.id==='collection-search'&&!ev.isComposing){ev.preventDefault();ev.target.blur();}});
 empty.addEventListener('click',ev=>{if(ev.target.closest('button'))resetQuery();});manage.addEventListener('click',()=>showSheet('manager',manage));
 const oldBack=backWithinKvip;backWithinKvip=function(){if(closeSheet())return;return oldBack.apply(this,arguments);};
 document.addEventListener('keydown',ev=>{
  if(!layer){if(ev.key==='Escape'&&!ev.isComposing&&isOpen()&&ev.target.id==='collection-search'){ev.preventDefault();ev.stopImmediatePropagation();ev.target.blur();}return;}
  if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();closeSheet();return;}
  if(ev.key!=='Tab')return;const nodes=[...layer.querySelectorAll('button:not(:disabled)')].filter(n=>n.getClientRects().length);
  if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1],active=document.activeElement;
  if(ev.shiftKey&&(active===first||active===layer.querySelector('[role=dialog]'))){ev.preventDefault();last.focus();}else if(!ev.shiftKey&&active===last){ev.preventDefault();first.focus();}
 },true);
 $('wizard-next').addEventListener('click',ev=>{if(isOpen()){ev.stopImmediatePropagation();apply();}},true);
 scene.addEventListener('click',ev=>{if(isOpen()&&ev.target.closest('[data-wizard-step]')&&Number(ev.target.closest('[data-wizard-step]').dataset.wizardStep)>1){ev.stopImmediatePropagation();apply();}},true);
 const originalScene=setScene;setScene=function(next){if(next!=='themes'&&open){closeSheet(false);clearChrome();}return originalScene(next);};
 function details(){
  if(!isOpen()&&open){closeSheet(false);clearChrome();}
  if(isOpen()){open=true;if(entriesLoaded)state();}
  markSource();
  const s=options.contentPack,info=api.selectionInfo(s),oldRow=$('mix-summary-priority'),main=$('wizard-pack-current');
  if(info?.priority){const label=api.name(info.priority),txt='Основная тема: '+label;if(main&&!main.textContent.endsWith(txt))main.textContent+=' · '+txt;
   if(!oldRow){const row=document.createElement('div');row.id='mix-summary-priority';row.innerHTML='<dt>Основная тема</dt><dd>'+esc(label)+'</dd>';$('wizard-summary').firstElementChild?.after(row);}else oldRow.lastElementChild.textContent=label;
  }else if(oldRow)oldRow.remove();
const note=$('collection-mode-note')||document.createElement('p');if(!note.id){note.id='collection-mode-note';note.className='collection-mode-note';$('wizard-modes').before(note);}note.hidden=!info;if(!info)return;
  const settings={...options,...setupEditorialPolicy(),...setupSongPolicy(options)},freq=[],levels=options.difficulty==='mixed'?['easy','medium','hard']:[options.difficulty];
  for(const mode of options.modes.filter(m=>['talk','mime','draw','blitz','secret'].includes(m))){let low=Infinity;for(const tier of levels)if(mode==='secret'){const methods=editorialSecretMethods(s,settings,tier);if(!methods.length)low=0;else for(const method of methods)low=Math.min(low,editorialAvailability(s,settings,mode,tier,method).count);}else low=Math.min(low,editorialAvailability(s,settings,mode,tier).count);if(low<50)freq.push(getModeConfig(mode).title+': '+low+' ('+(low<10?'очень мало':low<20?'мало':low<30?'небольшой запас':'ограниченный запас')+')');}
  const msg=(setupFormatAllowsMode('approx')?'Только слова: «Напой», «Данетки» и «Примерно» недоступны.':'Только слова: «Напой» и «Данетки» недоступны.')+(freq.length?' Возможны повторы в длинной партии. Минимальный запас при этих настройках: '+freq.join('; ')+'.':'');if(note.textContent!==msg)note.textContent=msg;}
 // The team controller swaps durable format contexts. A *new wizard* source
 // was chosen before the format and must not be replaced by an old party's
 // source/settings. Keep old records and archives untouched; only repair the
 // setup draft, synchronously before paint, in either direction.
 for(const id of ['wizard-format-teams','wizard-format-duel']){
  const b=$(id);let ref=null;
  b.addEventListener('click',()=>{ref=b.getAttribute('aria-pressed')==='false'&&activeScene==='wizard'?options.contentPack:null;},true);
  b.addEventListener('click',()=>{const source=ref;ref=null;if(!source||b.getAttribute('aria-pressed')!=='true'||activeScene!=='wizard')return;
   const now=options.contentPack;if(source.id===now.id&&source.version===now.version)return;
   options=filterSetupFormatModes(packSetupSettings(source,options));renderOptions();});
 }
 $('scene-wizard').addEventListener('quip:setup-rendered',()=>queueMicrotask(details));renderGameTypeCounts();
})();
