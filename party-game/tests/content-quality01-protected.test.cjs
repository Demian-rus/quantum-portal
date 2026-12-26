'use strict';
// Independently recorded from f1ae34d, not generated from the cutoff or its archive.
// Protect the actual selection paths (also Secret->Sing/Yes-No), not a regex on IDs.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),before=require('./_contracts/content-quality01/protected-baseline.json');
const {createSimulation}=require('../scripts/game-simulation.cjs');
const bytes=b=>crypto.createHash('sha256').update(b).digest('hex');
const hash=x=>bytes(JSON.stringify(x));
const parse=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));

test('CQ01: historical special source payloads, including answers, examples and reclassified characters, remain intact',()=>{
 for(const [p,expected]of Object.entries(before.sourceBytes))assert.equal(bytes(fs.readFileSync(path.join(root,p))),expected,p);
 const retyped=new Set(before.rawAsPerson);
 for(const [p,{count,sha256}]of Object.entries(before.sources)){
  const src=parse('content/'+p),numeric=p.startsWith('questions/');
  const rows=src.filter(r=>numeric||r.type==='person'||r.type==='song'||retyped.has(r.id));
  assert.equal(hash(rows.slice(0,count)),sha256,p);
 }
});

const routes=[['yesno',null],['sing',null],['approx',null],['secret','yesno'],['secret','sing']];
const actualForm={yesno:'person',sing:'song',approx:'number'};
function proof(h,version,digest){
 const list=[],seen={person:new Set(),song:new Set(),number:new Set()};
 // Construct all fixed-tier requests in-game. Setup defaults (e.g. Easy-only
 // mime) must not be used to infer the size of a reachable catalog.
 const packVersions=JSON.parse(h.eval('JSON.stringify('+(version===1?'QUIP_EDITORIAL_PACK_VERSIONS':'QUIP_EDITORIAL_PACK_VERSIONS_V2')+')'));
 for(const [theme,pv]of Object.entries(packVersions)){
  const selection={selectionPolicyVersion:2,excluded:[],edition:{id:'quip',version,digest},...(version>1?{promptRevisionVersion:1}:{}),pack:{id:theme,version:pv}};
  h.context.selectionJSON=JSON.stringify(selection);
  h.eval('var proofPin=JSON.parse(selectionJSON);validateGeneralCategorySelection(proofPin);var proofCache=new Map();');
  for(const [mode,method] of routes)for(const level of ['easy','medium','hard']){
   const payload=JSON.parse(h.eval(`JSON.stringify(editorialPoolFor(proofPin,proofOpts,${JSON.stringify(mode)},${JSON.stringify(level)},${JSON.stringify(method)}).map(row=>{
    if(!proofCache.has(row.id))proofCache.set(row.id,editorialRecordForId({contentPack:proofPin},row.id));
    const tuple=proofCache.get(row.id);return [row,tuple,QuipEditorialSelection.FORMS[tuple[0]]];}))`));
   for(const [row,,form]of payload){
    assert.equal(form,actualForm[method||mode],row.id);seen[form].add(row.id);
    // Keep locale-specific numeric answers as source strings, not parsed floats.
    if(form==='number')assert(row.question&&String(row.answer??'').trim(),row.id);else assert(row.text,row.id);
   }
   list.push([theme,[mode,method].filter(Boolean).join(':'),level,hash(payload)]);
  }
 }
 return {routedPools:hash(list),unique:Object.fromEntries(Object.entries(seen).map(([k,v])=>[k,v.size]))};
}

test('CQ01: frozen routed special pools in editions 1–5 and their exact content in the cleanup edition',()=>{
 const h=createSimulation(4769);
 h.eval("var proofOpts={...options,taskDifficultyPolicy:QuipEditorialSelection.preferences({version:1,choices:Object.fromEntries(QuipEditorialSelection.MODES.map(m=>[m,m==='secret'?'method':'general']))}),songLanguagePolicyVersion:2,songLanguages:['ru','en'],promptTypes:['word','phrase','idiom']};");
 for(const [v,b]of Object.entries(before.versions)){
  const actual=proof(h,Number(v),b.editionDigest);
  assert.deepEqual(actual,{routedPools:b.routedPools,unique:b.unique},'Historical special selector quip@'+v);
 }
 // The exact v6 reference remains validated, even after a later edition is pinned.
 const b=before.versions['5'],digest=h.eval('QUIP_QUALITY_V6.digest');
 assert.deepEqual(proof(h,6,digest),{routedPools:b.routedPools,unique:b.unique},'CQ01 must preserve special payloads/order, not just totals');
 for(const ver of [1,2])for(const [mode,kind] of [['yesno','people'],['sing','songs'],['approx','number']]){
  assert.equal(h.eval('getModeConfig('+JSON.stringify(mode)+','+ver+').kind'),kind,mode);
 }
});
