'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const {base,reviewed,reviewedTests,undo,sha,root}=require('./_contracts/gameplay01/source-contract.cjs');
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:30e6});
const mc=require('./_contracts/modifier-cards/source-contract.cjs'),ce03=require('./_contracts/expansion03/source-contract.cjs');
const read=f=>fs.readFileSync(path.join(root,f));
test('GAMEPLAY01 exact reviewed runtime delta preserves historical data and rejects unreviewed changes',()=>{
 const runtime=f=>f.startsWith('party-game/')&&!/^party-game\/(?:tests|docs|scripts)\//.test(f)&&/\.(?:js|css|html|json|webmanifest|svg|woff2?|png|webp)$/.test(f);
 const current=[...new Set([...git('diff','--name-only',base,'--','party-game').trim().split('\n'),...git('ls-files','--others','--exclude-standard','party-game').trim().split('\n')])].filter(runtime).sort();
 assert.deepEqual(current,[...new Set([...reviewed.map(x=>x.path),...mc.reviewed.map(x=>x.path),...ce03.reviewed.map(x=>x.path),...require('./_contracts/card-difficulty/source-contract.cjs').reviewed.map(x=>x.path),...require('./_contracts/tournament01/source-contract.cjs').reviewed.map(x=>x.path),...require('./_contracts/expansion04/source-contract.cjs').runtime.filter(x=>runtime(x.path)).map(x=>x.path)])].sort(),'Unreviewed runtime changes');
 for(const row of [...reviewed,...reviewedTests]){const original=read(row.path),norm=mc.undo(original.toString('utf8')),bytes=norm===original.toString('utf8')?original:Buffer.from(norm);assert.equal(sha(bytes),row.after,row.path);if(row.before){const s=bytes.toString('utf8');assert.equal(sha(undo(s)),row.before,row.path);assert.notEqual(sha(undo(s+'/* mutation */')),row.before,row.path);}}
 for(const f of git('ls-tree','-r','--name-only',base,'party-game/content','party-game/assets/neon').trim().split('\n'))assert.equal(sha(read(f)),sha(cp.execFileSync('git',['show',base+':'+f],{cwd:root,maxBuffer:40e6})),f);
 for(const f of ['precache-v128.json','manifest.webmanifest','catalog-expansion-v8.js','editorial-release-v8.js','legacy-word-members-v8.js'])assert.equal(sha(read('party-game/'+f)),sha(cp.execFileSync('git',['show',base+':party-game/'+f],{cwd:root,maxBuffer:40e6})),f);
});
