'use strict';
// Independent stable count expectation from the shipped source and reviewed ledger,
// never from the browser's displayed number or its deployed CQ01 payload.
const {source,ordinary}=require('../../../scripts/quality01-source.cjs'),{loadInputs}=require('../../../scripts/quality01-build.cjs'),words=require('../../../quality01-words.js');
const {rows,catalogs}=source(),inputs=loadInputs(),excluded=new Set(inputs.decisions.filter(d=>['exclude','dispute'].includes(d.action)).map(d=>d.id)),replacements=new Set(inputs.replacements.map(x=>x.id));
const active=rows.filter(r=>(!(ordinary.has(r.type)&&words.count(r.text)>2)&&!excluded.has(r.id))||replacements.has(r.id));
module.exports=Object.freeze(Object.fromEntries(catalogs.map(key=>[key,active.filter(r=>r.catalogs.includes(key)).length])));
