'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict'),test=require('node:test');
const {normalizeQuality,hunks}=require('./_contracts/quality01/source-contract.cjs');
const root=path.resolve(__dirname,'..'),repo=path.dirname(root),base='f1ae34d0a3bfe62cdb7cc24c6e88148db1d04557';
const old=p=>cp.execFileSync('git',['show',base+':party-game/'+p],{cwd:repo,maxBuffer:40e6});
test('CQ01 release shell and worker reverse only the exact reviewed edits',()=>{
 for(const n of ['index.html','sw.js']){
  const now=require('./_contracts/expansion02/shell.cjs').normalizeExpansion(fs.readFileSync(path.join(root,n),'utf8')),before=old(n).toString('utf8');
  assert.equal(normalizeQuality(now),before,n);
  assert.notEqual(normalizeQuality(now+'/* unreviewed */'),before,n);
  for(const h of hunks.filter(h=>h.file===n)){
   assert.equal(now.split(h.after).length,2,n);
   assert.notEqual(normalizeQuality(now.replace(h.after,()=>h.after+'/* unreviewed */')),before,n);
  }
 }
 for(const n of ['precache-v124.json','manifest.webmanifest','style.css','app.js','round-selection.js','team-engine.js','timer-controller.js','storage-controller.js'])assert.deepEqual(Buffer.from(require('./_contracts/gameplay01/source-contract.cjs').undo(fs.readFileSync(path.join(root,n),'utf8'))),old(n),n);
 cp.execFileSync(process.execPath,[path.join(root,'scripts/ge01-precache-integrity.cjs')],{cwd:repo});
});
test('CQ01 has a replacement for every previously reachable long ordinary card',()=>{
 const {source,ordinary}=require('../scripts/quality01-source.cjs'),{loadInputs}=require('../scripts/quality01-build.cjs'),words=require('../quality01-words.js');
 const rows=source().rows,inputs=loadInputs(),replacement=new Map(inputs.replacements.map(x=>[x.id,x]));
 for(const r of rows.filter(r=>ordinary.has(r.type)&&r.levels!=='0000000'&&words.count(r.text)>2)){
  const q=replacement.get(r.id);assert(q,'Missing replacement: '+r.id);assert.equal(q.before,r.text);assert(words.count(q.after)<=2,r.id);
 }
});
