'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test'),cp=require('node:child_process');
const {root,base,historicalReviewed:reviewed,sha,undo}=require('./_contracts/expansion04/source-contract.cjs');
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,maxBuffer:80e6});
const historicalHead='1a40e86fd98aa11a76c8ffbbbff2dc74ca4ca545';
const ignored=new Set(['party-game/tests/_contracts/expansion04/reviewed.json','party-game/tests/_contracts/expansion04/generate-review.cjs']);
test('CE04 exact approved diff over v134, old history and mutation rejection',()=>{
 const paths=[...new Set([...git('diff','--name-only',base,historicalHead).toString().trim().split('\n')])].filter(p=>p&&!ignored.has(p)).sort();
 assert.deepEqual(paths,reviewed.map(r=>r.path).sort(),'Unreviewed CE04 paths');
 for(const row of reviewed){const live=git('show',historicalHead+':'+row.path),mutated=Buffer.concat([live,Buffer.from('/* mutation */')]);assert.equal(sha(live),row.after,row.path);assert.notEqual(sha(mutated),row.after,row.path);if(row.before!==null){const old=git('show',base+':'+row.path);assert.equal(sha(old),row.before,row.path);assert.deepEqual(undo(live),old,row.path);assert.notEqual(sha(undo(mutated)),row.before,row.path);}else{assert.equal(git('ls-tree','-r','--name-only',base,'--',row.path).toString().trim(),'');assert.deepEqual(undo(live),live,row.path);}}
 for(const file of git('ls-tree','-r','--name-only',base,'party-game/content','party-game/assets/neon').toString().trim().split('\n'))assert.equal(sha(fs.readFileSync(path.join(root,file))),sha(git('show',base+':'+file)),file);
 for(const file of ['precache-v134.json','manifest.webmanifest','catalog-expansion-v9.js','editorial-release-v9.js','cards.js','achievement-engine.js','profile-achievements-view.js','player-profiles.js','team-engine.js','tournament-storage.js'])assert.equal(sha(fs.readFileSync(path.join(root,'party-game',file))),sha(git('show',base+':party-game/'+file)),file);
});
