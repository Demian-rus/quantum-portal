'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../gameplay01-modes.js');
const W=require('../gameplay01-words.js');
const {createSimulation}=require('../scripts/game-simulation.cjs');
const all=['talk','mime','draw','blitz','sing','yesno','secret','approx'];
const fake=(text,type='word',meta={})=>({id:text,text,type,meta});
const multi=['Дом','Лодка','Стул'].map(t=>fake(t,'word',{compatibleMethods:['talk','draw','mime']}));
const context=(methodId,card,extra={})=>({modeId:methodId,methodId,card,blitzCards:multi,difficulty:'medium',match:{duration:45,modes:all},...extra});
const by=id=>M.rows.find(r=>r.id===id);
test('GAMEPLAY01 65 requested mode entries map to 64 selectable rules; exact duplicate has no second ticket',()=>{
 for(const [k,count] of [['mime',15],['draw',16],['blitz',13],['sing',10],['guesser',10]]){
   const rows=M.rows.filter(x=>x.actor==='guesser'?k==='guesser':x.modes[0]===k);
   assert.equal(rows.length,count);assert.equal(new Set(rows.map(r=>r.number)).size,count);
 }
 assert.equal(new Set(M.rows.map(r=>r.id)).size,64);
 assert.equal(M.rows.filter(r=>r.modes[0]==='blitz'&&r.number===10).length,0);
 assert.ok(M.rows.every(r=>!r.modes.includes('approx')&&!r.modes.includes('yesno')&&r.groups.length&&r.criterion&&r.family));
 assert.equal(by('gp-sing-meow').family,'vocal-syllable');
});
test('GAMEPLAY01 samples and restores each mode rule without randomness and rejects corrupt snapshots',()=>{
 for(const row of M.rows){
  const card=row.requires.event||row.id==='gp-mime-aftermath'?fake('ПРЫЖОК'):
    row.requires.symmetric?fake('БАБОЧКА'):row.modes.includes('sing')&&row.actor==='performer'?
      fake('ROCK','song',{examples:[{title:'We Will Rock You'}]}):fake('ДОМ');
  const ctx=context(row.modes[0],card);
  const c=M.materialize(row,ctx,()=>.32);assert.ok(c,row.id);assert.ok(M.validateSnapshot(row,ctx,JSON.parse(JSON.stringify(c))),row.id);
  for(const key of ['text','criterion'])assert.equal(M.validateSnapshot(row,ctx,{...c,[key]:c[key]+'*'}),false,row.id+key);
  assert.equal(M.validateSnapshot(row,ctx,{...c,params:{...c.params,no:1}}),false,row.id);
  if(c.alternative)assert.equal(M.validateSnapshot(row,ctx,{...c,alternative:{...c.alternative,text:'Пропустить условие'}}),false,row.id);
 }
});
test('GAMEPLAY01 time, structured song, word and public role gates fail closed',()=>{
 const unsafe=context('guess',fake('Приветствие'));assert.ok(!M.eligible(by('gp-mime-rewind'),unsafe));
 const notSong=context('sing',fake('ROCK'));assert.ok(!M.eligible(by('gp-sing-rhythm'),notSong));
 for(const slug of ['verse','rhythm'])assert.ok(!M.eligible(by('gp-sing-'+slug),context('sing',fake('Произвольная тема','song'))));
 assert.ok(!M.eligible(by('gp-guess-patience'),context('talk',fake('Стул'),{match:{duration:10,modes:all}})));
 assert.ok(!M.eligible(by('gp-guess-two-questions'),context('mime',fake('Стул'))));
 assert.ok(!M.eligible(by('gp-guess-three'),context('talk',fake('Стул'),{modeId:'secret'})));
 assert.ok(!M.eligible(by('gp-blitz-mime-middle'),context('blitz',multi[0],{match:{duration:45,modes:['blitz','talk']}})));
 assert.ok(!M.eligible(by('gp-blitz-switch-method'),context('blitz',multi[0],{blitzCards:[multi[0],multi[1],fake('Непроверенный')]})));
});
test('GAMEPLAY01 exact letter domain; no substitutions or RNG on restore',()=>{
 const row=by('gp-blitz-initial-pair'),cx=context('blitz',multi[0]);
 for(let i=0;i<W.parameterSets.two.length;i++){
  const c=M.materialize(row,cx,()=>(i+.1)/W.parameterSets.two.length);
  assert.deepEqual(c.params.letters,W.parameterSets.two[i]);assert.ok(M.validateSnapshot(row,cx,c));
 }
 const c=M.materialize(row,cx,()=>0);assert.ok(!M.validateSnapshot(row,cx,{...c,params:{letters:['Ъ','Ь']}}));
});
test('GAMEPLAY01 real queue indices vs successes; timer phase uses elapsed active play not wall time',()=>{
 const cx=context('blitz',multi[0]),make=(id)=>{const r=by('gp-blitz-'+id);return {modeId:'blitz',seconds:60,conditions:[{id:r.id,mechanic:r.mechanic,...M.materialize(r,cx,()=>0)}],blitzIndex:0,blitzCorrect:0,blitzQueue:[0,1,2]};};
 const one=make('one-transfer');assert.ok(M.blitzSkip(one).allowed);
 one.blitzQueue=[1,2,0];one.blitzIndex=1;assert.ok(!M.blitzSkip(JSON.parse(JSON.stringify(one))).allowed);
 one.blitzCorrect=2;one.blitzIndex=2;one.blitzQueue=[2];assert.ok(!M.blitzSkip(one).allowed);
 assert.ok(!M.blitzSkip(make('no-transfer')).allowed);assert.ok(M.blitzSkip({modeId:'blitz',blitzQueue:[2]}).allowed,'legacy unchanged');
 const fixed=make('mime-middle');fixed.blitzQueue=[1,2,0];assert.match(M.blitzHint(fixed,41000,'play'),/жесты/);
 fixed.blitzQueue=[0];assert.match(M.blitzHint(fixed,1000,'play'),/слова/);
 const counter=make('switch-method');counter.blitzQueue=[1,2,0];assert.match(M.blitzHint(counter,41000,'play'),/слова/);
 counter.blitzCorrect=1;assert.match(M.blitzHint(counter,40000,'play'),/рисунок/);
 const start=make('silent-start');assert.match(M.blitzHint(start,60000,'task'),/10 с/);
 assert.match(M.blitzHint(start,50001,'play'),/жесты/);assert.match(M.blitzHint(start,50000,'play'),/слова/);
 assert.equal(M.blitzHint(start,51000,'play'),M.blitzHint(JSON.parse(JSON.stringify(start)),51000,'play'));
});
test('GAMEPLAY01 all new mode variants have a reachable real @8 card/queue with pinned modes; restore preserves same choice',()=>{
 const h=createSimulation(37);
 const result=h.eval(`newGame();(()=>{const o={...game,modes:['talk','mime','draw','blitz','sing','yesno','secret','approx'],duration:60,songLanguagePolicyVersion:2,songLanguages:['ru','en']};
 const out={};for(const r of QuipGameplayModes.rows){
   const method=r.modes[0],context=(level,card,blitzCards=[])=>({modeId:method,methodId:method,match:o,settings:o.modifierSettings,difficulty:level,card,blitzCards});
   for(const level of ['easy','medium','hard']){
    const active=editorialPool(o,method,level);
    let common=active.slice(0,3);
    if(method==='blitz'&&['blitz-card-methods','blitz-success-methods','blitz-timed-method'].includes(r.mechanic)){
      const mode=r.mechanic==='blitz-success-methods'?'draw':'mime';
      const allowed=new Set(editorialPool(o,mode,level).map(c=>c.id)),talk=new Set(editorialPool(o,'talk',level).map(c=>c.id));
      common=active.filter(c=>allowed.has(c.id)&&talk.has(c.id)).slice(0,3);if(common.length!==3)continue;
    }
    const card=active.find(c=>QuipGameplayModes.eligible(r,context(level,c,common)));if(!card)continue;
    const c=context(level,card,common),s=QuipGameplayModes.materialize(r,c,()=>.25);
    if(!s||!QuipGameplayModes.validateSnapshot(r,c,JSON.parse(JSON.stringify(s))))throw Error('round trip '+r.id);
    out[r.id]=[level,card.id];break;
   }
 }return out})()`);
 assert.deepEqual(Object.keys(result).sort(),M.rows.map(r=>r.id).sort());
});
test('GAMEPLAY01 production Blitz controller: real transfer, no second chance, persisted queue, 2/3 zero vs 3/3 two base',()=>{
 const h=createSimulation(37);
 // Consume the production selector, including family memory, until the named
 // approved rule appears. No fake condition injection, new words or clock reset.
 h.eval(`Object.assign(options,{modes:['blitz'],awardTo:'setter',complications:true,modifierChance:100,difficulty:'easy',riskRounds:false,modifierSettings:sanitizeModifierSettings({difficulty:'easy',groups:['blitz']})});newGame();
 for(let i=0;i<10;i++){let c=rollOutcome();if(c.complicationId==='gp-blitz-one-transfer'){game.current=c;game.phase='task';break}};if(!game.current)throw Error('missing real fixture');toggleWord();startTimer();persist();`);
 const deadline=h.eval('game.current.deadline'),ids=h.eval('JSON.stringify(game.current.blitzCardIds)');
 h.eval('advanceBlitz(false);advanceBlitz(false)');
 assert.equal(h.eval('JSON.stringify(game.current.blitzQueue)'),'[1,2,0]');assert.equal(h.eval('game.current.deadline'),deadline);
 assert.equal(h.eval('game.current.blitzIndex'),1);assert.equal(h.eval('game.current.blitzCorrect'),0);
 h.eval('pauseTimer();persist()');
 const altered=new Map(h.storage),bad=JSON.parse(altered.get('iskra-party:v1'));
 // Same length, ids, active word and transfer count; that permutation cannot
 // follow any single defer. Never repair it into an extra skip opportunity.
 bad.game.current.blitzQueue=[1,0,2];altered.set('iskra-party:v1',JSON.stringify(bad));
 assert.equal(M.validBlitzProgress(bad.game.current),false);
 const corrupt=createSimulation(10,altered);assert.equal(corrupt.eval('storageBlocked'),true);
 assert.equal(altered.get('iskra-party:v1'),JSON.stringify(bad),'preserve unreadable original');
 const one=createSimulation(0,new Map(h.storage));assert.equal(one.eval('storageBlocked'),false);
 assert.equal(one.eval('JSON.stringify(game.current.blitzCardIds)'),ids);assert.equal(one.eval('JSON.stringify(game.current.blitzQueue)'),'[1,2,0]');
 assert.equal(one.eval('game.current.complicationId'),'gp-blitz-one-transfer');
 one.eval('resumeTimer();advanceBlitz(true);advanceBlitz(true);advanceBlitz(false)');
 assert.equal(one.eval('JSON.stringify(game.current.blitzQueue)'),'[0]');assert.equal(one.eval('game.current.blitzIndex'),3);
 const partial=createSimulation(2,new Map(one.storage));assert.equal(partial.eval('storageBlocked'),false);
 partial.eval("finishTimer('timeout');judge(true);judge(true)");
 assert.equal(partial.eval('game.history.length'),1);assert.equal(partial.eval('game.history[0].baseAwarded'),0);assert.equal(partial.eval('game.history[0].awarded'),0);
 one.eval('advanceBlitz(true);judge(true);judge(true)');
 assert.equal(one.eval('game.history.length'),1);assert.equal(one.eval('game.history[0].baseAwarded'),2);assert.equal(one.eval('game.history[0].awarded'),3);
});

test('GAMEPLAY01 no-transfer restores only the uninterrupted suffix and one-transfer only a legal tail rotation',()=>{
 const state=(mechanic,ok,i,queue)=>({modeId:'blitz',conditions:[{mechanic}],blitzIndex:i,blitzCorrect:ok,blitzQueue:queue});
 const good=(...args)=>M.validBlitzProgress(state(...args)),none='blitz-transfer-zero',one='blitz-transfer-one';
 for(let n=0;n<=3;n++)assert.equal(good(none,n,n,[0,1,2].slice(n)),true);
 assert.equal(good(none,0,1,[1,2,0]),false);assert.equal(good(none,1,1,[2,1]),false);
 assert.equal(good(one,1,2,[2,0]),true);assert.equal(good(one,1,2,[2,1]),true);assert.equal(good(one,1,2,[1,0]),false);
 assert.equal(good(one,2,3,[1]),true);assert.equal(good(one,2,3,[0]),true);assert.equal(good(one,2,3,[2]),false);
 assert.equal(good(one,3,4,[]),true);assert.equal(good(one,3,5,[]),false);assert.equal(good(one,-1,-1,[]),false);
 assert.equal(M.validBlitzProgress({modeId:'blitz',conditions:[]}),true);
});
