'use strict';
// Run release-specific assertions on the exact frozen v5 loader. Historical
// tests still check every original assertion; the candidate is tested separately.
// The candidate's unchanged historical modules are loaded by reference, so any
// unintended change to those modules still affects the test.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..'),ref='f1ae34d0a3bfe62cdb7cc24c6e88148db1d04557';
const roots=new Map();
function frozenRoot(ref){
 if(roots.has(ref))return roots.get(ref);
 const html=cp.execFileSync('git',['show',ref+':party-game/index.html'],{cwd:root,encoding:'utf8'});
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'quip-frozen-v5-'));
 process.once('exit',()=>fs.rmSync(dir,{recursive:true,force:true}));
 fs.writeFileSync(path.join(dir,'index.html'),html);
 for(const [,name]of html.matchAll(/<script src="\.\/([^?"/]+\.js)(?:\?[^" ]*)?" defer><\/script>/g))fs.symlinkSync(path.join(root,name),path.join(dir,name));
 roots.set(ref,dir);return dir;
}
const v5root=()=>frozenRoot(ref),v6root=()=>frozenRoot('7eb089f66ef2e234868d7bd0cd96fe7f89cfe868');
const v7root=()=>frozenRoot('8d583808dc5601b326a13478006db14ef52ab4a8');
module.exports={ref,v5root,v6root,v7root};
