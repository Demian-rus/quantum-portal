'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test'),cp=require('node:child_process');
const {root,base,reviewed,sha,undo,meta}=require('./_contracts/dks138/source-contract.cjs');
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,maxBuffer:80e6});
test('DKS138 exact v137 delta and independently approved seven companion binaries; no gameplay, save, dictionary or launcher mutation',()=>{
 const paths=[...new Set([...git('diff','--name-only',base).toString().trim().split('\n'),...git('ls-files','--others','--exclude-standard').toString().trim().split('\n')])].filter(p=>p&&!meta.includes(p)).sort();
 assert.deepEqual(paths,reviewed.map(r=>r.path).sort());
 for(const row of reviewed){const live=fs.readFileSync(path.join(root,row.path)),mutated=Buffer.concat([live,Buffer.from('/* mutation */')]);assert.equal(sha(live),row.after,row.path);assert.notEqual(sha(mutated),row.after,row.path);if(row.before!==null){const old=git('show',base+':'+row.path);assert.equal(sha(old),row.before,row.path);assert.deepEqual(undo(live),old);assert.notEqual(sha(undo(mutated)),row.before);}else assert.equal(git('ls-tree','-r','--name-only',base,'--',row.path).toString().trim(),'');}
 const companion=reviewed.filter(r=>r.path.startsWith('do-kontsa-sveta/'));assert.equal(companion.length,7);assert.equal(sha(fs.readFileSync(path.join(root,'party-game/precache-v137.json'))),sha(git('show',base+':party-game/precache-v137.json')));
});
