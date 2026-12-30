'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const engine=require('../achievement-engine.js'),{changed}=require('../achievement-celebration.js');
const id=n=>n.toString(16).padStart(32,'0'),a=id(1),b=id(2);
const blank=()=>({matches:0,wins:0,losses:0,draws:0,points:0,turns:0,tiebreaks:0,tiebreakWins:0,modes:{}});
const old={storeId:id(100),profiles:[{id:a,name:'А',color:'cyan'},{id:b,name:'Б',color:'coral'}],totals:{[a]:blank(),[b]:blank()},settledThrough:0,recent:[]};
test('only new achievements of the confirmed format are reported, identity and counts stay unchanged',()=>{
 const next=structuredClone(old);Object.assign(next.totals[a],{matches:1,wins:1,points:2,turns:2});Object.assign(next.totals[b],{matches:1,losses:1,points:0,turns:2});
 next.recent=[{sequence:1,completedAt:1,profileIds:[a,b],scores:[2,0],turns:4}];next.settledThrough=1;
 const snapshot=JSON.stringify([old,next]);
 assert.deepEqual(changed('duel',[a,a,b],{store:old},{store:next},engine),[{profileId:a,awards:['first-duel']}]);
 assert.deepEqual(changed('duel',[a,b],{store:next},{store:next},engine),[]);
 assert.deepEqual(changed('team',[a,b],{store:old},{store:next},engine),[]);
 assert.deepEqual(changed('tournament',[a,b],{store:old},{store:{...next,storeId:id(101)}},engine),[]);
 assert.equal(JSON.stringify([old,next]),snapshot);
});
