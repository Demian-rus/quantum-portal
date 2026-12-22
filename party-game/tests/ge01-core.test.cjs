'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {test}=require('node:test');
const {createSimulation}=require('../scripts/game-simulation.cjs');
const dir=path.join(__dirname,'../content/ge01');
const read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
const rows=read('core-rows.json'),origins=read('core-origins.json'),reserve=read('core-person-reserve.json');
const key=s=>s.normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,'');
test('core: one traceable provenance and canonical purpose for every ID; reserve is separate',()=>{
 const ids=new Set(),words=new Set(),proof=new Map();
 for(const [kind,entries] of Object.entries(origins))for(const e of entries){
  assert(['WD','PW','TT','QX'].includes(kind));const [id,source]=Array.isArray(e)?e:[e,null];
  assert(!proof.has(id));if(kind==='TT')assert.match(source,/^\d+$/);if(['WD','PW'].includes(kind))assert.equal(typeof source,'string');
  proof.set(id,kind);
 }
 for(const r of rows){
  assert.equal(r.length,4);const [id,t,c,lv]=r;assert.match(id,/^(word|phrase|idiom)-93\d{4}$/);assert(!ids.has(id));ids.add(id);
  assert(!words.has(key(t)));words.add(key(t));assert.equal(t,t.trim().toUpperCase());assert.equal(/\s{2,}/.test(t),false);
  assert.match(lv,/^[123][0-3][0-3]00[0-3]0$/);if(!id.startsWith('word-')){assert(t.includes(' '));assert.equal(lv[5],'0');}
  else {assert.match(t,/^[А-ЯЁ-]+$/);}assert(proof.has(id),id);assert(c);
 }
 assert.equal(proof.size,ids.size);
 for(const r of reserve){assert.match(r.id,/^person-93\d{4}$/);assert(!ids.has(r.id));ids.add(r.id);assert(!words.has(key(r.text)));words.add(key(r.text));assert(r.sourceTitleEn&&r.sourceTitleRu&&[1,2,3].includes(r.prospectiveYesnoTier));}
});
test('core: full source rows pass the production index; all form/mode/tier filters and category exclusions match',()=>{
 const s=createSimulation(37);
 const result=s.eval(`(()=>{const src=${JSON.stringify(rows)},p=QUIP_EDITORIAL_EDITION_V2,
 e={...p,records:{},catalogs:Object.fromEntries(Object.entries(p.catalogs).map(([k,v])=>[k,{...v,ids:[]}]))},r=[];
 const oldIds=new Set([...Object.keys(p.records),...QUIP_CATALOG_DELTA.rows.map(x=>x[0])]);
 const normalize=t=>t.normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\\p{L}\\p{N}]+/gu,'');
 const history=new Set([...PARTY_CARDS,...QUIP_APPROX_QUESTIONS].map(r=>normalize(r.text||r.question))); for(const [,t]of QUIP_CATALOG_DELTA.rows)history.add(normalize(t));
 for(const [id,t,c,lv] of src){if(oldIds.has(id)||history.has(normalize(t)))throw Error('Historical collision '+id);
  const type=id.split('-')[0],tag=p.categories.indexOf(c),theme=p.themes.indexOf(c);if(tag<0)throw Error('Unknown category '+id);
  e.records[id]=[QuipEditorialSelection.FORMS.indexOf(type),2**tag,theme<0?0:2**theme,lv,''];e.catalogs.general.ids.push(id);if(theme>=0)e.catalogs[c].ids.push(id);r.push({id,text:t,type});}
 const index=QuipEditorialSelection.createIndex(e,r);
 const {STORED_MODES,TIERS}=QuipEditorialSelection;let pools=0,exclusions=0;const actual=new Set();
 for(const [j,m] of STORED_MODES.entries())for(const [k,tier] of TIERS.entries()){
  const q={theme:'general',mode:m,method:null,tiers:[tier],promptTypes:['word','phrase','idiom'],excludedCategories:[],languages:['ru','en']};
  const pool=index.pool(q);if(pool.map(x=>x.id).join()!==src.filter(x=>+x[3][j]===k+1).map(x=>x[0]).join())throw Error('Eligibility '+m+'/'+tier);
  pool.forEach(x=>actual.add(x.id));pools++;if(['talk','mime','draw','sing','yesno'].includes(m)){if(index.pool({...q,mode:'secret',method:m}).map(x=>x.id).join()!==pool.map(x=>x.id).join())throw Error('Secret mismatch');pools++;}
 }
 for(const c of p.categories){const req={theme:'general',mode:'talk',method:null,tiers:TIERS.slice(),promptTypes:['word','phrase','idiom'],excludedCategories:[c],languages:['ru','en']};
 if(index.pool(req).length!==src.filter(x=>x[2]!==c).length)throw Error('Category exclusion: '+c);exclusions++;}
 return [actual.size,pools,exclusions]})()`);
 assert.deepEqual(Array.from(result),[rows.length,36,24]);
});
