'use strict';
// Run release-specific assertions on the exact frozen v5 loader. Historical
// tests still check every original assertion; the candidate is tested separately.
// The candidate's unchanged historical modules are loaded by reference, so any
// unintended change to those modules still affects the test.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..'),ref='f1ae34d0a3bfe62cdb7cc24c6e88148db1d04557';
let frozen;
function v5root(){
 if(frozen)return frozen;
 const html=cp.execFileSync('git',['show',ref+':party-game/index.html'],{cwd:root,encoding:'utf8'});
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'quip-frozen-v5-'));
 process.once('exit',()=>fs.rmSync(dir,{recursive:true,force:true}));
 fs.writeFileSync(path.join(dir,'index.html'),html);
 for(const [,name]of html.matchAll(/<script src="\.\/([^?"/]+\.js)(?:\?[^" ]*)?" defer><\/script>/g))fs.symlinkSync(path.join(root,name),path.join(dir,name));
 return frozen=dir;
}
module.exports={ref,v5root};
