'use strict';
// Run after changing any byte or revision URL that ships to installed devices.
// No publisher or network involved; --write updates only release metadata.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),sw=path.join(root,'sw.js');
const anchor=path.join(root,'tests/_contracts/ge01-infra/reviewed-hunks.json');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const origin='https://quip.invalid/party-game/';
const code=fs.readFileSync(sw,'utf8'),filename=code.match(/new URL\('\.\/(precache-v[0-9]+\.json)',self\.location\.href\)/)?.[1];assert(filename,'Missing exact versioned inventory path');const manifest=path.join(root,filename),core=vm.runInNewContext(code+';CORE',{URL,self:{location:new URL('sw.js',origin),addEventListener(){}}});
const table={};for(const rel of core){assert(!Object.hasOwn(table,rel));const u=new URL(rel,origin);assert(u.href.startsWith(origin));const f=u.pathname.slice(new URL(origin).pathname.length)||'index.html';table[rel]=sha(fs.readFileSync(path.join(root,f)));}
const bytes=JSON.stringify(table,null,2)+'\n',hash=sha(bytes),pattern=/const INVENTORY_HASH='[a-f0-9]{64}'/;
const line="const INVENTORY_HASH='"+hash+"'";
assert(pattern.test(code));
if(process.argv.includes('--write')){
  fs.writeFileSync(manifest,bytes);fs.writeFileSync(sw,code.replace(pattern,line));
  // Update only the inventory hash in the exact historic-code normalizer.
  if(filename==='precache-v124.json'){const hunks=JSON.parse(fs.readFileSync(anchor));for(const h of hunks)if(h.file==='sw.js'&&pattern.test(h.after))h.after=h.after.replace(pattern,line);fs.writeFileSync(anchor,JSON.stringify(hunks,null,2)+'\n');}
}else{assert.equal(fs.readFileSync(manifest,'utf8'),bytes,'stale release inventory; regenerate it');assert(code.includes(line),'worker does not pin release inventory');}
console.log('Verified '+core.length+' release URLs; '+hash);
