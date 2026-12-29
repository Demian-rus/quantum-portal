'use strict';
// Production HTML script order and real selection, action, replay and award functions.
// Team-only storage boundary is an in-memory staging sink here, not a Web Locks test.
const assert=require('node:assert/strict');
const {createSimulation}=require('../scripts/game-simulation.cjs');
const summary=[];
for(const team of [false,true]){
 const h=createSimulation(team?777:888);h.context.team=team;
 h.eval(`const policy={...options,modes:DEFAULT_MODES.slice(),awardTo:team?'setter':'guesser',rounds:100,finishType:'rounds',difficulty:'mixed',complications:true,modifierChance:40,riskRounds:true,dice:false};
 if(team){QuipTeamsEngine.install();var record=QuipTeamsEngine.createRecord(policy,[['Лев','Соня'],['Валя','Юра']],{id:'global-evolution-soak-match',random:Math.random});options=record.options;game=record.game;taskMemory=record.taskMemory;persist=()=>true;
 commitReviewState=(next,memory=taskMemory)=>{QuipTeamsEngine.validateRecord({...record,game:next,taskMemory:memory});game=next;taskMemory=memory;return true;};}else{options=policy;newGame();}
 const plain=g=>JSON.stringify([g.matchId,g.scores,g.roundIndex,g.history,g.current,g.modePlannerState,g.taskHistory]);game.dice=false;`);
 for(let i=0;i<100;i++){
  h.context.turn=i;
  h.eval(`handleAction('roll');
  if(game.current.modeId==='approx'){handleAction('reveal-approx');handleAction('award-'+['a','b','both','none'][turn%4]);}
  else{
   if(gpBriefPending(game.current)){
    if(game.current.conditions.some(c=>c.mechanic==='opponent-letter'&&!c.params.selected))handleAction('gp-letter-0');
    handleAction('gp-brief-done');
    if(gpBriefPending(game.current)||game.current.visible)throw Error('Incorrect public handoff');
   }
   handleAction('toggle-word');if(game.phase==='countdown')beginAutomaticRound();else handleAction('start-timer');
   if(game.current.modeId==='blitz'){if(turn%2===0)handleAction('blitz-skip');for(let j=0;j<(turn%5===0?2:3);j++)handleAction('blitz-correct');
    if(game.phase==='play')handleAction('finish-early');handleAction(turn%5===0?'no':'yes');}
   else handleAction(turn%5===0?'wrong-now':'correct-now');
  }`);
  assert.equal(h.eval('game.roundIndex'),i+1,team+' '+i);
  if(i===46){const before=h.eval('plain(game)');
   if(team)h.eval('var restored=JSON.parse(JSON.stringify({...record,game,taskMemory}));QuipTeamsEngine.validateRecord(restored);game=restored.game;taskMemory=restored.taskMemory');
   else h.eval('restoreSession();game.dice=false');assert.equal(h.eval('plain(game)'),before);
  }
 }
 assert.equal(h.eval('game.phase'),'review');h.eval("handleAction('confirm-results')");assert.equal(h.eval('game.phase'),'results');
 const r=JSON.parse(h.eval(`JSON.stringify((()=>{const counts={},scorers=[0,0];for(const row of game.history){counts[row.mode]=(counts[row.mode]||0)+1;scorers[row.setterIndex]++;}const valid=team?QuipTeamsEngine.validateRecord({...record,game,taskMemory}):JSON.stringify(replayResultHistory(game).scores)===JSON.stringify(game.scores);return{format:team?'2x2':'1x1',turns:game.roundIndex,phase:game.phase,counts,scorers,scores:game.scores,risks:game.history.filter(r=>r.risk).length,valid};})())`));
 assert.deepEqual(Object.keys(r.counts).sort(),['talk','mime','draw','sing','yesno','secret','blitz','approx'].filter(id=>!team||id!=='approx').sort());assert.deepEqual(r.scorers,[50,50]);assert.equal(r.valid,true);summary.push(r);console.log(JSON.stringify(r));
}
