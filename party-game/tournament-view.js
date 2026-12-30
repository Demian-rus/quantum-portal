'use strict';
// "Табло" presents the committed tournament snapshot. It never deals, writes
// scores, or performs navigation: only the controller may act on a user command.
(function tournamentBoardView(root){
 const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const idOf = p => p?.profileId ?? p?.id;
 const palette = {coral:'#ff827e',cyan:'#9aeee6',violet:'#af98ff',green:'#a8ef9b',yellow:'#f5df87',pink:'#f49ecb',orange:'#ffb06e',blue:'#88baff'};
 const colorOf = p => Object.hasOwn(palette,p?.color) ? palette[p.color] : /^#[\da-f]{6}$/i.test(p?.color||'') ? p.color : '#bfabff';
 const ico = name => '<svg class="qt-ico" aria-hidden="true" focusable="false"><use href="./assets/neon/icons.svg?v=1#ui-'+name+'"></use></svg>';
 const cup = () => '<svg class="qt-ico qt-cup" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8.8 6.2h14.4l-.8 9.2c-.4 3.4-3 6-6.4 6s-6-2.6-6.4-6z"/><path d="M9 8.6H4.4v2.6a5.8 5.8 0 0 0 5.7 5.7m12.9-8.3h4.5v2.6a5.8 5.8 0 0 1-5.7 5.7M16 21.6v3.8m-5.4 2h10.8M12.1 8.9h7.7"/></svg>';
 const dot = p => '<i class="qt-dot" style="--qt-person:'+colorOf(p)+'" aria-hidden="true"></i>';
 const diff = n => n>0?'+'+n:n<0?'−'+(-n):'0';
 const score = r => r.scores.join(' : ');
 const two = n => String(n).padStart(2,'0');
 function directory(players){
  const mapped=new Map(),counts=new Map();
  const key=s=>String(s||'').trim().normalize('NFKC').toLocaleLowerCase('ru');
  for(const p of players) if(p) counts.set(key(p.name),(counts.get(key(p.name))||0)+1);
  // Slot numbers belong to these four frozen IDs, not to the standings order.
  players.forEach((p,i)=>{if(p)mapped.set(idOf(p),{...p,display:p.name+(counts.get(key(p.name))>1?' · №'+(i+1):'')});});
  return mapped;
 }
 function picker(slots=[]){
  const four=Array.from({length:4},(_,i)=>slots[i]||null),map=directory(four),count=four.filter(Boolean).length;
  return '<div class="qt-picker"><div class="qt-subhead"><h3>Четвёрка турнира</h3><span class="qt-count" aria-live="polite">Выбрано <b>'+count+' из 4</b></span></div>'+
   four.map((p,i)=>{const label=p?map.get(idOf(p)).display:'Выбрать игрока';return '<button type="button" class="qt-slot" data-tournament-slot="'+i+'" aria-haspopup="dialog" aria-label="'+esc((p?'Заменить игрока: '+label:'Выбрать игрока')+', место '+(i+1))+'"><span class="qt-slot-num" aria-hidden="true">'+two(i+1)+'</span><span class="qt-slot-who">'+(p?dot(p):'')+'<span>'+esc(label)+'</span></span><span class="qt-slot-act" aria-hidden="true">'+(p?'Заменить':'Выбрать')+' '+ico('chevron')+'</span></button>';}).join('')+
   '<button type="button" class="qt-create" data-tournament-create aria-haspopup="dialog">'+ico('plus')+'Создать профиль</button></div>';
 }
 // The number/initials of a profile are part of its display label. Keep a
 // trailing numeric token with the preceding word; still permit long indivisible
 // names to wrap to the available width. Never parse "+" inside a player's name.
 const labelHTML=p=>esc(p.display.replace(/ ([№]?\d+)(?= |$)/gu,'\u00a0$1'));
 const person=(p,extra='')=>'<span class="qt-person '+extra+'" data-qt-person="'+esc(idOf(p))+'">'+dot(p)+'<span class="qt-person-name">'+labelHTML(p)+'</span></span>';
 function members(ids,lookup){
  return '<span class="qt-members">'+person(lookup(ids[0]))+'<span class="qt-member-next"><span class="qt-plus" aria-hidden="true">+</span>'+person(lookup(ids[1]))+'</span></span>';
 }
 function schedule(plan,results,lookup,final){
  const body=plan.map((m,i)=>{
   const r=results.find(v=>v.matchIndex===i);
   const p=m.teams.map(t=>t.map(id=>lookup(id).display).join(' + '));
   return '<div class="qt-match"><span class="qt-meta" aria-label="Партия '+(i+1)+'">'+two(i+1)+'</span><span class="qt-schedule-pairs">'+m.teams.map(t=>members(t,lookup)).join('')+'</span>'+(r?'<strong aria-label="Счёт в порядке пар: '+esc(score(r))+'"><span class="qt-score-value">'+esc(score(r))+'</span>'+(r.scores[0]===r.scores[1]?'<small>Тай-брейк: '+esc(p[r.winnerSide])+'</small>':'')+'</strong>':'<span></span>')+'</div>';
  }).join('');
  return '<details class="qt-schedule"><summary>'+(final?'Результаты трёх партий':'Расписание трёх партий')+ico('chevron-down')+'</summary>'+body+'</details>';
 }
 function table(rows,lookup){
  return '<table class="qt-table" aria-label="Личные места игроков"><thead><tr><th scope="col" aria-label="Место">№</th><th scope="col">Игрок</th><th scope="col">Победы</th><th scope="col">Разница</th></tr></thead><tbody>'+rows.map(q=>{
   const p=lookup(q.profileId);
   return '<tr data-qt-rank="'+q.rank+'"><td>'+q.rank+'</td><th scope="row">'+person(p)+'</th><td>'+q.wins+'</td><td><button type="button" class="qt-stat" data-qt-stat="'+esc(q.profileId)+'"'+(q.diff<0?' data-negative':'')+' aria-haspopup="dialog" aria-label="'+esc(p.display+', разница очков '+diff(q.diff)+', показать расчёт')+'">'+diff(q.diff)+'</button></td></tr>';
  }).join('')+'</tbody></table>';
 }
 function starter(m,lookup){
  const n=m.opening.teamIndex,row=m.teams[n],index=m.opening.setterPlayerIndices[n];
  return '<div class="qt-starter" aria-label="Первые роли"><div class="qt-role"><span class="qt-role-label">Берёт телефон</span>'+person(lookup(row[index]))+'</div><div class="qt-role"><span class="qt-role-label">Отгадывает</span>'+person(lookup(row[1-index]))+'</div></div>';
 }
 function pairRows(m,lookup,result){
  return '<div class="qt-pair-list'+(result?' qt-pair-result':'')+'" aria-label="Составы пар">'+m.teams.map((ids,i)=>'<div class="qt-pair-row"><span class="qt-meta" aria-label="Пара '+(i+1)+'">'+two(i+1)+'</span>'+members(ids,lookup)+(result?'<strong class="qt-side-score" aria-label="Очки пары '+(i+1)+': '+result.scores[i]+'">'+result.scores[i]+'</strong>':'')+'</div>').join('')+'</div>';
 }
 function previousMatch(m,r,lookup,number){
  const legacyWinner=r.scores[0]===r.scores[1]?'<p class="qt-tie-winner">Тай-брейк: '+esc(m.teams[r.winnerSide].map(id=>lookup(id).display).join(' + '))+'</p>':'';
  return '<details class="qt-last-match"><summary class="qt-score"><span>Партия '+number+' завершена</span><strong class="qt-score-value" aria-label="Счёт в порядке пар: '+esc(score(r))+'">'+esc(score(r))+'</strong>'+ico('chevron-down')+'</summary>'+pairRows(m,lookup,r)+legacyWinner+'</details>';
 }
 const title=(k,t,description='')=>'<div class="qt-eyebrow">'+k+'</div><h1 id="qt-title" class="qt-title" tabindex="-1">'+t+'</h1>'+(description?'<p class="qt-blurb">'+description+'</p>':'');
 const command=(act,content,cl)=>'<button type="button" class="'+cl+'" data-qt-action="'+act+'">'+content+'</button>';
 function top(done,menuButton){
  const brand='<span class="qt-brandmark" aria-hidden="true"><i></i><i></i><i></i></span>КВИП';
  return '<header class="qt-header"><div class="qt-line">'+(menuButton?'<button type="button" class="qt-brand" data-qt-action="menu" aria-label="В меню КВИП">'+brand+'</button>':'<span class="qt-brand">'+brand+'</span>')+'<span class="qt-format">'+cup()+' Турнир</span></div><div class="qt-progress" role="img" aria-label="Завершено партий: '+done+' из трёх">'+[0,1,2].map(n=>'<i class="'+(n<done?'qt-done':n===done?'qt-next':'')+'"></i>').join('')+'</div></header>';
 }
 function reason(rows,lookup){
  const leaders=rows.filter(q=>q.rank===1),win=esc(lookup(leaders[0].profileId).display),tieWins=rows.filter(q=>q.wins===leaders[0].wins).length;
  if(leaders.length>1)return 'У лидеров равны победы и разница очков. Первое место разделено.';
  if(tieWins>1)return (tieWins===3?'У троих по '+(leaders[0].wins===2?'две победы':'одной победе')+'. ':'')+win+' на первом месте по разнице очков: <b>'+diff(leaders[0].diff)+'</b>.';
  return win+' на первом месте по числу побед.';
 }
 function detail(host,q,lookup,plan,results){
  const who=lookup(q.profileId);
  const items=results.map(r=>{const side=plan[r.matchIndex].teams.findIndex(ids=>ids.includes(q.profileId)),a=r.scores[side],b=r.scores[1-side];return '<li><span>Партия '+(r.matchIndex+1)+'</span><span>'+a+' : '+b+'</span><strong>'+diff(a-b)+'</strong></li>';}).join('');
  const d=host.ownerDocument.createElement('dialog');d.className='qt-detail';d.setAttribute('aria-labelledby','qt-detail-title');
  d.innerHTML='<header><div class="qt-eyebrow">ЛИЧНЫЙ РЕЗУЛЬТАТ</div><h2 id="qt-detail-title">'+dot(who)+esc(who.display)+'</h2></header><dl><div><dt>Победы / поражения</dt><dd>'+q.wins+' / '+q.losses+'</dd></div><div><dt>Очки за / против</dt><dd>'+q.pointsFor+' / '+q.pointsAgainst+'</dd></div><div><dt>Разница очков</dt><dd>'+diff(q.diff)+'</dd></div></dl><ol aria-label="Очки в порядке: своя пара, соперники, разница">'+items+'</ol><form method="dialog"><button class="qt-primary" type="submit" autofocus>Закрыть</button></form>';
  host.append(d);
  d.addEventListener('close',()=>d.remove(),{once:true});
  d.addEventListener('click',event=>{if(event.target!==d)return;const r=d.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)d.close();});
  d.showModal();
 }
 function closeDetails(){const d=root.document?.querySelector('.qt-detail[open]');if(!d)return false;d.close();return true;}
 function render(host,model,actions={}){
  const {phase,players,plan,results=[],turnsPerMatch=12}=model;
  const done=results.length,final=phase==='completed',first=phase==='draw';
  if(!['draw','between','completed'].includes(phase)||first&&done!==0||phase==='between'&&(done!==1&&done!==2)||final&&done!==3)throw Error('Несогласованный этап турнирного табло.');
  const map=directory(players),lookup=id=>map.get(id);
  const rows=root.QuipTournamentMath.standings(players,plan,results),leaders=rows.filter(q=>q.rank===1),leadNames=leaders.map(q=>esc(lookup(q.profileId).display)).join(', ');
  const p=plan[done];let body,foot;
  if(first){
   body=title('ЖЕРЕБЬЁВКА ЗАВЕРШЕНА','Партия 1 из 3')+'<div class="qt-section">'+pairRows(p,lookup)+starter(p,lookup)+'</div>'+schedule(plan,results,lookup,false);
   foot=command('start','Начать партию 1 из 3','qt-primary')+'<span class="qt-caption">'+Number(turnsPerMatch)+' ходов в партии · '+Number(turnsPerMatch)*3+' за турнир</span>';
  }else if(!final){
   const last=results.find(r=>r.matchIndex===done-1);
   body=previousMatch(plan[last.matchIndex],last,lookup,done)+'<div class="qt-section qt-next-title">'+title('СЛЕДУЮЩАЯ ВСТРЕЧА','Партия '+(done+1)+' из 3')+'</div>'+pairRows(p,lookup)+starter(p,lookup)+'<div class="qt-section"><div class="qt-subhead"><h2>Личная таблица</h2><span class="qt-meta">После '+done+' '+(done===1?'партии':'партий')+'</span></div>'+table(rows,lookup)+'</div>';
   foot=command('start','Начать партию '+(done+1)+' из 3 '+ico('arrow'),'qt-primary');
  }else{
   body=title('ФИНАЛЬНОЕ ТАБЛО','Личные места','Все три партии подтверждены.')+'<div class="qt-section"><div class="qt-subhead"><h2>'+cup()+' '+(leaders.length>1?'Делят первое: ':'Первое место: ')+leadNames+'</h2></div>'+table(rows,lookup)+'</div><p class="qt-reason">'+reason(rows,lookup)+'</p>'+schedule(plan,results,lookup,true);
   foot=command('rematch','Ещё турнир '+ico('shuffle'),'qt-primary')+command('menu','В меню','qt-secondary');
  }
  host.classList.add('qt-scene');host.dataset.qtPhase=phase;host.setAttribute('aria-labelledby','qt-title');
  host.innerHTML=top(done,!final)+'<div class="qt-scroll" tabindex="0" role="region" aria-labelledby="qt-title">'+body+'</div><footer class="qt-footer">'+foot+'</footer>';
  host.onclick=event=>{const btn=event.target.closest('button');if(!btn||!host.contains(btn))return;
   if(btn.hasAttribute('data-qt-stat')){const q=rows.find(q=>q.profileId===btn.dataset.qtStat);if(q)detail(host,q,lookup,plan,results);return;}
   const act=btn.dataset.qtAction;if(['start','rematch','menu'].includes(act)&&typeof actions[act]==='function')actions[act]();
  };
  return host;
 }
 root.QuipTournamentView=Object.freeze({render,picker,closeDetails});
})(globalThis);
