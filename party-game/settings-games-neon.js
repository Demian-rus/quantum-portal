'use strict';
// SETTINGS & GAMES 01 – move existing elements, retaining their IDs, state,
// listeners, storage controllers and accessibility contracts. No game rules.
(function installSettingsGamesNeon(){
 if(typeof document.createElement!=='function')return;
 const el=id=>document.getElementById(id),scene=el('scene-preferences'),other=el('scene-other-games'),panel=scene.querySelector('.preferences-panel');
 const icons={back:'<path d="m15 6-6 6 6 6"/>',chevron:'<path d="m9 6 6 6-6 6"/>',sound:'<path d="M4 10v4h4l5 4V6l-5 4H4Z M16 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>',rules:'<path d="M12 5c-2-2-6-2-8-1v15c2-1 6-1 8 1 2-2 6-2 8-1V4c-2-1-6-1-8 1Zm0 0v15M7 8h2m6 0h2m-10 4h2m6 0h2"/>',words:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9h10M7 13h7M7 16h4"/>',backup:'<path d="M5 8h14l2 5v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6l2-5ZM3 14h6l2 3h2l2-3h6M12 3v9m-3-3 3 3 3-3"/>',rating:'<path d="M9 10V4a2 2 0 0 1 3 1l1 5h5a2 2 0 0 1 2 2l-2 7H9M9 10H4v10h5Z"/>',share:'<path d="M12 16V3m-4 4 4-4 4 4M5 11H3v9h18v-9h-2"/>',file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>'};
 const icon=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n]+'</svg>';
 function make(tag,cls){const n=document.createElement(tag);if(cls)n.className=cls;return n}
 const text=(tag,cls,value)=>{const n=make(tag,cls);n.textContent=value;return n};
 function row(n,i,title,sub,trail=true){n.classList.add('sg-row');n.innerHTML='<span class="sg-icon">'+icon(i)+'</span><span class="sg-copy"><strong></strong><small></small></span>'+(trail?'<span class="sg-arrow">'+icon('chevron')+'</span>':'');n.querySelector('strong').textContent=title;n.querySelector('small').textContent=sub;return n}
 function button(id,i,title,sub){const b=make('button');b.type='button';b.id=id;return row(b,i,title,sub)}
 function header(back,title,id){const bar=make('header','sg-head');back.className='sg-back';back.innerHTML=icon('back');back.setAttribute('aria-label','Назад');const h=text('h1','sg-title',title);h.id=id;bar.append(back,h);return bar}
 const back=el('preferences-back'),head=header(back,'Настройки','sg-settings-title'),root=make('div','sg-root sg-scroll'),backup=panel.querySelector('.backup-settings'),ratings=panel.querySelector('.reports-settings'),sound=panel.querySelector('.preferences-sound'),rules=el('preferences-rules'),words=el('preferences-dictionary'),toggle=el('sound-toggle'),switchNode=sound.querySelector('.preferences-switch');
 // Native label -> input default behavior ensures a single change event.
 sound.className='preferences-sound sg-row sg-sound';const soundInfo=make('span','sg-copy');soundInfo.append(text('strong','','Звук в игре'),text('small','',''));const sicon=make('span','sg-icon');sicon.innerHTML=icon('sound');switchNode.className='preferences-switch sg-switch';sound.replaceChildren(sicon,soundInfo,toggle,switchNode);
 row(rules,'rules','Правила игры','Справка по режимам');row(words,'words','Слова','30 000 в общем наборе');
 const backupOpen=button('preferences-backup-open','backup','Резервная копия','Профили и результаты'),ratingsOpen=button('preferences-ratings-open','rating','Оценки заданий','Нет оценок');
 root.append(sound,rules,words,backupOpen,ratingsOpen);
 const backupPage=make('div','sg-detail sg-scroll'),ratingsPage=make('div','sg-detail sg-scroll');backupPage.hidden=true;ratingsPage.hidden=true;
 // Retain every original backup control, its hidden state, and event handlers.
 const backupHeading=el('backup-heading');backupHeading.textContent='Профили и результаты';backupHeading.className='sg-sr';
 const backupCopy=make('div','sg-panel');backupCopy.append(text('h2','','Профили и результаты'),text('p','','Профили, подтверждённая статистика, факты достижений, витрина наград и завершённые турниры.'),text('p','','Текущие партии, незавершённый турнир и настройки игры не входят. Файл остаётся на устройстве.'));
 const exportButton=el('backup-export'),importButton=el('backup-import'),file=el('backup-file'),recovery=el('backup-recovery'),backupStatus=el('backup-status');
 exportButton.textContent='Создать резервную копию';importButton.textContent='Восстановить из файла';exportButton.classList.add('sg-primary');importButton.classList.add('sg-secondary');
 recovery.classList.add('sg-panel');recovery.prepend(text('h2','','Защитная копия'));el('backup-recovery-export').textContent='Сохранить прежнюю копию';el('backup-recovery-clear').textContent='Освободить защитную копию';el('backup-recovery-clear').classList.add('sg-danger');
 const dictionaryNote=make('div','sg-panel');dictionaryNote.append(text('h2','','Личные слова и категории'),text('p','','Архив словаря хранится отдельно от профилей. Он доступен в «Словах» → меню данных.'));const dictionaryLink=button('preferences-dictionary-backup','words','Открыть «Слова»','Архив словаря — в меню данных');dictionaryNote.append(dictionaryLink);
 backup.replaceChildren(backupHeading,backupCopy,exportButton,importButton,file,recovery,backupStatus,dictionaryNote);backupPage.append(backup);
 const reportHeading=el('reports-heading');reportHeading.textContent='Оценки заданий';reportHeading.className='sg-sr';const metrics=make('div','sg-metrics');metrics.append(el('approvals-count'),el('reports-count'));const reportRows=make('div','sg-report-rows');
 for(const [id,i,t,s]of [['reports-view','rules','Посмотреть замечания','Все сохранённые замечания'],['reports-export','file','Экспортировать замечания','Отдельный JSON'],['feedback-share','share','Поделиться статистикой заданий','Системное меню'],['feedback-download','backup','Скачать JSON','Одобрения и замечания']])reportRows.append(row(el(id),i,t,s));
 const clear=el('approvals-clear');clear.textContent='Очистить одобрения';clear.classList.add('sg-danger');const explanation=text('p','sg-muted','Оценки хранятся на устройстве. В этом JSON нет профилей и результатов партий.');ratings.replaceChildren(reportHeading,metrics,reportRows,text('h2','sg-subtitle','Управление данными'),clear,explanation);ratingsPage.append(ratings);
 const frame=make('div','sg-frame');frame.append(head,root,backupPage,ratingsPage);scene.replaceChildren(frame);scene.classList.add('sg-neon');scene.setAttribute('aria-labelledby','sg-settings-title');
 let detail='',trigger=null;
 function syncBackupStatus(){const msg=backupStatus.textContent.trim();backupStatus.dataset.sgStatus=msg.startsWith('Экспорт включает')?'default':msg.startsWith('Файл подготовлен')?'ok':'message';}
 new MutationObserver(syncBackupStatus).observe(backupStatus,{childList:true,characterData:true,subtree:true});syncBackupStatus();
 function sync(){soundInfo.querySelector('small').textContent=toggle.checked?'Включён':'Выключен';backupOpen.querySelector('small').textContent=recovery.hidden?'Профили и результаты':'Есть защитная копия';const a=el('approvals-count').textContent.match(/Одобрений:\s*(\d+)/u),r=el('reports-count').textContent.match(/(?:Замечаний|Жалоб):\s*(\d+)/u);ratingsOpen.querySelector('small').textContent=a&&r?(+a[1]||+r[1]?a[1]+' одобрений · '+r[1]+' замечаний':'Нет оценок'):'Данные на устройстве';}
 function show(which='',focus=true){detail=which;root.hidden=!!which;backupPage.hidden=which!=='backup';ratingsPage.hidden=which!=='ratings';el('sg-settings-title').textContent=which==='backup'?'Резервная копия':which==='ratings'?'Оценки заданий':'Настройки';back.setAttribute('aria-label',which?'Назад к настройкам':'Вернуться в меню');sync();if(which){(which==='backup'?backupPage:ratingsPage).scrollTop=0;trigger=which==='backup'?backupOpen:ratingsOpen;if(focus)back.focus({preventScroll:true});}else if(focus){trigger?.focus({preventScroll:true});trigger=null;}}
 backupOpen.onclick=()=>show('backup');ratingsOpen.onclick=()=>show('ratings');dictionaryLink.onclick=()=>words.click();
 toggle.addEventListener('change',sync);new MutationObserver(sync).observe(recovery,{attributes:true,attributeFilter:['hidden']});for(const id of ['approvals-count','reports-count'])new MutationObserver(sync).observe(el(id),{childList:true,characterData:true,subtree:true});
 // Existing settings-menu and preferences-back handlers are retained.
 el('settings-menu').addEventListener('click',()=>show('',false),true);back.addEventListener('click',e=>{if(detail){e.stopImmediatePropagation();e.preventDefault();show('');}},true);
 const originalOpen=openPreferences;openPreferences=function(){show('',false);const r=originalOpen();sync();return r;};
 function modalVisible(){return ['dictionary-backdrop','rules-backdrop','backup-backdrop','report-backdrop','profile-backdrop','result-history-backdrop','mode-options-backdrop'].some(id=>el(id)&&!el(id).hidden);}
 const originalBack=backWithinKvip;backWithinKvip=function(){if(activeScene==='preferences'&&detail&&!modalVisible()){show('');return;}return originalBack();};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&activeScene==='preferences'&&detail&&!modalVisible()){e.preventDefault();e.stopImmediatePropagation();show('');}},true);sync();
 // Existing real entries, if present, remain in their grid. Remove only the six
 // explicit launchless placeholders. No fictitious future games in production.
 const otherBack=el('other-games-back'),grid=el('other-games-grid'),otherFrame=make('div','sg-frame'),otherBody=make('div','sg-scroll'),empty=make('div','sg-empty');
 empty.innerHTML='<svg viewBox="0 0 260 195" aria-hidden="true"><defs><linearGradient id="sg-deck-stroke" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#a8e8e2"/><stop offset="1" stop-color="#b08bde"/></linearGradient></defs><g fill="none" stroke="#67577d" stroke-width="1.4" opacity=".8"><circle cx="130" cy="96" r="81"/><circle cx="130" cy="96" r="94" stroke-dasharray="3 9"/><path d="M21 57v12m-6-6h12m207 56v12m-6-6h12M206 24v10m-5-5h10M39 154v10m-5-5h10"/></g><g fill="#292139" stroke="url(#sg-deck-stroke)" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"><rect x="72" y="36" width="88" height="120" rx="12" transform="rotate(-12 116 96)"/><rect x="97" y="42" width="88" height="120" rx="12" fill="#282138" transform="rotate(10 141 102)"/><path d="m116 94 13 13 25-27"/></g></svg><strong>Здесь появятся новые игры</strong>';
 for(const item of [...grid.children])if(item.matches('.other-game-tile')&&/^Игра \d+ — скоро$/u.test(item.getAttribute('aria-label')||'')&&item.textContent.trim()==='Скоро')item.remove();
 function emptyState(){const has=grid.children.length>0;empty.hidden=has;grid.hidden=!has;}
 otherBody.append(empty,grid);otherFrame.append(header(otherBack,'Другие игры','other-games-title'),otherBody);other.replaceChildren(otherFrame);other.classList.add('sg-neon');emptyState();new MutationObserver(emptyState).observe(grid,{childList:true});
 globalThis.QuipSettingsGamesNeon=Object.freeze({detail:()=>detail,show,refresh:sync});
})();

/* Private paired preview. Check that the separate game exists before leaving QUIP.
   A first-ever visit with no network must not navigate to a dead page. */
(()=>{
 const link=document.getElementById('dks-catalog-link'),note=document.getElementById('dks-access-note');
 if(!link||!note)return;
 async function installed(){
   if(!('caches' in window))return false;
   const root=new URL(link.href),prefix='dks-pwa-'+encodeURIComponent(root.pathname)+'::';
   for(const name of (await caches.keys()).filter(n=>n.startsWith(prefix))){
     const c=await caches.open(name),file=await c.match(new URL('index.html',root).href);
     if(file?.ok)return true;
   }
   return false;
 }
 let checking=false;
 link.addEventListener('click',async e=>{
   if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
   e.preventDefault();if(checking)return;checking=true;note.hidden=true;
   let ok=false;
   try{ok=await installed();}catch{}
   if(!ok&&navigator.onLine){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),4500);try{
     const r=await fetch(new URL('manifest.webmanifest',link.href),{cache:'no-store',signal:ctl.signal});if(r.ok)ok=(await r.json()).name==='До конца света · Седьмой рейс';
   }catch{}finally{clearTimeout(timer);}}
   checking=false;
   if(ok){location.assign(link.href);return;}
   note.textContent=navigator.onLine?'Самостоятельная игра не подключена к этой копии КВИПа. Откройте обе игры на демонстрационном сервере.':'Для первого запуска подключитесь к интернету и откройте «До конца света». КВИП остаётся доступен.';
   note.hidden=false;note.tabIndex=-1;note.focus();
 });
})();
