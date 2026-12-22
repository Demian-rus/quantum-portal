'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../task-history.js'),{createSimulation,seededRandom}=require('../scripts/game-simulation.cjs');

// The public uncached extractor independently exercises the exact pre-cache candidate path.
function trace(keysFor,seed){
 const random=seededRandom(seed),pool=Object.freeze([
  {id:'w1',text:'Ёж',type:'word'},{id:'w2',text:' ЕЖ! ',type:'word'},
  {id:'s',text:'ЛАМПА',type:'song',meta:{equivalenceKey:'Лампочка'}},
  {id:'w3',text:'Огонёк',type:'word',meta:{equivalenceKey:'ЛампоЧка'}},
  {id:'p',text:'еж',type:'person'},{id:'q',question:'ЕЖ?',text:'ignored',type:'number'}
 ].map(Object.freeze));
 let memory=H.freshTaskMemory(),rolls=0,out=[],skips=0,releases=0,exhausts=0;
 for(let p=0;p<14;p++){
  let {history,memory:active}=H.startTaskHistory(memory);
  for(let i=0;i<15;i++){
   const opts={random:()=>{rolls++;return random()},excludedKeys:i%4===0?['prompt:id:w3','question:text:еж']:[],onExhaustion:i%7===0?'skip':'oldest'};
   if(keysFor)opts.keysFor=keysFor;
   const result=H.selectHistoryRecord(pool,history,active,opts);history=result.history;releases+=result.releasedParties;exhausts+=Number(result.exhausted);skips+=Number(result.record===null);out.push([result.record?.id??null,history.seen.slice(),result.exhausted,result.releasedParties,rolls]);
  }
  memory=H.archiveTaskHistory(active,history);out.push(memory);
 }
 assert(skips>0&&releases>0&&exhausts>0);return JSON.stringify(out);
}
test('GE01 cache: seeded IDs, every history byte, skip/oldest exhaustion, ten-party releases and RNG counts match uncached reference',()=>{
 for(const seed of [0,1,77,4294967295])assert.equal(trace(undefined,seed),trace(H.taskRecordKeys,seed));
});
test('GE01 cache: no aliases escape; mutable rows, nested equivalences and custom key hooks are always respected',()=>{
 const choose=(row,options={})=>{const s=H.startTaskHistory(H.freshTaskMemory());return H.selectHistoryRecord([row],s.history,s.memory,{random:()=>0,...options}).history.seen;};
 const meta={equivalenceKey:'Ёлка'},stable=Object.freeze({id:'id',text:'Стол',type:'word',meta}),mutable={id:'a',text:'Первый',type:'word',meta:{}};
 const expected=r=>assert.deepEqual(choose(r),H.taskRecordKeys(r));
 expected(stable);const leaked=H.taskRecordKeys(stable);leaked[0]='poison';leaked.push('poison');expected(stable);
 meta.equivalenceKey='ель';expected(stable);delete meta.equivalenceKey;expected(stable);meta.equivalenceKey='Ночь';expected(stable);
 expected(mutable);Object.assign(mutable,{id:'b',text:'Второй',type:'person'});expected(mutable);mutable.question='Третий?';expected(mutable);mutable.meta.equivalenceKey='Ключ';expected(mutable);
 // Non-scalar inputs (not production data) can change their string representation in place.
 let label='до';const unusual=Object.freeze({id:'x',text:{toString:()=>label}});expected(unusual);label='после';expected(unusual);
 let calls=0;assert.deepEqual(choose(stable,{keysFor:r=>(calls++,['custom:'+r.id])}),['custom:id']);assert.equal(calls,1);
});
test('GE01 cache: production within-round exclusion crosses all domains, blocks aliases and never consumes RNG on an empty pool',()=>{
 const h=createSimulation(611);h.eval(`newGame(); var fixture=[
 {id:'a',text:'Ёж',type:'word',meta:{equivalenceKey:'alias'}},{id:'b',text:'Иголки',type:'word',meta:{equivalenceKey:'alias'}},
 {id:'p',type:'person',text:' Еж! '},{id:'q',type:'number',question:'ЕЖ??'},{id:'r',type:'word',text:'Окно'}].map(Object.freeze);
 var rolls611=0;Math.random=()=>{rolls611++;return 0};var keep=chooseRememberedTask(fixture,[' еж ']);`);
 assert.equal(h.eval('keep.id'),'r');assert.equal(h.eval('rolls611'),1);assert.throws(()=>h.eval("chooseRememberedTask(fixture,['еж','окно'])"),/distinct eligible/);assert.equal(h.eval('rolls611'),1);
});
test('GE01 cache: frozen accessors retain lazy fallback, evaluation count and value; do not pre-read unrelated alias getters',()=>{
 const s=H.startTaskHistory(H.freshTaskMemory()),choose=r=>H.selectHistoryRecord([r],s.history,s.memory,{random:()=>0});
 const forbidden=()=>{throw Error('unused fallback text was evaluated');};
 const q=Object.freeze({id:'number',question:'42?',get text(){return forbidden()},type:'number'});
 assert.deepEqual(choose(q).history.seen,['question:id:number','question:text:42']);
 let calls=0;const dynamic=Object.freeze({id:'label',type:'word',get text(){return String(++calls)}});
 assert.deepEqual(choose(dynamic).history.seen,['prompt:id:label','prompt:text:1']);
 assert.deepEqual(choose(dynamic).history.seen,['prompt:id:label','prompt:text:2']);assert.equal(calls,2);
 const h=createSimulation(617);h.eval(`newGame(); var moments617=[],nonmatch617=Object.freeze({id:'raw',type:'word',get text(){moments617.push('text');return 'Утро'},get meta(){moments617.push('meta');return null}});var out617=chooseRememberedTask([nonmatch617],['вечер']);`);
 assert.equal(h.eval('out617.id'),'raw');assert.equal(h.eval('JSON.stringify(moments617)'),JSON.stringify(['text','text','meta']));
 h.eval('moments617.length=0;chooseRememberedTask([nonmatch617])');assert.equal(h.eval('JSON.stringify(moments617)'),JSON.stringify(['text','text','meta']));
 // An accessor nested in an otherwise frozen meta object also stays on the original reader.
 let taps=0;const n=Object.freeze({id:'n',text:'ель',meta:Object.freeze({get equivalenceKey(){return ++taps%2?'до':'после'}})});
 assert.deepEqual(choose(n).history.seen,['prompt:id:n','prompt:text:ель','prompt:equiv:после']);assert.equal(taps,2);
});
