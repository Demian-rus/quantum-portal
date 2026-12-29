'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict'),test=require('node:test');
const root=path.resolve(__dirname,'..'),repo=path.dirname(root),base='77b7157484a5bc156f6c75e4d095037d1defd297',git=(...a)=>cp.execFileSync('git',a,{cwd:repo,encoding:'utf8',maxBuffer:20e6});
const {hunks,undo}=require('./_contracts/neon/shell.cjs'),live=f=>fs.readFileSync(path.join(root,f),'utf8'),read=f=>require('./_contracts/gameplay01/source-contract.cjs').undo(live(f));
test('NEON shell exact reviewed hunks; no other header, runtime or worker edit is normalized',()=>{
 for(const f of ['index.html','sw.js']){
   const now=read(f),before=git('show',base+':party-game/'+f);assert.equal(undo(now),before,f);
   for(const h of hunks.filter(h=>h.file===f)){assert(now.includes(h.after));assert.notEqual(undo(now.replace(h.after,()=>h.after+'/* unapproved-extra */')),before);}
 }
});
test('NEON preserves all preexisting game/content source bytes except exact presentation shell and v8 picker',()=>{
 const allowed=new Set(['party-game/index.html','party-game/sw.js','party-game/collections-v8-ui.js']);
 const changed=git('diff','--name-only',base,'f1a94af12b62ec299a9465ddf684f99840443508','--','party-game').trim().split('\n').filter(Boolean);
 for(const f of changed){
   if(f.startsWith('party-game/tests/')||f.startsWith('party-game/docs/')||f.startsWith('party-game/assets/neon/')||/^party-game\/neon-(?:font|wizard|layout|sheets)\.(?:css|js)$/.test(f)||f==='party-game/precache-v128.json')continue;
   assert(allowed.has(f),'Unexpected runtime change: '+f);
 }
 const old=git('show',base+':party-game/precache-v127.json');assert.equal(live('precache-v127.json'),old,'historical manifest exact');
 for(const f of ['catalog-expansion-v8.js','editorial-release-v8.js','legacy-word-members-v8.js','manifest.webmanifest','style.css','team-game.css','setup-wizard.js','setup-wizard.css'])assert.equal(read(f),git('show',base+':party-game/'+f),f);
});
test('All local NEON fonts, icons, presentation sources carry verified exact offline URLs',()=>{
 const inventory=JSON.parse(live('precache-v132.json'));const list=['./neon-wizard.css?v=3','./neon-wizard.js?v=5','./neon-font.css?v=1','./neon-sheets.css?v=1','./neon-layout.css?v=1','./collections-v8-ui.js?v=4','./assets/neon/icons.svg?v=1','./assets/neon/fonts/manrope-regular.woff?v=1','./assets/neon/fonts/manrope-bold.woff?v=1'];
 for(const u of list){const f=u.split('?')[0];const sha=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex');assert.equal(inventory[u],sha,u);assert(live('sw.js').includes("'"+u+"'"),u);}
 assert.match(read('assets/neon/fonts/OFL-Manrope.txt'),/SIL OPEN FONT LICENSE/i);
 assert(!read('neon-font.css').includes('https:'));
});
