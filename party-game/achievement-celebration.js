'use strict';
// Acknowledges only an explicitly confirmed, durably committed result. This is
// presentation only: no game/history writes, no sound, no timer control.
(function(root){
 const supported={duel:new Set(['duel','modes']),team:new Set(['team']),tournament:new Set(['tournament'])};
 function changed(kind,ids,before,after,engine=root.QuipAchievements){
  if(!engine||!supported[kind]||!before?.store||!after?.store||before.store.storeId!==after.store.storeId)return [];
  const out=[];
  for(const id of new Set(ids)){
   const old=engine.evaluate({...before,profileId:id}),next=engine.evaluate({...after,profileId:id});
   const gained=engine.awards.filter(a=>supported[kind].has(a.group)&&!old.achievements[a.id]?.unlocked&&next.achievements[a.id]?.unlocked).map(a=>a.id);
   if(gained.length)out.push({profileId:id,awards:gained});
  }
  return out;
 }
 let latest=null;
 const resultHost=()=>typeof document==='undefined'?null:activeScene==='results'?document.querySelector('#results-content'):activeScene==='tournament'&&root.QuipTournamentController?.displayed?.phase==='completed'?document.querySelector('#scene-tournament .qt-scroll'):null;
 function flush(){
  if(!latest||!latest.gained.length)return;
  const host=resultHost();if(!host||host.querySelector('.quip-achievement-celebration'))return;
  const {gained,storeId}=latest;
  if(typeof profileStore!=='undefined'&&profileStore?.storeId!==storeId){latest=null;return;}
  const n=gained.reduce((sum,g)=>sum+g.awards.length,0);
  const box=document.createElement('aside');box.className='quip-achievement-celebration';box.setAttribute('role','status');
  const label=document.createElement('div');label.className='quip-achievement-celebration-copy';
  const strong=document.createElement('strong');strong.textContent=n===1?'Открыто достижение':'Открыто '+n+' '+(n%100>=11&&n%100<=14?'достижений':n%10===1?'достижение':n%10>=2&&n%10<=4?'достижения':'достижений');label.append(strong);
  const subtitle=document.createElement('span');subtitle.textContent=gained.map(g=>profileStore?.profiles.find(p=>p.id===g.profileId)?.name||'Игрок').join(' · ');label.append(subtitle);
  const button=document.createElement('button');button.type='button';button.textContent='Посмотреть';
  button.addEventListener('click',async()=>{const id=gained[0].profileId;latest=null;box.remove();if(root.QuipTeams?.active&&!root.QuipTeams.tournamentActive){backToMenu();await root.QuipTeams.whenIdle();if(root.QuipTeams.blocked)return;}statisticsProfileId=id;openStatistics();});
  box.append(label,button);host.prepend(box);latest=null;
 }
 function queue(kind,ids,before,after){
  try{const gained=changed(kind,ids,before,after);if(!gained.length)return;latest={storeId:after.store.storeId,gained};queueMicrotask(flush);}catch{/* Presentation must never fail a committed result. */}
 }
 function duelCommitted(before,after,ids){queue('duel',ids,{store:before},{store:after});}
 function teamCommitted(store,beforeResults,afterResults,ids){
  try{const imported=store.teamStatistics?.results||[],merge=root.QuipTeamStatistics.merge;
   queue('team',ids,{store,teamResults:merge(imported,beforeResults)},{store,teamResults:merge(imported,afterResults)});
  }catch{}
 }
 function tournamentCommitted(store,beforeRows,afterRows,ids){
  try{const imported=store.achievements?.tournaments||[],merge=root.QuipTournamentStorage.mergeCompletedHistory;
   queue('tournament',ids,{store,tournaments:merge(imported,beforeRows)},{store,tournaments:merge(imported,afterRows)});
  }catch{}
 }
 function reset(){latest=null;}
 if(typeof module==='object'&&module.exports)module.exports={changed};
 else root.QuipAchievementCelebration=Object.freeze({duelCommitted,teamCommitted,tournamentCommitted,flush,reset});
})(globalThis);
