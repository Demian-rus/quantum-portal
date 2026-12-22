'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSimulation}=require('../scripts/game-simulation.cjs');
function start(mode='talk'){
 const h=createSimulation(143);h.context.mode=mode;h.context.nowMs=Date.now();
 h.eval("Date=class extends Date{static now(){return nowMs}};Object.assign(options,{modes:[mode],difficulty:'easy',dice:false,complications:false,riskRounds:false});newGame();game.dice=false;roll();toggleWord();startTimer()");
 assert.equal(h.eval('game.phase'),'play');return h;
}
test('GE01: last-millisecond pause is legitimate; at or after deadline pause goes to judge without a zero-time hold',()=>{
 for(const delta of [-1,0,45]){
  const h=start(),prev=h.eval('game.current.deadline');h.context.nowMs=prev+delta;
  h.eval("handleAction('pause')");
  const saved=JSON.parse(h.storage.get('iskra-party:v1')).game;
  if(delta<0){assert.equal(saved.phase,'play');assert.equal(saved.current.paused,true);assert.equal(saved.current.remainingMs,1);}
  else{assert.equal(saved.phase,'judge');assert.equal(saved.current.finishedReason,'timeout');assert.equal(saved.current.paused,false);assert.equal(saved.current.deadline,null);}
  assert.deepEqual(saved.scores,[0,0]);assert.equal(saved.history.length,0);
 }
});
test('GE01: finishing Blitz cannot replace a timeout that has already happened, or mark an on-time finish as timeout',()=>{
 for(const delta of [-1,0,43]){
  const h=start('blitz');h.context.nowMs=h.eval('game.current.deadline')+delta;h.eval("handleAction('finish-early')");
  const saved=JSON.parse(h.storage.get('iskra-party:v1')).game;
  assert.equal(saved.phase,'judge');assert.equal(saved.current.finishedReason,delta<0?'early':'timeout');assert.equal(saved.current.blitzCorrect,0);assert.equal(saved.history.length,0);
 }
});
test('GE01: missing active duel snapshot or invalid saved clock protects exact RAW; legitimate paused and rolling snapshots remain readable',()=>{
 const h=start(),original=JSON.parse(h.storage.get('iskra-party:v1'));
 for(const mutation of [
  g=>{g.phase='countdown';g.current=null;},g=>{g.phase='task';g.current=null;},
  g=>{g.phase='play';g.current.deadline=null;},g=>{g.phase='play';g.current.paused=true;g.current.deadline=null;g.current.remainingMs=-1;},
  g=>{g.phase='countdown';g.current.autoStartAt=null;},g=>{g.scores=['0',0];},
  g=>{g.scores=[];},
 ]){
  const copy=structuredClone(original);mutation(copy.game);const raw=' '+JSON.stringify(copy)+'\n',store=new Map(h.storage);store.set('iskra-party:v1',raw);
  const reopened=createSimulation(144,store);
  assert.equal(reopened.eval('storageBlocked'),true);assert.equal(reopened.eval('game'),null);assert.equal(reopened.eval('persist()'),false);
  assert.equal(store.get('iskra-party:v1'),raw);
 }
 for(const mutation of [g=>{g.phase='rolling';g.current=null;},g=>{g.phase='play';Object.assign(g.current,{deadline:null,paused:true,remainingMs:1000});}]){
  const copy=structuredClone(original);mutation(copy.game);const raw=JSON.stringify(copy),store=new Map(h.storage);store.set('iskra-party:v1',raw);
  if(copy.game.phase==='rolling'){delete copy.game.plannerVersion;delete copy.game.plannerState;delete copy.game.riskPolicyVersion;delete copy.game.riskPlannerState;delete copy.game.modePlannerVersion;delete copy.game.modePlannerState;store.set('iskra-party:v1',JSON.stringify(copy));}
  const before=store.get('iskra-party:v1'),reopened=createSimulation(145,store);
  assert.equal(reopened.eval('storageBlocked'),false);assert.equal(reopened.eval('game.phase'),copy.game.phase==='rolling'?'ready':'play');assert.equal(store.get('iskra-party:v1'),before);
 }
});
test('GE01: rejected optional haptics cannot strand a game on a stale play screen',()=>{
 const h=start();h.eval("navigator.vibrate=()=>{throw Error('haptics unavailable')};nowMs=game.current.deadline");
 assert.doesNotThrow(()=>h.eval('tick()'));assert.equal(h.eval('game.phase'),'judge');
 assert.match(h.elements.get('play-content').innerHTML,/ИТОГ|УГАДАЛИ|ВРЕМЯ ВЫШЛО/);assert.equal(JSON.parse(h.storage.get('iskra-party:v1')).game.current.finishedReason,'timeout');
});
test('GE01: historical byte projections authorize only the exact engine corrections',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const {hunks,normalizeEngine}=require('./_contracts/ge01-engine/source-contract.cjs');
 for(const h of hunks){
  const source=fs.readFileSync(path.join(__dirname,'..',h.file),'utf8');assert.equal(source.split(h.after).length,2,h.file);
  const old=normalizeEngine(source);
  assert.notEqual(normalizeEngine(source.replace(h.after,()=>h.after.slice(0,Math.floor(h.after.length/2))+'/* unrelated edit */'+h.after.slice(Math.floor(h.after.length/2)))),old);
  assert.notEqual(normalizeEngine(source+'\n/* unrelated edit */'),old);
 }
});
