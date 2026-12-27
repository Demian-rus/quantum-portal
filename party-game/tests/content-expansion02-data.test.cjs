'use strict';
// Independently check the append-only v7 payload against actual frozen v6.
// This test makes no assumptions about a desired numerical quota.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
const dir=path.resolve(__dirname,'..');
const {source}=require('../scripts/quality01-source.cjs');
const {output,loadInputs}=require('../scripts/quality01-build.cjs');
const {readDataset}=require('../scripts/content.cjs');
const fold=s=>String(s).normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,'');
const isSingle=s=>/^[а-яё]+$/iu.test(s), ordinary=new Set(['word','phrase','idiom']);
const v6=output(source(),loadInputs());
const {cards,questions}=readDataset();
const data=JSON.parse(vm.runInNewContext('const freezeEditorialData=x=>x;\n'+fs.readFileSync(path.join(dir,'catalog-expansion-v7.js'),'utf8')+';JSON.stringify(QUIP_EXPANSION_V7)'));
const historic=new Set([...source().rows.map(r=>r.text),...cards.map(r=>r.text),...questions.map(r=>r.question),...v6.ledger.map(r=>r.text),...v6.active.map(r=>r.text),...v6.data.blockedPersonal].map(fold));
for(const file of fs.readdirSync(path.join(dir,'content/editorial')).filter(s=>/^dictionary-.*\.json$/.test(s))){
 const json=JSON.parse(fs.readFileSync(path.join(dir,'content/editorial',file),'utf8'));
 if(Array.isArray(json))for(const r of json)if(r.text&&/^(exclude|reject|clarify)/.test(r.decision))historic.add(fold(r.text));
}
const active=new Map(v6.active.filter(r=>ordinary.has(r.type)&&isSingle(r.text)&&r.catalogs.length&&/[123]/.test(r.levels)).map(r=>[r.id,r]));
test('CE02 parent, digest, one-word canonical storage, no historic or new compact collision',()=>{
 const {digest,...payload}=data;
 assert.equal(payload.parent,v6.data.digest);
 assert.equal(crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex'),digest);
 const ids=new Set(),words=new Set();
 for(const row of data.rows){
  const [id,text,tag,levels,secret]=row,key=fold(text);
  assert.match(id,/^cx02-\d{6}$/); assert(isSingle(text),text);assert.equal(text,text.toUpperCase());
  assert(!ids.has(id)&&!words.has(key)&&!historic.has(key),id+': '+text);
  assert(source().categories.includes(tag),tag);assert.match(levels,/^[0-3]{3}00[0-3]0$/);
  assert(/[123]/.test(levels),id);assert.equal(typeof secret,'boolean');
  ids.add(id);words.add(key);
 }
 assert(ids.size>0);
});
test('CE02 every collection consists of real active canonical IDs, no duplicate words, each ordinary mode playable',()=>{
 const rows=new Map(data.rows.map(([id,text,c,levels,secret])=>[id,{id,text,levels,secret}]));
 const collections=new Set(),names=new Set();
 for(const c of data.collections){
  assert.match(c.id,/^cx-[a-z0-9-]+$/);assert(!collections.has(c.id)&&!names.has(c.name)); collections.add(c.id);names.add(c.name);
  assert(c.ids.length>=30,c.name);
  const seen=new Set(),mask=[0,0,0,0],tier=Array.from({length:4},()=>new Set());
  for(const id of c.ids){
   const r=rows.get(id)||active.get(id);assert(r,c.name+': '+id);assert(isSingle(r.text),r.text);
   assert(!seen.has(fold(r.text)),c.name+': '+r.text);seen.add(fold(r.text));
   [0,1,2,5].forEach((pos,i)=>{if(r.levels[pos]!=='0'){mask[i]++;tier[i].add(r.levels[pos]);}});
  }
  assert(mask[0]>=1,c.name);assert(mask[1]>=1,c.name);assert(mask[2]>=1,c.name);assert(mask[3]>=3,c.name);
  console.log(c.name,seen.size,mask,tier.map(s=>[...s].sort().join('')));
 }
 assert(collections.has('cx-new-year'));
});
