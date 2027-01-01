'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test'),cp=require('node:child_process');
const {root,base,reviewed,sha,undo,meta}=require('./_contracts/settings01/source-contract.cjs');
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,maxBuffer:80e6});
test('SETTINGS01 exact source contract: unchanged v136 gameplay dictionary and history, mutation rejected',()=>{
 const paths=[...new Set([...git('diff','--name-only',base).toString().trim().split('\n'),...git('ls-files','--others','--exclude-standard').toString().trim().split('\n')])].filter(p=>p&&!meta.includes(p)).sort();
 assert.deepEqual(paths,reviewed.map(r=>r.path).sort());
 for(const r of reviewed){const live=fs.readFileSync(path.join(root,r.path)),mutated=Buffer.concat([live,Buffer.from('/* mutation */')]);assert.equal(sha(live),r.after,r.path);assert.notEqual(sha(mutated),r.after,r.path);if(r.before!==null){const old=git('show',base+':'+r.path);assert.equal(sha(old),r.before);assert.deepEqual(undo(live),old);assert.notEqual(sha(undo(mutated)),r.before);}else assert.equal(git('ls-tree','-r','--name-only',base,'--',r.path).toString().trim(),'');}
 for(const f of git('ls-tree','-r','--name-only',base,'party-game/content','party-game/assets/neon').toString().trim().split('\n'))assert.equal(sha(fs.readFileSync(path.join(root,f))),sha(git('show',base+':'+f)),f);
 for(const f of ['precache-v136.json','words-model.js','words-runtime.js','words-view.js','words-view.css','profile-backup.js','card-feedback-view.js','card-reports-view.js','catalog-expansion-v10.js','manifest.webmanifest','cards.js','content-packs.js','team-engine.js','tournament-storage.js','achievement-engine.js','player-profiles.js'])assert.equal(sha(fs.readFileSync(path.join(root,'party-game',f))),sha(git('show',base+':party-game/'+f)),f);
});
