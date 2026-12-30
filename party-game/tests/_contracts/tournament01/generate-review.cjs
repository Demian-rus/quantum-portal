'use strict';
// Maintainer-only explicit allowlist. Run after reviewing final tournament changes;
// neither CI nor any runtime process regenerates approved byte hashes.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../../..'),base='d225b82a219a13f985168b4b000c111baa27ad0c';
const allowedSource=[
 'index.html','menu-navigation.js','neon-wizard.css','neon-wizard.js',
 'collections-v8-ui.js','presets.js','result-review.js','setup-view.js','tiebreak.js',
 'player-profiles.js','profile-backup-view.js','profile-backup.js','profile-views.js',
 'setup-controls.js','setup-wizard.js','storage-controller.js','sw.js','team-controller.js','team-engine.js',
 'precache-v132.json','precache-v133.json','result-review-view.js','tournament-review.css','tournament-controller.js','tournament-engine.js','tournament-math.js',
 'tournament-setup.js','tournament-storage.js','tournament-view.js','tournament.css',
 'team-statistics.js','achievement-engine.js','profile-achievements-icons.js','profile-achievements-view.js','profile-achievements.css','achievement-celebration.js','achievement-celebration.css','precache-v134.json'
].map(n=>'party-game/'+n);
const allowedTests=[
 '_contracts/card-difficulty/source-contract.cjs','card-difficulty.test.cjs','expansion021-pwa-browser.cjs',
 'expansion03.test.cjs','gameplay01-pwa-browser.cjs','gameplay01-source.test.cjs','ge01-infra.test.cjs',
 'ge01-pwa-browser.cjs','modifier-cards.test.cjs','neon-contract.test.cjs','profile-backup-browser.cjs',
 'profile-upgrade.cjs','task024.test.cjs','task027-upgrade-browser.cjs','task032.test.cjs',
 'task038.test.cjs','task032-browser.cjs','team-upgrade-browser.cjs','v78-upgrade-browser.cjs','v83-content-guard.test.cjs',
 'v83-upgrade-browser.cjs','v84-upgrade-browser.cjs','v85-upgrade-browser.cjs','v86-upgrade-browser.cjs',
 'v87-upgrade-browser.cjs','v88-upgrade-browser.cjs','tournament-engine.test.cjs','tournament-math.test.cjs',
 'tournament-storage.test.cjs','tournament-source.test.cjs','silent-save.test.cjs','backup-reports-integration.test.cjs',
 'gameplay01-browser.cjs','ge01-long-browser.cjs','task041-runtime.test.cjs','team-engine.test.cjs','team-game-browser.cjs',
 'team-safety-browser.cjs','team-historical-browser.cjs','team-modes-legacy.json','team-modes-setup-browser.cjs',
 'team-modes-setup.test.cjs','team-modes.test.cjs','logic.test.cjs','expansion021.test.cjs','ge01-engine-soak.cjs','task031-browser.cjs','compact-history-browser.cjs',
 'achievement-engine.test.cjs','profile-achievements-store.test.cjs','team-achievement-facts.test.cjs','tournament-achievement-history.test.cjs','achievement-acceptance-browser.cjs','achievement-celebration.test.cjs'
].map(n=>'party-game/tests/'+n);
const contractFiles=['source-contract.cjs','generate-review.cjs','reviewed-sources.json','reviewed-tests.json'].map(n=>'party-game/tests/_contracts/tournament01/'+n);
const git=args=>cp.execFileSync('git',args,{cwd:root,maxBuffer:40e6});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const changes=[...new Set([...git(['diff','--name-only',base,'--','party-game']).toString().split('\n'),...git(['ls-files','--others','--exclude-standard','party-game']).toString().split('\n')])].filter(Boolean).sort();
const source=changes.filter(s=>!/^party-game\/(?:tests|docs|scripts)\//.test(s));
const tests=changes.filter(s=>s.startsWith('party-game/tests/')&&!contractFiles.includes(s));
function prepare(paths,allowed,filename){
 const unknown=paths.filter(p=>!allowed.includes(p));assert.deepEqual(unknown,[],'Review and explicitly approve each newly changed path');
 const rows=paths.map(p=>{
  const tracked=git(['ls-tree','-r','--name-only',base,'--',p]).toString().trim()===p;
  const before=tracked?sha(git(['show',base+':'+p])):null;
  const after=sha(fs.readFileSync(path.join(root,p)));assert.notEqual(before,after,p);
  return {path:p,before,after};
 });
 fs.writeFileSync(path.join(__dirname,filename),JSON.stringify(rows,null,2)+'\n');
 console.log(filename+': '+rows.length+' exact approved paths');
}
prepare(source,allowedSource,'reviewed-sources.json');prepare(tests,allowedTests,'reviewed-tests.json');
