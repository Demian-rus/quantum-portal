'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
const dir=path.resolve(__dirname,'..');
const {source}=require('../scripts/quality01-source.cjs'),{output,loadInputs}=require('../scripts/quality01-build.cjs'),{readDataset}=require('../scripts/content.cjs');
const fold=s=>String(s).normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,'');
const isSingle=s=>/^[а-яё]+$/iu.test(s),ordinary=new Set(['word','phrase','idiom']);
const v6=output(source(),loadInputs()),d=readDataset();
const v7=JSON.parse(fs.readFileSync(path.join(dir,'content/expansion02/reviewed-source.json'),'utf8'));
const data=JSON.parse(vm.runInNewContext('const freezeEditorialData=x=>x;\n'+fs.readFileSync(path.join(dir,'catalog-expansion-v8.js'),'utf8')+';JSON.stringify(QUIP_EXPANSION_V8)'));
const active=new Map(v6.active.filter(r=>r.catalogs.length&&/[123]/.test(r.levels)).map(r=>[r.id,r]));
for(const [id,text,tag,levels,secret]of v7.rows)active.set(id,{id,text,type:'word',categories:[tag],levels,secret,catalogs:['general']});
const oldOrdinary=new Set([...active.values()].filter(r=>ordinary.has(r.type)).map(r=>fold(r.text)));
const historic=new Map([...d.cards,...source().rows,...v6.ledger].filter(r=>r.text).map(r=>[r.id,r]));
test('CE02.1 data: v7 parent digest, new ordinary compact identity, documented recoveries and typed collisions',()=>{
 const {digest,...payload}=data;
 assert.equal(payload.parent,'cd24588fb54f9db114228e206c841425b1519d67c0add5cfe8f82c6892318b40');
 assert.equal(crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex'),digest);
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,'content/expansion021/reviewed-source.json'),'utf8')),payload);
 const ids=new Set(),words=new Set();let restored=0,crossType=0;
 const protectedNames=new Set([...active.values()].filter(r=>!ordinary.has(r.type)).map(r=>fold(r.text)));
 for(const [id,text,tag,levels,secret]of data.rows){
  const key=fold(text);assert(isSingle(text),text);assert.equal(text,text.toUpperCase());assert(!ids.has(id)&&!active.has(id)&&!words.has(key)&&!oldOrdinary.has(key),id+': '+text);
  if(!/^cx021-\d{6}$/.test(id)){const old=historic.get(id);assert(old&&ordinary.has(old.type)&&fold(old.text)===key,'Invalid restoration: '+id);restored++;}
  if(protectedNames.has(key))crossType++;
  assert(source().categories.includes(tag),tag);assert.match(levels,/^[0-3]{3}00[0-3]0$/);assert(/[123]/.test(levels),id);assert.equal(typeof secret,'boolean');if(secret)assert(/[123]/.test(levels.slice(0,3)),id);
  ids.add(id);words.add(key);
 }
 assert(ids.size>0);console.log({newWords:ids.size,restored,crossType});
});
test('CE02.1 every theme points to unique valid actual ordinary IDs; old collections retained; overrides remain ordinary',()=>{
 const all=new Map([...active,...data.rows.map(([id,text,c,levels,secret])=>[id,{id,text,type:'word',levels,secret}])]);
 const themes=new Set(),names=new Set();
 for(const c of data.collections){
  assert.match(c.id,/^cx-[a-z0-9-]+$/);assert(!themes.has(c.id)&&!names.has(c.name));themes.add(c.id);names.add(c.name);
  assert(c.ids.length>=30,c.name);
  const seen=new Set(),mask=[0,0,0,0],tier=Array.from({length:4},()=>new Set());
  for(const id of c.ids){const r=all.get(id);assert(r&&ordinary.has(r.type)&&isSingle(r.text),c.name+': '+id);assert(!seen.has(fold(r.text)),c.name+': '+r.text);seen.add(fold(r.text));
    const lv=data.overrides[id]?.[0]??r.levels;[0,1,2,5].forEach((pos,i)=>{if(lv[pos]!=='0'){mask[i]++;tier[i].add(lv[pos]);}});
  }
  assert(mask[0]>=1,c.name);assert(mask[1]>=1,c.name);assert(mask[2]>=1,c.name);assert(mask[3]>=3,c.name);
  console.log(c.name,seen.size,mask,tier.map(s=>[...s].sort().join('')));
 }
 for(const c of v7.collections)assert(themes.has(c.id),c.name);
 for(const [id,[levels,secret]]of Object.entries(data.overrides)){assert(active.has(id)&&ordinary.has(active.get(id).type),id);assert.match(levels,/^[0-3]{3}00[0-3]0$/);assert(/[123]/.test(levels),id);assert.equal(typeof secret,'boolean');}
 for(const [id,g]of Object.entries(data.groups)){assert(all.has(id)&&ordinary.has(all.get(id).type)&&typeof g==='string'&&g.length,id);}
});
