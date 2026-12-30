/* PLAYER CARDS 02 – standalone, synthetic state only. No app storage or network. */
(() => {
  'use strict';
  const DATA=globalThis.PC02_DATA, ICONS=globalThis.PC02_ICONS;
  if (!DATA || !Array.isArray(DATA.awards) || !Array.isArray(DATA.profiles) || !ICONS) throw new Error('Не загружены материалы прототипа');
  const awards=DATA.awards, profiles=DATA.profiles;
  const byId=new Map(awards.map(a=>[a.id,a]));
  const variants=['A','B','C'];
  const names={A:'Личная карточка',B:'Витрина',C:'Коллекция'};
  const variantLetters={A:'А',B:'Б',C:'В'};
  const styleNames={A:'Светящийся контур',B:'Эмаль',C:'Цветное стекло'};
  const formatNames={duel:'Дуэли',team:'2 на 2',tournament:'Турниры'};
  const groupNames={duel:'Дуэли',modes:'Режимы в дуэлях',team:'2 на 2',tournament:'Турниры'};
  const rarityNames={common:'Обычное',rare:'Редкое',epic:'Эпическое',legendary:'Легендарное'};
  const rarityRank={common:0,rare:1,epic:2,legendary:3};
  const keyIds=['mime-20','partner-five','comeback','solo-cup','shared-cup','clean-sheet'];
  const ds=profiles.find(p=>p.name==='ДС')||profiles[0];
  const toolbar=document.getElementById('demo-toolbar'), stage=document.getElementById('stage');
  const state={variant:'A',compare:true,profileId:ds.id,format:'duel',view:'profile',awardId:null,lastAwardId:null,modal:null,filterGroup:'all',filterState:'all',sort:'catalog',tone:'calm',iconStyle:'auto',source:false,replacement:null,info:null,celebrationCount:3,labStyle:'A'};
  const preferences=Object.fromEntries(profiles.map(p=>[p.id,{pins:(p.pins||[]).filter(id=>p.achievements?.[id]?.unlocked&&byId.has(id)).slice(0,3),title:p.title&&p.achievements?.[p.title]?.unlocked?p.title:null}]));
  const scrolls=new Map(), dialogScrolls=new Map();
  let activeVariant='A', focusReturn=null, svgSequence=0, routeDepth=0, pendingFocus=null;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const attr=esc;
  const clamp=(n,max)=>Math.max(0,Math.min(Number(n)||0,Number(max)||1));
  const person=()=>profiles.find(p=>p.id===state.profileId)||ds;
  const pref=()=>preferences[person().id];
  const achev=id=>person().achievements?.[id]||{progress:0,target:byId.get(id)?.target||1,unlocked:false,detail:''};
  const progress=(a,x=achev(a.id))=>clamp(x.progress??x.value,x.target??a.target);
  const target=(a,x=achev(a.id))=>Number(x.target??a.target)||1;
  const unlocked=a=>!!achev(a.id).unlocked;
  const completeCount=()=>awards.filter(unlocked).length;
  const ratio=a=>progress(a)/target(a);
  const eventAward=a=>a.isEvent||a.kind==='event';
  const groupMatch=(a,f)=>f==='all'||a.group===f||(f==='duel'&&a.group==='modes');
  const groupStrict=(a,f)=>groupMatch(a,f);
  const isShort=name=>[...String(name)].length<=3;
  const color=p=>/^#[0-9a-f]{3,8}$/i.test(p.color||'')?p.color:({coral:'#f28f98',cyan:'#8ed5fa',green:'#98e6bf',violet:'#b7a0f4',gold:'#f1cf82'}[p.color]||'#98e6d3');
  const nameNumber=p=>{
    const same=profiles.filter(x=>String(x.name).trim().toLowerCase()===String(p.name).trim().toLowerCase());
    if(same.length<2)return '';
    return p.number??p.profileNumber??(profiles.findIndex(x=>x.id===p.id)+1);
  };
  const fullName=p=>p.name+(nameNumber(p)?' №'+nameNumber(p):'');
  const button=(action,value,label,classes='',more='')=>`<button type="button" class="${classes}" data-action="${action}" data-value="${attr(value)}" ${more}>${label}</button>`;
  const selected=(field,value)=>state[field]===value?'selected':'';
  const pressed=(field,value)=>state[field]===value?'true':'false';
  const svgPin='<svg class="pin-glyph" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2h6l-1.6 3.7 2.7 2.9v1.1H8.7v3.8l-.7 1-.7-1V9.7H3.9V8.6l2.7-2.9Z" fill="currentColor"/></svg>';
  const svgEdit='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 11 11 3l2 2-8 8H3Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m9.5 4.5 2 2" stroke="currentColor" stroke-width="1.2"/></svg>';
  function localizedSVG(raw) {
    if(typeof raw!=='string')return '';
    raw=raw.replace(/<\?xml[^>]+\?>/gi,'').replace(/<!--.*?-->/gs,'');
    const prefix='pc'+(++svgSequence)+'-';
    const map=new Map();
    raw.replace(/\bid=["']([^"']+)["']/g,(_,id)=>{map.set(id,prefix+id);return '';});
    for(const [id,replacement] of map){
      const rx=id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      raw=raw.replace(new RegExp('(\\bid=["\'])'+rx+'(["\'])','g'),'$1'+replacement+'$2')
             .replace(new RegExp('url\\(\\s*#'+rx+'\\s*\\)','g'),'url(#'+replacement+')')
             .replace(new RegExp('((?:href|xlink:href)=["\'])#'+rx+'(["\'])','g'),'$1#'+replacement+'$2');
    }
    return raw.replace(/<svg\b/,'<svg aria-hidden="true" focusable="false"');
  }
  function icon(id,variant,forced){
    const row=ICONS[id]||{};
    const s=forced||(state.iconStyle==='auto'?variant:state.iconStyle);
    return localizedSVG(row[s]||row.A||row.B||row.C||row.svg||'');
  }
  function iconMark(a,variant,{decor=false,forced=null}={}){
    const x=achev(a.id), earned=!!x.unlocked, isPinned=pref().pins.includes(a.id);
    return `<span class="mark r-${a.rarity} ${!decor&&!earned?'locked-icon':''}">${icon(a.id,variant,forced)}${decor?'':earned?'<span class="icon-rank" aria-hidden="true">✓</span>':''}${decor?'':isPinned?`<span class="pin-mark" title="На витрине" aria-hidden="true">${svgPin}</span>`:''}</span>`;
  }
  function progLabel(a,x=achev(a.id)){
    if(x.unlocked)return 'Получено';
    if(eventAward(a))return 'Попробовать';
    return `${progress(a,x)} / ${target(a,x)}`;
  }
  function bar(a,x=achev(a.id)){return `<span class="progress" role="progressbar" aria-label="Прогресс: ${attr(a.name)}" aria-valuemin="0" aria-valuemax="${target(a,x)}" aria-valuenow="${progress(a,x)}"><span style="width:${Math.min(100,ratio(a)*100)}%"></span></span>`;}
  function badge(a,v,decor=false){
    const label=decor?a.name:a.name+' · '+progLabel(a);
    return button('award',a.id,iconMark(a,v,{decor})+`<span class="badge-name">${esc(a.name)}</span>${decor?'':`<span class="unlock-state ${unlocked(a)?'':'locked'}">${esc(progLabel(a))}</span>`}`,'badge r-'+a.rarity,`aria-label="${attr(label)}" data-award="${attr(a.id)}"`);
  }
  function titleButton(){
    const a=byId.get(pref().title);
    return button('title','',`<span>${a?esc(a.name):'Выбрать звание'}</span>${svgEdit}`,'title-btn','aria-label="Выбрать звание"');
  }
  function identity(p,options={}){
    return `<div class="identity"><span class="profile-label"><i class="profile-dot" aria-hidden="true"></i> ${options.label||'Профиль игрока'}</span><h1 class="${String(p.name).length>14?'long':''}">${esc(p.name)}${nameNumber(p)?` <small class="profile-number">№${esc(nameNumber(p))}</small>`:''}</h1>${titleButton()}</div>`;
  }
  function phoneHead(v){
    const top=state.view==='gallery'||state.view==='stats';
    const label=top?'Профиль':'Игроки';
    const action=top?'view':'players';
    return `<header class="phone-head">${button(action,top?'profile':'',`<span class="arrow" aria-hidden="true">‹</span> ${label}`,'','aria-label="'+(top?'Назад к профилю':'Список игроков')+'"')}<span class="wordmark">КВИП <span aria-hidden="true">·</span> ${state.view==='gallery'?'Награды':state.view==='stats'?'Статистика':'Профиль'}</span></header>`;
  }
  function formatTabs(){
    return `<nav class="formats" role="tablist" aria-label="Формат игр">${Object.entries(formatNames).map(([id,name])=>button('format',id,esc(name),'',`role="tab" aria-selected="${pressed('format',id)}"`)).join('')}</nav>`;
  }
  function statsBlock(v){
    const st=person().stats?.[state.format]||{}, games=Number(st.games)||0;
    const percent=st.winRate??(games?Math.round((Number(st.wins)||0)*100/games):null);
    const n=x=>String(x??0);
    const tournament=state.format==='tournament';
    const statItems=tournament?[['games','Турниры',games],['solo','Первые места',st.soloFirst??0],['shared','Разделённые',st.sharedFirst??0]]:[['games','Игры',games],['wins','Победы',st.wins??0],['rate','Доля побед',percent==null?'—':percent+'%']];
    const strong=st.strongMode;
    const strongText=strong?`${strong.name||strong.label||'Режим'} · ${strong.success??0} из ${strong.rounds??0} · ${strong.rate??(strong.rounds?Math.round(strong.success*100/strong.rounds):0)}%`:'Пока нет данных';
    return `${formatTabs()}<div class="stats"><div class="stat-values ${tournament?'tourney':''}">${statItems.map(([id,label,val])=>button('info',id,`<strong>${esc(n(val))}</strong><span>${esc(label)}</span>`,'stat-value',`aria-label="${attr(label+': '+val+'. Как считается')}"`)).join('')}</div>
    ${tournament?button('info','ranks',`<span>Личные результаты</span><strong>Как считаются места ›</strong>`,'strong-row'):button('info','strong',`<span>Сильная сторона</span><strong>${esc(strongText)} ›</strong>`,'strong-row')}</div>`;
  }
  function pinsMarkup(v,compact=false){
    const pins=pref().pins.map(id=>byId.get(id)).filter(Boolean);
    return `<section class="block ${compact?'collection-faves':''}"><div class="section-head"><h2>Витрина</h2>${pins.length?button('edit-pins','','Изменить ›','inline-link'):button('view','gallery','Выбрать ›','inline-link')}</div>
      ${pins.length?`<div class="badge-group">${pins.map(a=>badge(a,v,true)).join('')}</div>`:'<p class="empty-state">Здесь будут полученные награды. Выбери первые после игры.</p>'}
    </section>`;
  }
  function compareNear(a,b){
    const d=ratio(b)-ratio(a);if(Math.abs(d)>1e-8)return d;
    const rem=target(a)-progress(a)-(target(b)-progress(b));if(rem)return rem;
    return awards.indexOf(a)-awards.indexOf(b);
  }
  function nearest(){
    const pool=awards.filter(a=>groupMatch(a,state.format)&&!unlocked(a));
    return {goals:pool.filter(a=>!eventAward(a)).sort(compareNear),events:pool.filter(eventAward),any:pool.length>0};
  }
  function goalCard(a,v,event=false){
    const x=achev(a.id), rem=target(a,x)-progress(a,x);
    return button('award',a.id,iconMark(a,v)+`<span class="goal-body"><span class="goal-top"><strong>${esc(a.name)}</strong><span>${event?'Попробовать':esc(progress(a,x)+' / '+target(a,x))}</span></span>${event?'':bar(a,x)}<span class="goal-note">${event?esc(a.condition):`Осталось: ${rem}`}</span></span>`,'goal-card '+(event?'event-goal ':'')+'r-'+a.rarity,`aria-label="${attr(a.name+' '+progLabel(a))}" data-award="${attr(a.id)}"`);
  }
  function goals(v){
    const {goals,events,any}=nearest();
    return `<section class="block"><div class="section-head small"><h2>Ближайшая цель</h2><span class="caption">${esc(formatNames[state.format])}</span></div>
     ${!any?'<p class="empty-state">Все награды этого формата уже получены.</p>':goals.length?`<div class="${v==='B'?'b-goals':''}">${goals.slice(0,v==='B'?2:1).map(a=>goalCard(a,v)).join('')}</div>`:''}
     ${events.length?goalCard(events[0],v,true):''}</section>`;
  }
  function profileA(p){
    return `<section class="hero hero-a">${identity(p)}<div class="hero-number record-count">${completeCount()} / ${awards.length}<small>достижений</small></div></section>${statsBlock('A')}${pinsMarkup('A')}${goals('A')}`;
  }
  function profileB(p){
    const list=pref().pins.map(id=>byId.get(id)).filter(Boolean), a=list[0];
    return `<section class="feature-cover"><div class="feature-top">${identity(p)}<div class="feature-meta"><div class="hero-number">${completeCount()} / ${awards.length}<small>достижений</small></div>${button(list.length?'edit-pins':'view',list.length?'':'gallery',list.length?'Изменить ›':'Выбрать ›','inline-link')}</div></div>
     ${a?button('award',a.id,iconMark(a,'B',{decor:true})+`<strong>${esc(a.name)}</strong><small>Главная награда · история ›</small>`,'feature-main',`data-award="${attr(a.id)}"`):'<p class="empty-state">Главная награда появится здесь после первой игры.</p>'}
     ${list.length>1?`<div class="minor-faves">${list.slice(1).map(a=>button('award',a.id,iconMark(a,'B',{decor:true})+`<strong>${esc(a.name)}</strong>`,'mini-badge',`data-award="${attr(a.id)}"`)).join('')}</div>`:''}
     </section>
     ${statsBlock('B')}${goals('B')}`;
  }
  function collectionHeader(p){
    return `<div class="collection-hero">${identity(p,{label:'Коллекционер'})}<div class="hero-number">${completeCount()} / ${awards.length}<small>открыто</small></div></div>`;
  }
  function profileC(p){
    return `${collectionHeader(p)}${pinsMarkup('C',true)}<div class="collection-shortcuts">${button('view','stats','Статистика ›')}${button('view','gallery','Все достижения ›')}</div>
     <section class="block"><div class="section-head small"><h2>Коллекция</h2><span class="caption">${completeCount()} из ${awards.length}</span></div>${galleryGrid('C',false)}</section>`;
  }
  function selectField(action,field,title,options){
    return `<label class="filter-label">${esc(title)}<select data-action="${action}" aria-label="${attr(title)}">${options.map(([id,name])=>`<option value="${id}" ${selected(field,id)}>${esc(name)}</option>`).join('')}</select></label>`;
  }
  function galleryFilters(){
    return `<div class="gallery-filters">
      ${selectField('filter-group','filterGroup','Формат',[['all','Все форматы'],...Object.entries(groupNames)])}
      ${selectField('filter-state','filterState','Состояние',[['all','Все'],['open','Полученные'],['locked','Закрытые']])}
      ${selectField('sort','sort','Порядок',[['catalog','Каталог'],['near','По близости цели'],['rarity','По редкости']])}</div>`;
  }
  function filteredAwards(){
    let list=awards.filter(a=>groupStrict(a,state.filterGroup)&&(state.filterState==='all'||(state.filterState==='open')===unlocked(a)));
    if(state.sort==='near')list.sort((a,b)=>Number(unlocked(a))-Number(unlocked(b))||Number(eventAward(a))-Number(eventAward(b))||compareNear(a,b));
    if(state.sort==='rarity')list.sort((a,b)=>rarityRank[b.rarity]-rarityRank[a.rarity]||awards.indexOf(a)-awards.indexOf(b));
    return list;
  }
  function galleryGrid(v,filtered=true){
    const list=filtered?filteredAwards():awards;
    if(!list.length)return '<p class="empty-state">Нет наград с такими фильтрами.</p>';
    const groups=filtered&&state.sort!=='catalog'?[['sorted',list]]:Object.keys(groupNames).map(g=>[g,list.filter(a=>a.group===g)]).filter(x=>x[1].length);
    return `<div class="gallery-list">${groups.map(([group,items])=>`${group==='sorted'?'':`<div class="group-head"><strong>${esc(groupNames[group])}</strong><span>${items.filter(unlocked).length} / ${items.length}</span></div>`}<div class="gallery-grid">${items.map(a=>badge(a,v)).join('')}</div>`).join('')}</div>`;
  }
  function gallery(v,p){
    return `<header class="gallery-header"><div><p class="kicker">Коллекция · ${esc(fullName(p))}</p><h1>Достижения</h1></div><b class="hero-number">Открыто ${completeCount()} из ${awards.length}</b></header>${galleryFilters()}${galleryGrid(v,true)}`;
  }
  function statsPage(v,p){
    const s=p.stats?.[state.format]||{};
    const tournament=state.format==='tournament';
    const row=(name,n)=>`<div class="record-row"><span>${name}</span><b>${esc(n??0)}</b></div>`;
    return `<section class="hero hero-a">${identity(p)}</section><div class="stats-page"><p class="kicker">Личные результаты</p>${statsBlock(v)}<div class="stat-summary"><h2>Разбор результатов</h2>${tournament?row('Единоличное первое место',s.soloFirst)+row('Разделённое первое место',s.sharedFirst):row('Победы',s.wins)+row('Поражения',s.losses)+row('Ничьи',s.draws)}${!tournament&&s.strongMode?row('Успехи в режиме',s.strongMode.success)+row('Полученные задания',s.strongMode.rounds):''}</div>${goals(v)}${button('view','gallery','Все достижения ›','main-btn')}</div>`;
  }
  function detail(v){
    const a=byId.get(state.awardId);
    if(!a)return '';
    const x=achev(a.id), done=unlocked(a), pinned=pref().pins.includes(a.id), main=pref().pins[0]===a.id;
    const copy=state.tone==='playful'?(x.playful||x.detail):x.detail;
    const source=x.source||a.explain||a.source||'';
    const sourceText=typeof source==='string'?source:JSON.stringify(source);
    if(state.replacement===a.id){
      return `<h2 class="dialog-title">Заменить награду?</h2><p class="condition">На витрине уже три знака. Выбери, место какого займёт «${esc(a.name)}».</p>
      <div class="replacement-list">${pref().pins.map((id,i)=>{const old=byId.get(id);return button('choose-replacement',id,iconMark(old,v,{decor:true})+`<b>${esc(old.name)}</b><span>${i===0?'Главная':'Место '+(i+1)}</span>`,'replace-option');}).join('')}</div>${button('cancel-replacement','','Отмена','secondary-btn')}`;
    }
    return `<header class="detail-heading"><h2 class="dialog-title">${esc(a.name)}</h2><p class="rarity">${esc(rarityNames[a.rarity]||a.rarity)}</p></header>
      <div class="detail-illustration">${iconMark(a,v,state.view==='icons'?{decor:true,forced:state.labStyle||v}:{})}</div>
      <p class="condition">${esc(a.condition)}</p>
      <div class="detail-progress"><div class="row"><span>${done?'Результат':eventAward(a)?'Попробовать':'Прогресс'}</span><b>${done?('Получено'+(!eventAward(a)?' · '+esc(progress(a,x)+' / '+target(a,x)):'')):eventAward(a)?'0 / 1':esc(progress(a,x)+' / '+target(a,x))}</b></div>${done||!eventAward(a)?bar(a,x):''}</div>
      ${copy?`<p class="detail-copy">${esc(copy)}</p>`:''}
      ${done?button(pinned?'remove-pin':'pin',a.id,pinned?'Убрать с витрины':'На витрину','main-btn'):'<button type="button" class="main-btn" disabled>Закрыто</button>'}
      ${done&&pinned&&!main?button('make-main',a.id,'Сделать главной','secondary-btn'):''}
      ${done&&main?'<p class="detail-copy"><strong>Главная награда</strong></p>':''}
      ${state.source?`<div class="source-info"><b>Источник</b><br>${esc(sourceText)}</div>`:''}${button('source','','Источник '+(state.source?'▴':'▾'),'source-btn',`aria-expanded="${state.source}"`)}`;
  }
  function playersModal(){
    return `<h2 class="dialog-title">Игроки</h2><p class="condition">Выберите профиль</p><div class="player-list">${profiles.map(p=>button('profile',p.id,`<span class="profile-dot" style="--accent:${color(p)}" aria-hidden="true"></span><b>${esc(fullName(p))}</b>${p.id===state.profileId?'<small>Выбран</small>':''}`,'',`aria-current="${p.id===state.profileId}"`)).join('')}</div>`;
  }
  function titleModal(v){
    const earned=awards.filter(unlocked);
    return `<h2 class="dialog-title">Звание</h2><p class="condition">Отдельно от витрины</p>${button('choose-title','','Без звания','secondary-btn',`aria-current="${!pref().title}"`)}<div class="title-list">${earned.map(a=>button('choose-title',a.id,iconMark(a,v,{decor:true})+`<b>${esc(a.name)}</b>${pref().title===a.id?'<small>Выбрано</small>':''}`,'',`aria-current="${pref().title===a.id}"`)).join('')}</div>${earned.length?'':'<p class="empty-state">Звания откроются с первой наградой.</p>'}`;
  }
  function pinEditModal(v){
    return `<h2 class="dialog-title">Порядок витрины</h2><p class="condition">Первый знак становится главным. Порядок можно изменить кнопками.</p><div class="pin-edit-list">
      ${pref().pins.map((id,i)=>{const a=byId.get(id);return `<div>${iconMark(a,v,{decor:true})}<b>${esc(a.name)}<br><small class="dim">${!i?'Главная':'Место '+(i+1)}</small></b><span class="pin-order">${button('move-up',id,'↑','','aria-label="Поднять '+attr(a.name)+'" '+(i===0?'disabled':''))}${button('move-down',id,'↓','','aria-label="Опустить '+attr(a.name)+'" '+(i===pref().pins.length-1?'disabled':''))}${button('remove-pin',id,'×','','aria-label="Убрать '+attr(a.name)+'"')}</span></div>`;}).join('')}
      </div>${button('view','gallery','Выбрать награды ›','main-btn')}${button('close','','Готово','secondary-btn')}`;
  }
  const infoCopy={
    games:['Число игр','Только завершённые и подтверждённые игры выбранного формата. Турнир состоит из трёх встреч и считается одним турниром.'],
    wins:['Победы','Подтверждённые победы в этом формате. Ничья не считается победой.'],
    rate:['Доля побед','Победы ÷ все завершённые игры × 100%, округление до целого процента. Если игр нет, показатель не рассчитывается.'],
    strong:['Сильная сторона','Самая высокая доля успешных заданий среди режимов с минимум 10 заданиями. Для дуэли считается участие в назначенных заданиях, для 2 на 2 — участие в записи команды.'],
    solo:['Единоличное первое место','Первое место без других игроков с теми же победами и разницей очков.'],
    shared:['Разделённое первое место','Несколько игроков делят первое место при одинаковых победах и разнице очков.'],
    ranks:['Личная таблица','Сначала сравниваются победы, затем разница очков. При равенстве обоих показателей место делится. Победы и места учитываются только после трёх подтверждённых встреч.']
  };
  function infoModal(){const [title,copy]=infoCopy[state.info]||infoCopy.games;return `<h2 class="dialog-title">${esc(title)}</h2><p class="condition">${esc(copy)}</p>${button('close','','Понятно','main-btn')}`;}
  function celebrationModal(v){
    const unlockedList=awards.filter(unlocked), count=Math.max(1,Math.min(state.celebrationCount||3,3));
    const list=(unlockedList.length?unlockedList:awards).slice(0,count);
    let text=count===1?'Открыто достижение':'Открыто '+count+' достижения';
    return `<div class="celebration"><p class="sparkle">Результат подтверждён</p><div class="celebration-icons">${list.map(a=>iconMark(a,v,{decor:true})).join('')}</div><h2>${text}</h2><p>${count===1?esc(list[0]?.name||''):list.map(a=>esc(a.name)).join(' · ')}</p>${button('celebration-view',list[0]?.id||'','Посмотреть','main-btn')}${button('close','','Позже','secondary-btn')}</div>`;
  }
  function dialogContent(v){
    if(state.modal==='award'||state.awardId&&state.modal==null)return detail(v);
    if(state.modal==='players')return playersModal();
    if(state.modal==='title')return titleModal(v);
    if(state.modal==='edit-pins')return pinEditModal(v);
    if(state.modal==='info')return infoModal();
    if(state.modal==='celebration')return celebrationModal(v);
    return '';
  }
  function modalMarkup(v,lab=false){
    if(!state.modal&&!state.awardId)return '';
    const isActive=v===activeVariant||!state.compare||lab;
    const content=dialogContent(v);if(!content)return '';
    const a=byId.get(state.awardId);
    return `<div class="backdrop ${lab?'lab-modal':''}" data-action="backdrop" data-variant="${v}"><section class="dialog ${a?'r-'+a.rarity:''}" role="dialog" aria-modal="${isActive}" aria-label="${attr(a?.name||'Окно профиля')}" tabindex="-1" data-dialog-key="${attr([state.modal,state.awardId,state.replacement].join('|'))}">${button('close','','×','close','aria-label="Закрыть"')}${content}</section></div>`;
  }
  function pane(v){
    const p=person();
    let body;
    if(state.view==='gallery')body=gallery(v,p);
    else if(state.view==='stats')body=statsPage(v,p);
    else body=v==='A'?profileA(p):v==='B'?profileB(p):profileC(p);
    return `<div class="variant-col ${state.variant===v?'active':''}" data-variant-column="${v}"><div class="variant-label"><b>${variantLetters[v]} · ${names[v]}</b><span>${esc(styleNames[v])}</span></div><article class="phone variant-${v}" data-variant="${v}" data-view="${attr(state.view)}" style="--accent:${color(p)}">${phoneHead(v)}
      <div class="phone-scroll" tabindex="0" aria-label="Экран ${attr(names[v])}" ${state.modal||state.awardId?'inert':''}>${body}</div>${state.view==='profile'&&v!=='C'?`<footer class="profile-footer" ${state.modal||state.awardId?'inert':''}>${button('view','gallery','Все достижения <span aria-hidden="true">›</span>','main-btn')}</footer>`:''}${modalMarkup(v)}</article></div>`;
  }
  function iconPair(a,v){
    return button('lab-award',a.id+'|'+v,`<span class="tiny">${icon(a.id,v,v)}</span><span class="large">${icon(a.id,v,v)}</span>`,'icon-pair',`aria-label="${attr(a.name+' · '+styleNames[v]+'. Увеличить')}"`);
  }
  function iconsPage(){
    return `<div class="icon-lab"><p class="kicker">Графика отдельно от компоновки</p><h1>Иконки достижений</h1><p class="lead">Шесть знаков в трёх стилях: 32 px и 112 px. Любую из 40 наград можно увеличить. Остальные 34 показаны в рекомендуемом контурном стиле до выбора.</p>
     <div class="icon-comparison icon-compare-head"><span class="compare-name">Награда</span>${variants.map(v=>`<b>${variantLetters[v]} · ${styleNames[v]}</b>`).join('')}</div>
     ${keyIds.map(id=>{const a=byId.get(id);return a?`<div class="icon-comparison"><h2>${esc(a.name)}</h2>${variants.map(v=>iconPair(a,v)).join('')}</div>`:''}).join('')}
     <div class="section-head" style="margin-top:24px"><h2>Все 40 знаков</h2><span class="caption">Нажми для увеличения</span></div>
     <div class="lab-grid">${awards.map(a=>button('lab-award',a.id+'|A',iconMark(a,'A',{decor:true,forced:'A'})+`<span class="badge-name">${esc(a.name)}</span>`,'badge r-'+a.rarity,`aria-label="Увеличить ${attr(a.name)}"`)).join('')}</div>
     ${modalMarkup(state.labStyle||'A',true)}
     </div>`;
  }
  function renderToolbar(){
    toolbar.innerHTML=`<div class="demo-brand"><strong>КВИП · PLAYER CARDS 02</strong><span>Интерактивный прототип · синтетические данные</span></div>
    <div class="demo-nav">${variants.map(v=>button('variant',v,variantLetters[v],'',`aria-pressed="${pressed('variant',v)}" aria-label="Вариант ${variantLetters[v]}: ${names[v]}"`)).join('')}${button('compare','',state.compare?'Вместе ✓':'Вместе','',`aria-pressed="${state.compare}"`)}${button('view',state.view==='icons'?'profile':'icons',state.view==='icons'?'Карточки':'Иконки','',`aria-pressed="${state.view==='icons'}"`)}</div>
    <div class="demo-options">
       <label>Экран <select data-action="view" aria-label="Экран демо"><option value="profile" ${selected('view','profile')}>Профиль</option><option value="gallery" ${selected('view','gallery')}>Достижения</option><option value="stats" ${selected('view','stats')}>Статистика</option><option value="icons" ${selected('view','icons')}>Иконки</option></select></label>
       <label>Знаки <select data-action="style" aria-label="Стиль знаков"><option value="auto" ${selected('iconStyle','auto')}>По варианту</option>${variants.map(v=>`<option value="${v}" ${selected('iconStyle',v)}>${esc(styleNames[v])}</option>`).join('')}</select></label>
       <label>Тон <select data-action="tone" aria-label="Тон текста"><option value="calm" ${selected('tone','calm')}>Спокойный</option><option value="playful" ${selected('tone','playful')}>Игровой</option></select></label>
       <label>Финал <select data-action="celebration-count" aria-label="Количество наград после финала"><option value="1" ${state.celebrationCount===1?'selected':''}>1 награда</option><option value="3" ${state.celebrationCount===3?'selected':''}>3 награды</option></select></label>
       ${button('celebrate','','Показать финал')}
    </div>`;
  }
  function scrollKey(v){return [state.profileId,state.view,v].join('|');}
  function rememberScroll(){
    stage.querySelectorAll('.phone').forEach(p=>{const sc=p.querySelector('.phone-scroll');if(sc&&p.offsetWidth)scrolls.set([p.dataset.profileId||state.profileId,p.dataset.view||state.view,p.dataset.variant].join('|'),sc.scrollTop);const d=p.querySelector('.dialog');if(d&&p.offsetWidth)dialogScrolls.set([p.dataset.profileId||state.profileId,p.dataset.variant,d.dataset.dialogKey].join('|'),d.scrollTop);});
  }
  function focusKey(el){
    if(!el||!el.dataset?.action)return null;
    return {variant:el.closest('.phone')?.dataset.variant||null,action:el.dataset.action,value:el.dataset.value??el.value??'',lab:!!el.closest('.icon-lab')};
  }
  function restoreFocus(key){
    if(!key)return;
    const scope=key.variant?stage.querySelector(`.phone[data-variant="${key.variant}"]`):key.lab?stage.querySelector('.icon-lab'):toolbar;
    if(!scope)return;
    const target=[...scope.querySelectorAll('[data-action]')].find(e=>e.dataset.action===key.action&&(e.dataset.value??e.value??'')===key.value&&e.offsetWidth);
    target?.focus({preventScroll:true});
  }
  function render({remember=false,focus=false}={}){
    const oldFocus=remember&&!focus?focusKey(document.activeElement):null;
    if(remember)rememberScroll();
    svgSequence=0;
    renderToolbar();
    const isLab=state.view==='icons';
    stage.className='demo-stage'+(state.compare&&!isLab?' compare':'');
    if(isLab)stage.innerHTML=iconsPage();
    else {
      const vs=state.compare?variants:[state.variant];
      stage.innerHTML=vs.map(pane).join('');
      stage.querySelectorAll('.phone').forEach(p=>{p.dataset.profileId=state.profileId;const sc=p.querySelector('.phone-scroll');const y=scrolls.get(scrollKey(p.dataset.variant));if(sc&&y!=null)sc.scrollTop=y;const d=p.querySelector('.dialog');if(d){const dy=dialogScrolls.get([state.profileId,p.dataset.variant,d.dataset.dialogKey].join('|'));if(dy!=null)d.scrollTop=dy;}});
    }
    if(focus){
      const host=stage.querySelector(`.phone[data-variant="${activeVariant}"] .dialog`)||stage.querySelector('.dialog');
      const target=host?.querySelector('.close')||host;
      target?.focus({preventScroll:true});
    }
    if(pendingFocus){const key=pendingFocus;pendingFocus=null;restoreFocus(key);}else if(oldFocus)restoreFocus(oldFocus);
  }
  function status(text){document.getElementById('status-live').textContent=text;}
  function route(){return {view:state.view,awardId:state.awardId,modal:state.modal,info:state.info,labStyle:state.labStyle,depth:routeDepth};}
  function pushRoute(){
    routeDepth++;
    try{history.pushState({pc02:route()},'');}catch{}
  }
  function applyRoute(r){
    rememberScroll();state.view=r?.view||'profile';state.awardId=r?.awardId||null;state.modal=r?.modal||null;state.info=r?.info||null;state.labStyle=r?.labStyle||'A';state.source=false;state.replacement=null;routeDepth=r?.depth||0;pendingFocus=focusReturn;focusReturn=null;render();
  }
  function openView(view){
    if(!['profile','gallery','stats','icons'].includes(view))return;
    if(state.view===view&&!state.modal&&!state.awardId){render({remember:true});return;}
    rememberScroll();state.view=view;state.awardId=null;state.modal=null;state.replacement=null;state.source=false;pushRoute();render();
  }
  function openModal(type,key,origin){
    rememberScroll();focusReturn=focusKey(origin);state.modal=type;state.awardId=type==='award'?key:null;if(type==='award')state.lastAwardId=key;
    state.source=false;state.replacement=null;state.info=type==='info'?key:null;pushRoute();render({focus:true});
  }
  function closeModal(){
    if(!state.modal&&!state.awardId)return;
    if(state.replacement){state.replacement=null;render({remember:true,focus:true});return;}
    // Modal close is synchronous; replace the history entry with the cleared route
    // and pop back on explicit browser Back without leaving the HTML prematurely.
    if(routeDepth>0){
      history.back();
    }else{
      state.awardId=null;state.modal=null;state.source=false;state.info=null;pendingFocus=focusReturn;focusReturn=null;render({remember:true});
    }
  }
  function mutatePrefs(action,value){
    const p=pref();
    if(action==='pin'){
      if(!achev(value).unlocked||p.pins.includes(value))return;
      if(p.pins.length>=3){state.replacement=value;render({remember:true,focus:true});return;}
      p.pins.push(value);status('Награда добавлена на витрину');
    }else if(action==='remove-pin'){
      p.pins=p.pins.filter(x=>x!==value);status('Награда убрана с витрины');
    }else if(action==='choose-replacement'){
      const id=state.replacement,index=p.pins.indexOf(value);
      if(id&&index>=0&&achev(id).unlocked&&!p.pins.includes(id))p.pins[index]=id;
      state.replacement=null;status('Награда заменена');
    }else if(action==='make-main'){
      if(p.pins.includes(value))p.pins=[value,...p.pins.filter(x=>x!==value)];
      status('Главная награда изменена');
    }else if(action==='move-up'||action==='move-down'){
      const i=p.pins.indexOf(value),j=i+(action==='move-up'?-1:1);
      if(i>=0&&j>=0&&j<p.pins.length)[p.pins[i],p.pins[j]]=[p.pins[j],p.pins[i]];
    }else if(action==='choose-title'){
      if(value&&!achev(value).unlocked)return;
      p.title=value||null;status(value?'Звание выбрано':'Звание убрано');
    }
    render({remember:true});
  }
  function dispatch(action,value,origin){
    const v=origin?.closest('.phone')?.dataset.variant;
    if(v){activeVariant=v;state.variant=v;}
    if(action==='variant'){
      if(!variants.includes(value))return;
      activeVariant=value;state.variant=value;render({remember:true,focus:!!state.modal});return;
    }
    if(action==='compare'){state.compare=!state.compare;render({remember:true,focus:!!state.modal});return;}
    if(action==='format'){if(formatNames[value]){state.format=value;render({remember:true});}return;}
    if(action==='filter-group'||action==='filter-state'||action==='sort'||action==='tone'||action==='style'){
      const field=({ 'filter-group':'filterGroup','filter-state':'filterState','sort':'sort','tone':'tone','style':'iconStyle'})[action];
      const key=focusKey(origin);state[field]=value;
      if(action.startsWith('filter')||action==='sort'){
        rememberScroll();for(const v of variants)scrolls.set(scrollKey(v),0);pendingFocus=key;render();
      }else{pendingFocus=key;render({remember:true});}
      return;
    }
    if(action==='view'){openView(value);return;}
    if(action==='award'&&byId.has(value)){openModal('award',value,origin);return;}
    if(action==='lab-award'){
      const [id,style]=String(value).split('|');if(byId.has(id)){state.labStyle=style||'A';openModal('award',id,origin);}return;
    }
    if(['players','title','edit-pins'].includes(action)){openModal(action,'',origin);return;}
    if(action==='info'){openModal('info',value,origin);return;}
    if(action==='profile'){
      if(!profiles.some(p=>p.id===value))return;
      state.profileId=value;status('Выбран профиль '+fullName(person()));closeModal();return;
    }
    if(['pin','remove-pin','choose-replacement','make-main','move-up','move-down','choose-title'].includes(action)){mutatePrefs(action,value);return;}
    if(action==='cancel-replacement'){state.replacement=null;render({remember:true,focus:true});return;}
    if(action==='source'){state.source=!state.source;render({remember:true});return;}
    if(action==='close'||action==='backdrop'){closeModal();return;}
    if(action==='celebration-count'){state.celebrationCount=Number(value)||3;render({remember:true});return;}
    if(action==='celebrate'){if(state.view==='icons')openView('profile');openModal('celebration','',origin);return;}
    if(action==='celebration-view'){
      state.filterGroup='all';state.filterState='open';state.sort='catalog';openView('gallery');return;
    }
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('button[data-action]');
    if(button&&!button.disabled){dispatch(button.dataset.action,button.dataset.value,button);return;}
    const backdrop=e.target.closest('.backdrop');
    if(backdrop&&e.target===backdrop){dispatch('backdrop','',backdrop);}
  });
  document.addEventListener('change',e=>{
    const sel=e.target.closest('select[data-action]');
    if(sel)dispatch(sel.dataset.action,sel.value,sel);
  });
  document.addEventListener('keydown',e=>{
    if((state.modal||state.awardId)&&e.key==='Escape'){e.preventDefault();closeModal();return;}
    if((state.modal||state.awardId)&&e.key==='Tab'){
      const dialog=stage.querySelector(`.phone[data-variant="${activeVariant}"] .dialog`)||stage.querySelector('.dialog');
      if(!dialog)return;
      const focusable=[...dialog.querySelectorAll('button:not([disabled]),select:not([disabled]),[tabindex="0"]')].filter(el=>el.offsetWidth);
      if(!focusable.length)return;
      const first=focusable[0],last=focusable.at(-1),cur=document.activeElement;
      if(e.shiftKey&&(cur===first||!dialog.contains(cur))){e.preventDefault();last.focus();}
      if(!e.shiftKey&&(cur===last||!dialog.contains(cur))){e.preventDefault();first.focus();}
    }
  });
  window.addEventListener('popstate',e=>{applyRoute(e.state?.pc02);});
  try{history.replaceState({pc02:route()},'');}catch{}
  globalThis.PC02_DEMO={
    get(){return JSON.parse(JSON.stringify({...state,pins:[...pref().pins],title:pref().title,preferences}));},
    set(next={}){
      rememberScroll();
      for(const field of ['variant','profileId','format','view','filterGroup','filterState','sort','tone','iconStyle','compare','source','celebrationCount','modal','info','labStyle'])if(Object.hasOwn(next,field))state[field]=next[field];
      if(Object.hasOwn(next,'awardId')){state.awardId=next.awardId;state.modal=next.awardId?'award':(next.modal||null);state.replacement=null;state.lastAwardId=next.awardId||state.lastAwardId;}
      if(next.variant)activeVariant=next.variant;
      routeDepth=0;try{history.replaceState({pc02:route()},'');}catch{}
      render({focus:!!(state.awardId||state.modal)});
      return this.get();
    },
    dispatch(action,value){dispatch(action,value,null);return this.get();}
  };
  const query=new URLSearchParams(location.search);
  const initial={};
  if(variants.includes(query.get('variant')))initial.variant=query.get('variant');
  if(['profile','gallery','stats','icons'].includes(query.get('view')))initial.view=query.get('view');
  if(byId.has(query.get('award')))initial.awardId=query.get('award');
  if(query.get('compare')==='0')initial.compare=false;
  if(Object.keys(initial).length)globalThis.PC02_DEMO.set(initial);else render();
})();
