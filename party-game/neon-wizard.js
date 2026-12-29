'use strict';
// Presentation only. The existing wizard remains the sole owner of navigation,
// profiles, catalog membership, settings, match start, and persistence.
(()=>{
 if(typeof window==='undefined'||typeof document.querySelector!=='function'||typeof MutationObserver!=='function')return;
 const $id=id=>document.getElementById(id),scene=$id('scene-wizard');
 if(!scene)return;
 const sprite='./assets/neon/icons.svg?v=1#',icon=(key,cls='')=>'<svg class="qn-icon '+cls+'" aria-hidden="true" focusable="false"><use href="'+sprite+escapeHTML(key)+'"></use></svg>';
 const num=n=>n.toLocaleString('ru-RU'),plural=(n,a,b,c)=>n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c;
 const unique=n=>num(n)+' '+plural(n,'уникальное задание','уникальных задания','уникальных заданий');
 const title=s=>s.charAt(0).toUpperCase()+s.slice(1).toLowerCase();
 const summary=$id('wizard-summary'),scroller=$id('wizard-scroll');
 const header=scene.querySelector('.wizard-header'),brand=header?.querySelector(':scope > span'),back=$id('wizard-back');
 if(brand)brand.innerHTML='<span class="qn-brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>КВИП';
 if(back)back.innerHTML=icon('ui-back')+'Назад';
 let pending=false;
 function queue(){if(pending)return;pending=true;queueMicrotask(()=>{pending=false;paint();});}
 const changed=new MutationObserver(queue);const visible=n=>n&&!n.closest('[hidden]');
 const seenRange=new WeakSet();function ranges(){for(const r of scene.querySelectorAll('input[type="range"]')){
  const update=()=>r.style.setProperty('--qn-pos',Math.max(0,Math.min(100,(+r.value-(+r.min||0))*100/((+r.max||100)-(+r.min||0)||1)))+'%');
  if(!seenRange.has(r)){seenRange.add(r);r.addEventListener('input',update);}update();
 }}
 // Source controller owns art, description, ARIA and selection; preserve nodes.
 function sourceCards(){for(const b of scene.querySelectorAll('#wizard-catalog .game-type-choice')){
  if(b.querySelector('.qn-copy'))continue;
  const title=b.querySelector('strong'),count=b.querySelector('.choice-count'),desc=b.querySelector('.qn-description'),tail=b.querySelector('.choice-next');
  if(!title||!count||!desc||!tail)continue;
  const copy=document.createElement('span');copy.className='qn-copy';b.insertBefore(copy,tail);copy.append(title,desc,count);
 }}
 const headings={source:['wizard-catalog','Выберите источник заданий для партии.'],players:['wizard-format-duel','Выберите формат и участников партии.'],rules:['wizard-difficulty','Настройте темп и условия победы.']};
 function intro(k){const item=headings[k];if(!item)return;const node=$id(item[0]);if(!node)return;const dest=k==='players'?node.parentElement.parentElement:node;const it=$id('qn-intro-'+k);if(!it){const p=document.createElement('p');p.id='qn-intro-'+k;p.className='qn-intro';p.textContent=item[1];dest.prepend(p);}}
 const q=escapeHTML,parts=(name,color='',sub='')=>'<div class="qn-actor"><i class="qn-avatar"'+(color?' style="--qn-chip:'+q(color)+'"':'')+' aria-hidden="true">'+q(Array.from(name||'?')[0])+'</i><span><b>'+q(name)+'</b>'+(sub?'<small>'+q(sub)+'</small>':'')+'</span></div>';
 const namesInTeam=i=>[0,1].map(j=>$id('team-profile-'+i+'-'+j)?.querySelector('span:not(.profile-dot):not(.profile-chevron)')?.textContent||'').filter(n=>n&&n!=='ВЫБРАТЬ ПРОФИЛЬ');
 const tag=(k,html)=>{const a=document.createElement('div');a.className='qn-'+k;a.innerHTML=html;return a;};
 function decorateSummary(){
  const rows=[...summary.children].filter(n=>n.querySelector(':scope > dt')&&!n.hasAttribute('data-qn-extra')),k=new Map(rows.map(n=>[n.dataset.qnKey||n.querySelector('dt').textContent,n]));
  const source=k.get('Игра'),players=k.get('Игроки');if(!source||!players)return;
  // Content changes originate in the game and can include arbitrary owner text.
  // Never parse names with separators or trust profile text as markup.
  let pack;try{pack=getContentPack(options.contentPack)}catch{}
  const info=QuipExpansion09.selectionInfo(options.contentPack),ids=info?.ids||[],general=options.contentPack.id==='general',winter=options.contentPack.id==='cx-new-year',mixed=ids.length>1;
  let amount=info?.union?.size;if(!Number.isFinite(amount)&&general){const label=$id('standard-content-count')?.textContent||'';if(/\d/.test(label))amount=Number(label.replace(/\D/g,''));}if(!Number.isFinite(amount)&&pack&&!general)amount=contentPackCount(pack);
  const art=general?'hero-standard':winter?'hero-new-year':mixed?'hero-collections':ids[0]||options.contentPack.id;
  const sourceName=mixed?'Смесь '+ids.length+' '+plural(ids.length,'темы','тем','тем'):(pack?.name||'Набор недоступен');
  const latest=source.querySelector('dd');source.className='qn-source-summary'+(winter?' qn-s-ice':'');
  const labels=ids.map(id=>QuipExpansion09.name(id)),members=mixed?(labels.length>3?'<details class="qn-mix-members"><summary>Состав: '+labels.length+' '+plural(labels.length,'тема','темы','тем')+'</summary><span>'+labels.map(q).join(' · ')+'</span></details>':'<small class="qn-members">'+labels.map(q).join(' · ')+'</small>'):'';
  const keepOpened=latest.querySelector('details')?.open,sourceHTML='<div class="qn-pack-head">'+icon(art,'qn-pack-art')+'<span><small>Источник заданий</small><b>'+q(sourceName)+'</b>'+(Number.isFinite(amount)?'<em>'+unique(amount)+'</em>':'')+'</span></div>'+members;
  latest.innerHTML=sourceHTML;if(keepOpened&&latest.querySelector('details'))latest.querySelector('details').open=true;
  const priority=k.get('Основная тема');source.classList.toggle('qn-has-priority',Boolean(priority));if(priority){priority.className='qn-priority-summary';}
  const tournament=!!globalThis.QuipTournamentSetup?.active,team=$id('wizard-format-teams')?.getAttribute('aria-pressed')==='true';
  const playerDD=players.querySelector('dd');players.className='qn-players-summary';const profiles=team?null:selectedPlayerProfiles();
  if(tournament){const roster=QuipTournamentSetup.selected();playerDD.innerHTML=roster.map((p,i)=>parts(p.name,QUIP_PROFILE_COLORS[p.color],roster.filter(x=>profileNameKey(x.name)===profileNameKey(p.name)).length>1?'Игрок №'+(i+1):'')).join('');}
  else if(team){
   const names=[namesInTeam(0),namesInTeam(1)],titles=[0,1].map(i=>$id('team-title-'+i)?.value.trim()||'Команда '+(i+1));
   if(names.every(n=>n.length===2)){playerDD.innerHTML=names.map((n,i)=>parts(titles[i],i?'#86dacc':'#bfa3ec',n.join(' · '))).join('');}
   else playerDD.textContent='Выберите четыре разных профиля';
  }else if(profiles?.length===2){playerDD.innerHTML=profiles.map(p=>parts(p.name,QUIP_PROFILE_COLORS[p.color])).join('');}else playerDD.textContent='Выберите два разных профиля';
  players.dataset.qnFormat=tournament?'Турнир':team?'2 на 2':'1 на 1';players.classList.toggle('qn-teams',team);players.querySelector('dt').setAttribute('aria-label',team?'Команды':'Игроки');
  const mode=k.get('Режимы');if(mode){mode.className='qn-mode-summary';mode.querySelector('dd').innerHTML=setupActiveModeIds().map(id=>'<span class="qn-mode"><img alt="" src="'+q(MODE_ASSETS[id])+'"><span>'+q(title(getMode(id).title))+'</span></span>').join('')||'Выберите хотя бы один режим';}
  for(const [key,cl] of [['Общие правила','difficulty'],['Базовое время','time'],['Цель','goal']]){const n=k.get(key);if(n){n.className='qn-fact qn-'+cl;n.dataset.qnKey=key;if(cl==='difficulty')n.querySelector('dt').textContent='Сложность';}}
  let modeCount=summary.querySelector('[data-qn-extra="count"]');if(!modeCount){modeCount=tag('fact qn-num-modes','<dt>Режимы</dt><dd></dd>');modeCount.dataset.qnExtra='count';summary.append(modeCount);}modeCount.lastElementChild.textContent=ruCountText(setupActiveModeIds().length,['режим','режима','режимов']);
  const extras=['Очки получает','Дополнительные правила','Сложности заданий','Источники «Напой»'],more=extras.flatMap(key=>k.has(key)?[[key,k.get(key).querySelector('dd').textContent]]:[]);
  let adv=summary.querySelector('[data-qn-extra="advanced"]');if(!adv){adv=tag('advanced-summary','<details><summary>'+icon('ui-settings')+'<span>Дополнительные правила</span>'+icon('ui-chevron-down')+'</summary><dl></dl></details>');adv.dataset.qnExtra='advanced';summary.append(adv);}
  adv.querySelector('dl').innerHTML=more.map(([key,val])=>'<div><dt>'+q(key)+'</dt><dd>'+q(val)+'</dd></div>').join('');
  for(const key of [...extras,'Формат']){const n=k.get(key);if(n)n.hidden=true;}
 }
 function keyboard(){
  const v=window.visualViewport,el=document.activeElement,active=visible(scene)&&scene.contains(el)&&el?.matches('input[type="search"],input[type="text"],input:not([type])')&&v&&Math.abs(v.scale-1)<.05;
  if(active){scene.style.setProperty('--qn-visible-h',v.height+'px');scene.style.setProperty('--qn-vv-top',v.offsetTop+'px');}else{scene.style.removeProperty('--qn-visible-h');scene.style.removeProperty('--qn-vv-top');}
  // Match the height chosen by neon-layout.css. Native PWA bar reveals can
  // cross CSS media breakpoints without changing the locked canvas; they must
  // not suddenly compact the wizard header, source rows or selection sheet.
  const locked=parseFloat(document.documentElement.style.getPropertyValue('--kvip-locked-height'));
  const h=active?v.height:(Number.isFinite(locked)?locked:window.innerHeight),w=window.innerWidth;
  scene.dataset.qnLayout=w>=600&&w>h&&h<=500?'landscape':w<600&&h<=650?'compact':h>=700?'roomy':'normal';
  scene.toggleAttribute('data-qn-short-sheet',h<=460);
 }
 function paint(){if(!visible(scene))return;
  changed.disconnect();try{
   const active=scene.querySelector('[data-wizard-step][aria-current=step]')?.dataset.wizardStep||'1';
   scene.dataset.qnView=visible($id('wizard-rules'))?'advanced':active==='1'?(visible($id('wizard-themes'))?'catalog':'source'):active==='2'?'players':active==='3'?'rules':'confirm';
   sourceCards();for(const key of Object.keys(headings))intro(key);
   for(const step of scene.querySelectorAll('[data-wizard-step]'))step.classList.toggle('qn-past',+step.dataset.wizardStep<+active);
   if(active==='4')decorateSummary();ranges();
   if(!$id('wizard-next')?.hidden){const b=$id('wizard-next');if(!b.querySelector('svg')){b.innerHTML='Далее '+icon('ui-arrow');}}
   const packCurrent=$id('wizard-pack-current');if(packCurrent)packCurrent.classList.add('qn-redundant');
  }finally{watch();}
 }
 function watch(){changed.observe(summary,{childList:true,subtree:true,characterData:true});changed.observe(scene,{attributes:true,attributeFilter:['hidden']});changed.observe($id('wizard-title'),{childList:true,characterData:true,subtree:true});}
 scene.addEventListener('quip:setup-rendered',queue);document.addEventListener('quip:setup-values',queue);scene.addEventListener('focusin',keyboard);scene.addEventListener('focusout',()=>queueMicrotask(keyboard));window.visualViewport?.addEventListener('resize',keyboard);window.visualViewport?.addEventListener('scroll',keyboard);window.addEventListener('resize',keyboard);
 keyboard();watch();queue();
})();
