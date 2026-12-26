'use strict';
// Editorial assistance only. Never adjudicate semantic equivalence by stemming.
// Fold both spacing/punctuation and ё/е so re-hyphenating an existing label
// cannot create a new identity; show all collisions at once for multiple editors.
const {source,ordinary,root}=require('./quality01-source.cjs'),{loadInputs,validateText}=require('./quality01-build.cjs');
const fold=s=>s.normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,'');
const reordered=s=>(s.normalize('NFKC').toLowerCase().replace(/ё/g,'е').match(/[\p{L}\p{N}]+/gu)||[]).sort().join(' ');
function review(input=loadInputs(),s=source()){
 const used=new Map(),orig=new Map(s.rows.map(r=>[r.id,r])),wordOrder=new Map(),ownership=new Map(),errors=[],manual=[];
 const add=(m,key,row)=>{if(!m.has(key))m.set(key,[]);m.get(key).push(row);};
 for(const r of s.rows){add(used,fold(r.text),r);if(ordinary.has(r.type))add(wordOrder,reordered(r.text),r);}
 const hist=require('./content.cjs').readDataset();
 for(const r of [...hist.cards,...hist.questions])if(!used.has(fold(r.text??r.question)))add(used,fold(r.text??r.question),{id:r.id,text:r.text??r.question});
 for(const d of input.decisions)if(d.after)add(used,fold(d.after),{id:d.id,text:d.after});
 for(const r of input.replacements){
  const before=orig.get(r.id),entry={id:r.id,text:r.after};
  if(!before||before.text!==r.before||!ordinary.has(before.type))errors.push({...entry,issue:'invalid original'});
  if(ownership.has(r.id))errors.push({...entry,issue:'duplicate original',other:ownership.get(r.id)});else ownership.set(r.id,r.after);
  if(!r.after)continue;
  const conflict=used.get(fold(r.after));
  if(conflict?.length)errors.push({...entry,issue:'existing text',other:conflict.map(x=>x.id)});
  const reverse=wordOrder.get(reordered(r.after))?.filter(other=>fold(other.text)!==fold(r.after));
  if(reverse?.length)manual.push({...entry,issue:'same words in another order; editorial judgment needed',other:reverse.map(x=>x.id)});
  errors.push(...validateText({id:r.id,type:'phrase',text:r.after},input.approved));
  add(used,fold(r.after),entry);add(wordOrder,reordered(r.after),entry);
 }
 return {total:input.replacements.length,errors,manual};
}
module.exports={review};
if(require.main===module){const r=review();console.log(JSON.stringify(r,null,2));if(r.errors.length)process.exitCode=1;}
