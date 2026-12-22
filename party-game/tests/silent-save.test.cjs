'use strict';
// Pin exact historical bytes without publishing local-only commits.
const baselineHashes={
  "team-controller.js": "f51c6f05da06e41fad46427f7b650151811fab7e3827777794242afcc843e677",
  "team-game.css": "bad2d84bbca3198340499eaa4df7442442e5788d0ea0cc228967e221b7c2fe14",
  "index.html": "e7308e730980ea6eb7dbc426ec7ce175c787a78b6e62db415ab8c76f0a1b7fa3",
  "sw.js": "b1caf2bc585f7c7c14f2e3223dfc446c30034d9d344ec2e80e94a92d7852028a",
  "task042-round.css": "f0bb00d02094bbfa037ccff0ed703ca1675e5412e4671076281337751fed949d"
};
const checksum=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const {normalizeSilentSave,hunks}=require('./_contracts/silent-save/source-contract.cjs');
const read=f=>fs.readFileSync('party-game/'+f,'utf8').replaceAll('\r\n','\n');
test('Silent save release restores the exact reviewed v122 sources and rejects unrelated edits',()=>{
 for(const file of new Set(hunks.map(h=>h.file))){
  const src=require('./_contracts/ge01-infra/source-contract.cjs').normalizeInfra(read(file)),base=normalizeSilentSave(src);assert.equal(checksum(base),baselineHashes[file],file);
  assert.equal(normalizeSilentSave(src),base,file);
  assert.equal(normalizeSilentSave(base),base,file);
  for(const h of hunks.filter(h=>h.file===file)){
   assert.equal(src.split(h.after).length,2,file);
   assert.notEqual(normalizeSilentSave(src.replace(h.after,()=>h.after+'/* unexpected */')),base);
  }
 }
});
test('Silent saves retain the transaction guard and the visible failure path',()=>{
 const js=read('team-controller.js'),css=read('team-game.css');
 assert.doesNotMatch(js+css,/team-saving|СОХРАНЯЕМ 2 НА 2/);
 assert.match(js,/await s\.store\.commit\(/);assert.match(js,/restoreDurable\(before\);setBusy\(false\);fault\(e\)/);
 assert.match(js,/error\.setAttribute\('role','alert'\)/);assert.match(css,/#team-save-error\{position:fixed/);
 for(const f of ['sw.js','index.html']){
  for(const ref of ['team-controller.js?v=21','team-game.css?v=5','task042-round.css?v=9'])assert(read(f).includes(ref));
 }
});
