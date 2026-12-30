'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict'),test=require('node:test');
const {root,base,reviewed,reviewedTests,sha,undo}=require('./_contracts/tournament01/source-contract.cjs');
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,maxBuffer:40e6});
const read=f=>fs.readFileSync(path.join(root,f)),ce04=require('./_contracts/expansion04/source-contract.cjs');
test('Tournament + profile v134 exact reviewed bytes, pinned v131 history and mutation rejection',()=>{
 const currentChanges=[...new Set([...git('diff','--name-only',base,'--','party-game').toString().trim().split('\n'),...git('ls-files','--others','--exclude-standard','party-game').toString().trim().split('\n')])].filter(Boolean).sort();
 const known=new Set([...reviewed,...reviewedTests].map(r=>r.path));
 const newPaths=new Set([...ce04.reviewed.map(r=>r.path),'party-game/tests/_contracts/expansion04/reviewed.json','party-game/tests/_contracts/expansion04/generate-review.cjs'].filter(p=>!known.has(p)));
 const changes=currentChanges.filter(p=>!newPaths.has(p));
 const tests=changes.filter(f=>f.startsWith('party-game/tests/')&&!['source-contract.cjs','generate-review.cjs','reviewed-sources.json','reviewed-tests.json'].some(n=>f==='party-game/tests/_contracts/tournament01/'+n));
 assert.deepEqual(changes.filter(f=>!/^party-game\/(?:tests|docs|scripts)\//.test(f)),reviewed.map(r=>r.path).sort());
 assert.deepEqual(tests,reviewedTests.map(r=>r.path).sort());
 for(const row of [...reviewed,...reviewedTests]){
  const live=ce04.undo(read(row.path)),mutated=Buffer.concat([live,Buffer.from('/* mutation */')]);assert.equal(sha(live),row.after,row.path);
  assert.notEqual(sha(mutated),row.after,row.path);
  if(row.before!==null){
   const old=git('show',base+':'+row.path);assert.equal(sha(old),row.before,row.path);
   assert.deepEqual(undo(live),old,row.path);assert.notEqual(sha(undo(mutated)),row.before,row.path);
  }else{
   assert.equal(git('ls-tree','-r','--name-only',base,'--',row.path).toString().trim(),'');
   assert.deepEqual(undo(live),live,row.path);
  }
 }
 for(const file of git('ls-tree','-r','--name-only',base,'party-game/content','party-game/assets/neon').toString().trim().split('\n')){
  assert.equal(sha(read(file)),sha(git('show',base+':'+file)),file);
 }
 assert.equal(sha(read('party-game/precache-v133.json')),sha(git('show','8f40cbecc8fef422d62279c1faf6659abc91deb4:party-game/precache-v133.json')));
 assert.equal(sha(read('party-game/precache-v132.json')),sha(git('show','3d6b69dea55dce7fcae65300ae6ed1f96fe666e3:party-game/precache-v132.json')));
 for(const f of ['precache-v131.json','manifest.webmanifest','content-packs.js','catalog-expansion-v9.js','editorial-release-v9.js','gameplay-modifiers.js','gameplay01-modes.js','gameplay01-words.js','modifier-cards-data.js','modifier-cards.js','modifier-cards.css']){
  const file='party-game/'+f;assert.equal(sha(read(file)),sha(git('show',base+':'+file)),f);
 }
});
