'use strict';
// Read only the released v5 chain, independently of the current HTML or candidate.
// Catalog membership is the union, NOT just general. Language/tag/id prefixes are
// not form classifiers: several old rows are reclassified in editorial edition 2.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
const load=(file,key)=>JSON.parse(vm.runInNewContext('const freezeEditorialData=x=>x;\n'+read(file)+';JSON.stringify('+key+')'));
const forms=['word','phrase','idiom','song','person','number'],modes=['talk','mime','draw','sing','yesno','blitz','approx'];
const tiers=['easy','medium','hard'],ordinary=new Set(forms.slice(0,3));
let memo;
function source(){
 if(memo)return memo;
 const e=load('editorial-edition-v2.js','QUIP_EDITORIAL_EDITION_V2');
 const {cards,questions}=require('./content.cjs').readDataset(),baseRows=new Map([...cards,...questions].map(c=>[c.id,c]));
 const rows=[],seen=new Set(),deltas=[
  load('catalog-delta.js','QUIP_CATALOG_DELTA'),load('catalog-delta-v4.js','QUIP_CATALOG_DELTA_V4'),load('catalog-persons-v5.js','QUIP_PERSONS_V5')
 ];
 const membership=new Map();
 for(const [catalog,p] of Object.entries(e.catalogs))for(const id of p.ids){
  if(!membership.has(id))membership.set(id,[]);membership.get(id).push(catalog);
 }
 for(const [id,declaredCatalogs] of membership){
  const original=baseRows.get(id),[form,mask,themeMask,levels]=e.records[id];assert(original,id);
  const catalogs=[...(declaredCatalogs.includes('general')?['general']:[]),...e.themes.filter((t,i)=>themeMask&(2**i))];
  const rec={id,text:original.text??original.question,type:forms[form],categories:e.categories.filter((c,i)=>mask&(2**i)),
   catalogs,declaredCatalogs,levels,difficulty:original.difficulty,source:'quip@2'};
  // The released promptRevisionVersion:1 repairs one label and its eligibility.
  if(id==='idiom-000083'){assert.equal(rec.text,'НАЙТИ КОСА НА КАМЕНЬ');assert.equal(levels,'0000000');rec.originalText=rec.text;rec.text='НАШЛА КОСА НА КАМЕНЬ';rec.levels='2330000';}
  rows.push(rec);seen.add(id);
 }
 for(const [i,d] of deltas.entries())for(const [id,text,tag,levels] of d.rows){
  assert(!seen.has(id),id);seen.add(id);
  const type=id.startsWith('approx-')?'number':id.split('-')[0];
  assert(forms.includes(type)&&e.categories.includes(tag)&&/^[0-3]{7}$/.test(levels),id);
  rows.push({id,text,type,categories:[tag],catalogs:['general',...e.themes.filter(t=>t===tag)],levels,
   difficulty:tiers[Number(levels.match(/[123]/)[0])-1],declaredCatalogs:['general',...e.themes.filter(t=>t===tag)],source:'quip@'+(i+3)});
 }
 return memo={rows,categories:e.categories,catalogs:Object.keys(e.catalogs),parent:deltas[2].digest};
}
module.exports={root,read,source,forms,ordinary,modes,tiers};
if(require.main===module)process.stdout.write(JSON.stringify(source().rows)+'\n');
