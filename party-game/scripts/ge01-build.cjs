'use strict';
// Explicit, deterministic append-only edition-4 source compilation.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),source=path.join(root,'content/ge01');
const inputs=['theme-rows.json','core-rows.json','engine-extra-rows.json','ux-extra-rows.json','special/numbers.json','special/songs.json'];
const rows=inputs.flatMap(file=>JSON.parse(fs.readFileSync(path.join(source,file),'utf8')));
const prior=fs.readFileSync(path.join(root,'catalog-delta.js'),'utf8').match(/digest:'([a-f0-9]{64})'/)?.[1];
if(!prior)throw Error('No v3 digest');
const counts={general:rows.length,animals:0,geography:0,science:0},categories={},ids=new Set();
const normalize=s=>s.normalize('NFKC').toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,'');
const labels=new Set();
for(const [id,title,c,level] of rows){
 if(ids.has(id)||labels.has(normalize(title)))throw Error('Duplicate release row: '+id+' '+title);
 if(!/^[0-3]{4}0[0-3]{2}$/.test(level)||!/[1-3]/.test(level))throw Error('Invalid levels or Danetki mutation: '+id);
 ids.add(id);labels.add(normalize(title));categories[c]=(categories[c]||0)+1;if(c!=='general'&&Object.hasOwn(counts,c))counts[c]++;
}
const digest=crypto.createHash('sha256').update(JSON.stringify([prior,rows])).digest('hex');
const content="'use strict';\n// Generated release payload, Unicode UTF-8. Digest binds immutable v3 digest and reviewed v4 rows.\nconst QUIP_CATALOG_DELTA_V4=Object.freeze({\n digest:'"+digest+"',counts:Object.freeze("+JSON.stringify(counts)+"),\n categories:Object.freeze("+JSON.stringify(categories)+"),\n rows:Object.freeze([\n"+rows.map(x=>'  '+JSON.stringify(x)).join(',\n')+'\n ])\n});\n';
const output=path.join(root,'catalog-delta-v4.js');
if(process.argv.includes('--check')){if(!fs.existsSync(output)||fs.readFileSync(output,'utf8')!==content)throw Error('Edition 4 does not match the reviewed source rows');}
else fs.writeFileSync(output,content);
console.log(JSON.stringify({counts,digest,bytes:Buffer.byteLength(content),categories}));
