'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../team-format.js'),S=require('../team-statistics.js');
const binding={version:1,storeId:'a'.repeat(32),participants:[['Аня','Максим'],['Женя','Лиза']].map((pair,t)=>pair.map((name,i)=>({name,id:String(t*2+i+1).repeat(32),color:'cyan'})))};
test('Custom team names are canonical before the three draws and survive JSON, ledger and imports',()=>{
 let draws=0;
 const options={id:'new-year-test-00001',random:()=>{draws++;return 0},teamNames:['  Север  ','Искра']};
 const h=F.createBound(binding,options);
 assert.equal(draws,3);
 assert.deepEqual(F.validate(JSON.parse(JSON.stringify(h))),h);
 assert.equal(F.roles(h,0).teamName,'Север');
 assert.equal(F.roles(h,1).teamName,'Искра');
 const match={matchId:h.id,teamFormat:h,history:[],scores:[0,0],phase:'results',roundIndex:0,reviewConfirmed:true};
 const row=S.result(match),ledger=S.merge([row],[JSON.parse(JSON.stringify(row))]);
 assert.equal(ledger.length,1);
 assert.equal(S.forProfile(ledger,binding.storeId,binding.participants[1][0].id).recent[0].teamName,'Искра');
 assert.throws(()=>S.validateResult({...row,teamNames:['a','a']}));
 for(const teamNames of [['A','а'],['x'.repeat(25),'y'],['a\u200b','b']])assert.throws(()=>F.createBound(binding,{...options,teamNames}));
 assert.equal(draws,3);
 const old=F.createBound(binding,{...options,teamNames:['','']});
 assert.deepEqual(old.teams.map(t=>t.name),['Команда 1','Команда 2']);
 assert.equal(S.result({...match,teamFormat:old}).version,1);
});
test('new year deltas reverse exactly and preserve unrelated edits',()=>{
 const {normalizeNewYear,hunks}=require('./_contracts/new-year/source-contract.cjs');
 const fs=require('node:fs'),cp=require('node:child_process');
 for(const file of new Set(hunks.map(h=>h.file))){
  const src=fs.readFileSync('party-game/'+file,'utf8').replaceAll('\r\n','\n');
  const before=cp.execFileSync('git',['show','bc31a3994dc21bd9feaa50da6d3cc3697275a518:party-game/'+file],{encoding:'utf8'});
  assert.equal(normalizeNewYear(src),before,file);
  assert.notEqual(normalizeNewYear(src+'/* unrelated */'),before);
  for(const h of hunks.filter(h=>h.file===file))assert.equal(require('./_contracts/catalog/source-contract.cjs').normalizeCatalog(src).split(h.after).length,2);
 }
});
