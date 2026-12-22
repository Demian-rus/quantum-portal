'use strict';
// Pin exact historical bytes without publishing local-only commits.
const baselineHashes={
  "editorial-release-v2.js": "19d5a5fb2e80eabcef21eb658d75db43ccac621ae0e7aed4c1c630d9a230c787",
  "index.html": "9e6c0042f7b8e03db36e4b77360796bb21eb3fcee20e3eed3d3e03ec5a5dbd31",
  "sw.js": "48e7c47b3c3ea03455d7dd97d579ab22b9a15c88e960b1d5ef67cb8761bf0888"
};
const checksum=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto');
const {createSimulation}=require('../scripts/game-simulation.cjs');
const evidence=require('./_contracts/song-languages.json');
const read=(h,code)=>JSON.parse(h.eval('JSON.stringify('+code+')'));
const norm=s=>s.normalize('NFKC').toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,'');
test('Catalog v3 exact release, IDs, answers, two independent title examples per singing theme',()=>{
 const h=createSimulation(37),d=read(h,'QUIP_CATALOG_DELTA'),base=h.eval('QUIP_EDITORIAL_EDITION_V2.digest');
 assert.equal(d.digest,'dca7f5797461ef5ca525ae67fae600d33ea8ee8207c8436510550fe81875e1f3');
 assert.equal(d.digest,crypto.createHash('sha256').update(JSON.stringify([base,d.rows])).digest('hex'));
 const seen=new Set(),ids=new Set(),categories={},songs=new Map(evidence.map(e=>[e.id,e]));
 for(const [id,t] of read(h,'[...PARTY_CARDS,...QUIP_APPROX_QUESTIONS].map(r=>[r.id,r.text||r.question])')){seen.add(norm(t));ids.add(id);}
 seen.add(norm('НАШЛА КОСА НА КАМЕНЬ'));
 for(const [id,t,cat,levels,lang,answer,formula] of d.rows){
  assert.match(id,/^(word|phrase|idiom|song|approx)-92\d{4}$/);assert(!ids.has(id),id);ids.add(id);
  assert(!seen.has(norm(t)),t);seen.add(norm(t));assert(t.trim()===t&&t&&!/\s{2}/.test(t),t);
  assert.equal(levels[4],'0');categories[cat]=(categories[cat]||0)+1;
  if(id.startsWith('song-')){
   const e=songs.get(id);assert.equal(e.text,t);assert.equal(e.language,lang);
   assert.match(t,lang==='ru'?/^[А-ЯЁ]+$/:/^[A-Z]+$/);
   for(const k of ['artist','title'])assert.equal(new Set(e.examples.map(x=>norm(x[k]))).size,2,id);
   for(const example of e.examples)assert.match(example.source,/^https:\/\/kworb\.net\//);
   songs.delete(id);
  }else if(id.startsWith('approx-')){
   assert.match(formula,/^\d+(?:[-+*/]\d+)*$/);
   const value=formula.replaceAll('-','+-').split('+').reduce((sum,term)=>{
    const [n,...rest]=term.split(/([*/])/);let v=Number(n);
    for(let i=0;i<rest.length;i+=2)v=rest[i]==='*'?v*Number(rest[i+1]):v/Number(rest[i+1]);
    return sum+v;
   },0);
   assert.equal(String(value),answer,t);
  }else assert.match(t,/^[А-ЯЁ ,«»—-]+$/u,t);
 }
 assert.equal(songs.size,0);assert.deepEqual(categories,d.categories);
 assert.deepEqual(d.counts,{general:5011,animals:292,geography:504,science:467});
});
test('Catalog v3 every selector position, category, language and theme agree, including Secret and unmodified yesno',()=>{
 const h=createSimulation(45);
 h.eval("options.modes=['talk'];newGame();game.contentPack.edition={id:'quip',version:3,digest:QUIP_CATALOG_DELTA.digest};");
 const rows=read(h,'QUIP_CATALOG_DELTA.rows'),themes=read(h,'QUIP_EDITORIAL_EDITION_V2.themes'),modes=read(h,'QuipEditorialSelection.STORED_MODES');
 for(const theme of ['general',...themes])for(const [i,mode] of modes.entries())for(const [j,tier] of ['easy','medium','hard'].entries()){
  const request={theme,mode,tiers:[tier],method:null,promptTypes:['word','phrase','idiom'],excludedCategories:[],languages:['ru','en']};
  const allowed=h.eval('QUIP_EDITORIAL_EDITION_V2.catalogs.'+theme+'.allowedModes.includes("'+mode+'")');
  const expected=rows.filter(r=>allowed&&(theme==='general'||r[2]===theme)&&Number(r[3][i])===j+1).map(r=>r[0]);
  const pool=r=>read(h,'getCatalogDelta().index.pool('+JSON.stringify(r)+').map(c=>c.id)');
  assert.deepEqual(pool(request),expected);
  if(h.eval('QuipEditorialSelection.METHODS.includes("'+mode+'")&&QUIP_EDITORIAL_EDITION_V2.catalogs.'+theme+'.allowedModes.includes("secret")'))assert.deepEqual(pool({...request,mode:'secret',method:mode}),expected);
  if(mode==='sing'&&theme==='general')for(const language of ['ru','en']){
   const ids=pool({...request,languages:[language]});
   assert.deepEqual(ids,rows.filter(r=>r[4]===language&&Number(r[3][3])===j+1).map(r=>r[0]));assert(ids.length);
  }
  if(theme!=='general')assert.deepEqual(pool({...request,excludedCategories:[theme]}),[]);
 }
 assert.equal(h.eval("editorialCategoryCounts(game.contentPack).total"),12719);
 h.eval('var oldCatalogGame=JSON.parse(JSON.stringify(game));oldCatalogGame.contentPack.edition={id:"quip",version:2,digest:QUIP_EDITORIAL_EDITION_V2.digest}');
 for(const tier of ['easy','medium','hard']){
  for(const [mode,method] of [['yesno',null],['secret','yesno']]){
   const ids=g=>read(h,'editorialPool('+g+',"'+mode+'","'+tier+'",'+JSON.stringify(method)+').map(c=>c.id)');
   assert.deepEqual(ids('game'),ids('oldCatalogGame'));
  }
  assert(!h.eval('editorialPool(oldCatalogGame,"talk","'+tier+'").some(r=>/-92[0-9]{4}$/.test(r.id))'));
 }
 h.eval('game.contentPack.edition.digest="0".repeat(64)');assert.throws(()=>h.eval('validateEditorialGame(game)'));
});
test('Catalog v3 source guard exactly restores v121, with negative controls',()=>{
 const {hunks,normalizeCatalog}=require('./_contracts/catalog/source-contract.cjs');
 for(const file of new Set(hunks.map(h=>h.file))){
  const path='party-game/'+file,src=require('./_contracts/silent-save/source-contract.cjs').normalizeSilentSave(fs.readFileSync(path,'utf8').replaceAll('\r\n','\n'));
  const old=normalizeCatalog(src);assert.equal(checksum(old),baselineHashes[file],file);
  assert.equal(normalizeCatalog(old),old,file);
  for(const h of hunks.filter(h=>h.file===file)){
   assert.equal(src.split(h.after).length,2);
   assert.notEqual(normalizeCatalog(src.replace(h.after,()=>h.after+'/* unexpected */')),old);
  }
 }
});
