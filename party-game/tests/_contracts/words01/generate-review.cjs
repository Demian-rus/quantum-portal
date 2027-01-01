'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..'),base='1a40e86fd98aa11a76c8ffbbbff2dc74ca4ca545';
const allowed=new Set([
  ".github/workflows/quip-editorial.yml",
  ".github/workflows/quip-game.yml",
  ".github/workflows/quip-mobile034.yml",
  "diagnostics/tournament01/pwa.cjs",
  "party-game/collections-v8-ui.js",
  "party-game/editorial-release-v10.js",
  "party-game/docs/words01/IMPLEMENTATION.md",
  "party-game/index.html",
  "party-game/menu-navigation.js",
  "party-game/precache-v136.json",
  "party-game/scripts/words-catalog.cjs",
  "party-game/sw.js",
  "party-game/team-controller.js",
  "party-game/tests/_contracts/expansion04/source-contract.cjs",
  "party-game/tests/_contracts/words01/source-contract.cjs",
  "party-game/tests/expansion021-pwa-browser.cjs",
  "party-game/tests/expansion04-source.test.cjs",
  "party-game/tests/expansion04-tournament-pwa.cjs",
  "party-game/tests/gameplay01-browser.cjs",
  "party-game/tests/gameplay01-pwa-browser.cjs",
  "party-game/tests/ge01-infra.test.cjs",
  "party-game/tests/ge01-long-browser.cjs",
  "party-game/tests/ge01-pwa-browser.cjs",
  "party-game/tests/mobile-privacy-feedback-browser.cjs",
  "party-game/tests/neon-contract.test.cjs",
  "party-game/tests/profile-upgrade.cjs",
  "party-game/tests/task024.test.cjs",
  "party-game/tests/task027-upgrade-browser.cjs",
  "party-game/tests/task031-browser.cjs",
  "party-game/tests/task032-browser.cjs",
  "party-game/tests/task032.test.cjs",
  "party-game/tests/task038.test.cjs",
  "party-game/tests/team-game-browser.cjs",
  "party-game/tests/team-safety-browser.cjs",
  "party-game/tests/team-upgrade-browser.cjs",
  "party-game/tests/v78-upgrade-browser.cjs",
  "party-game/tests/v83-content-guard.test.cjs",
  "party-game/tests/v83-upgrade-browser.cjs",
  "party-game/tests/v84-upgrade-browser.cjs",
  "party-game/tests/v85-upgrade-browser.cjs",
  "party-game/tests/v86-upgrade-browser.cjs",
  "party-game/tests/v87-upgrade-browser.cjs",
  "party-game/tests/v88-upgrade-browser.cjs",
  "party-game/tests/words-resume.cjs",
  "party-game/tests/words01-browser.cjs",
  "party-game/tests/words01-source.test.cjs",
  "party-game/tests/words01.test.cjs",
  "party-game/tournament-setup.js",
  "party-game/words-catalog-v10.js",
  "party-game/words-model.js",
  "party-game/words-runtime.js",
  "party-game/words-view.css",
  "party-game/words-view.js"
]);
const ignored=new Set(['party-game/tests/_contracts/words01/reviewed.json','party-game/tests/_contracts/words01/generate-review.cjs']);
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,maxBuffer:80e6}),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const paths=[...new Set([...git('diff','--name-only',base).toString().trim().split('\n'),...git('ls-files','--others','--exclude-standard').toString().trim().split('\n')])].filter(p=>p&&!ignored.has(p)).sort();
assert.deepEqual(paths.filter(p=>!allowed.has(p)),[],'Review every new WORDS01 path explicitly');
const rows=paths.map(p=>{const before=git('ls-tree','-r','--name-only',base,'--',p).toString().trim()===p?sha(git('show',base+':'+p)):null;const after=sha(fs.readFileSync(path.join(root,p)));assert.notEqual(before,after,p);return{path:p,before,after}});
fs.writeFileSync(path.join(__dirname,'reviewed.json'),JSON.stringify(rows,null,2)+'\n');console.log('WORDS01 exact reviewed paths:',rows.length);
