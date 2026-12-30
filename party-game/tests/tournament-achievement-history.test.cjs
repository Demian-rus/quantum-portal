'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../tournament-storage.js'),M=require('../tournament-math.js');
const players=['Саша','Ирина','Вера','Лев'].map((name,i)=>({name,id:(i+1).toString().repeat(32),color:['blue','pink','green','coral'][i]}));
function compact(suffix,ordinal=1,completedAt=100,storeId='a'.repeat(32)){
 const plan=M.createPlan(players,{random:()=>0.5,idFactory:i=>`${suffix}-match-id-00000000-${i}`});
 return {id:`tournament-id-00000000-${suffix}`,storeId,players:structuredClone(players),plan:structuredClone(plan),results:[[8,5],[7,6],[4,9]].map((scores,i)=>({matchIndex:i,scores,winnerSide:scores[0]>scores[1]?0:1})),completedAt,ordinal};
}
test('database version is independent from v1 native tournament schema',()=>{
 assert.equal(T.DB,'kvip-tournaments-v1');assert.equal(T.VERSION,1);assert.equal(T.DB_VERSION,2);
});
test('compact journal validates actual 3-leg standings and sorts by durable ordinal, not clock order',()=>{
 const a=compact('a',1,500),b=compact('b',2,100),c=compact('c',3,300);
 const input=[c,a,b],before=structuredClone(input),rows=T.validateCompletedHistory(input);
 assert.deepEqual(rows,[a,b,c]);assert.deepEqual(input,before);rows[0].players[0].name='Другой';assert.equal(a.players[0].name,'Саша');
 assert.deepEqual(M.standings(a.players,a.plan,a.results).map(r=>r.rank).sort(),[1,2,3,4]);
 const d=compact('d',2,100);assert.deepEqual(T.validateCompletedHistory([d,b]).map(r=>r.id),[b.id,d.id]);
});
test('immutable result identity merges identical imports once and rejects payload conflicts',()=>{
 const a=compact('a'),b=compact('b',2),foreign=compact('a',1,100,'b'.repeat(32));
 assert.deepEqual(T.mergeCompletedHistory([a],[a,b],[foreign]),T.validateCompletedHistory([a,b,foreign]));
 assert.throws(()=>T.validateCompletedHistory([a,structuredClone(a)]),/повторный ID/);
 const changed=structuredClone(a);changed.results[0].scores[0]++;
 assert.throws(()=>T.mergeCompletedHistory([a],[changed]),/одинаковый ID турнира/);
 const moved=structuredClone(a);moved.ordinal=3;
 assert.throws(()=>T.mergeCompletedHistory([a],[moved]),/одинаковый ID турнира/);
 const repeated=structuredClone(a);repeated.id=b.id;
 assert.throws(()=>T.mergeCompletedHistory([a],[repeated]),/повторный ID встречи/);
});
test('invalid compact history never passes strict validation: no provisional results, raw games, undefined IDs or forged winner',()=>{
 const a=compact('a');
 for(const mutate of [r=>r.results.pop(),r=>r.results.reverse(),r=>r.results[0].winnerSide=1,r=>r.results[0].scores[0]=-1,r=>r.results[0].scores[0]=NaN,r=>r.results[0].scores[0]=Number.MAX_SAFE_INTEGER,r=>r.players[1].id=r.players[0].id,r=>r.plan[1].teams=r.plan[0].teams,r=>delete r.id,r=>r.ordinal=0,r=>r.completedAt=-1,r=>r.record={history:['secret']},r=>r.players[0].note='secret',r=>r.plan[0].options={x:1}]){
  const row=structuredClone(a);mutate(row);assert.throws(()=>T.validateCompletedHistory([row]));
 }
 assert.throws(()=>T.validateCompletedHistory(new Array(1)));
 // Historical numeric tie-breaks are verifiable via declared winner even with
 // equal published scores. A legacy final is not reinterpreted as a new tie.
 const legacy=structuredClone(a);legacy.results[0]={matchIndex:0,scores:[7,7],winnerSide:1};
 assert.deepEqual(T.validateCompletedHistory([legacy]),[legacy]);
});
