'use strict';
// Editorial evidence, not a second selection implementation. Run --rows for a
// lossless NDJSON inventory: the ID selector is pinned to built-in v5 and v6.
const assert=require('node:assert/strict');
const {source,modes,tiers,read}=require('./quality01-source.cjs');
const {compile,loadInputs}=require('./quality01-build.cjs');
const Q=require('../quality01-words.js');
function audit(){
 const s=source(),inputs=loadInputs(),result=compile(s,inputs.decisions,inputs.approved,inputs.replacements);
 const select=r=>['word','phrase'].includes(r.type)&&r.catalogs.length===1&&r.catalogs[0]==='general';
 const inventory=s.rows.filter(select),arch=new Map(result.ledger.map(r=>[r.id,r]));
 const updates=new Map(inputs.decisions.map(e=>[e.id,e])),replace=new Map(result.active.filter(r=>r.replaces).map(r=>[r.replaces,r]));
 const byId=new Map(result.active.map(r=>[r.id,r]));
 const totals={scope:'word/phrase records belonging ONLY to general; active editorial form, runtime theme mask',catalogued:0,perWordCount:{},declaredButAlreadyUnplayable:0,byDecision:{},longReplaced:0,longUnreplaced:0};
 const evidence=inventory.map(r=>{
  totals.catalogued++;const words=Q.count(r.text);totals.perWordCount[words]=(totals.perWordCount[words]||0)+1;
  if(r.levels==='0000000')totals.declaredButAlreadyUnplayable++;
  const inArchive=arch.get(r.id),inResult=byId.get(r.id),d=updates.get(r.id),replacement=replace.get(r.id);
  if(words>2){assert(inArchive&&!inResult,r.id);if(replacement)totals.longReplaced++;else totals.longUnreplaced++;}
  else assert(inArchive||inResult,r.id);
  if(replacement)assert(replacement.id!==r.id&&Q.count(replacement.text)<=2,r.id);
  const status=d?.action||(words>2?'word-limit':'retained');totals.byDecision[status]=(totals.byDecision[status]||0)+1;
  return {id:r.id,text:r.text,type:r.type,edition:r.source,category:r.categories,catalogs:r.catalogs,wordCount:words,
   sourceDifficulty:r.difficulty,modeTiers:Object.fromEntries(modes.flatMap((m,i)=>r.levels[i]!=='0'?[[m,tiers[+r.levels[i]-1]]]:[])),
   status,reason:inArchive?.reason||d?.reason||'Длина допустима; индивидуального решения об изменении нет.',
   ...(d?.after?{correctedText:d.after}:{}),...(d?.levels?{revisedLevels:d.levels}:{}),
   ...(replacement?{replacementId:replacement.id,replacementText:replacement.text}:{})};
 });
 // The requested cap covers function words and normative hyphenation. Input
 // examples are checks of the classifier, not assertions that labels exist.
 const exampleAccepted=['Велосипед','Холодильник','Космонавт','Яблочный сок','Солнечный удар','Зубная щётка','Морской конёк','Потерять сознание','Надувной матрас','Разбитое сердце','диван-кровать','«человек-паук»','северо-запад'];
 const exampleRejected=['Искать серёжку под столом','Свернуть афишу в трубку','Кошка мнёт лапами одеяло','Уронить телефон в воду','Пытаться открыть тугую крышку','Опоздать на последний автобус','Смотреть телевизор до утра','он  и  я','я — не он'];
 for(const text of exampleAccepted)assert(Q.count(text)>0&&Q.count(text)<=2,text);
 for(const text of exampleRejected)assert(Q.count(text)>2,text);
 const specific=JSON.parse(read('content/quality01/ordinary-decisions.json'));
 for(const d of specific){const old=inventory.find(r=>r.id===d.id);assert(old&&old.text===d.before,d.id);
  if(d.action==='correct')assert.equal(byId.get(d.id)?.text,d.after,d.id);
  if(d.action==='retier')assert.equal(byId.get(d.id)?.levels,d.levels,d.id);
  if(d.action==='exclude'||d.action==='dispute')assert(arch.has(d.id)&&!byId.has(d.id),d.id);
 }
 return {totals,evidence};
}
if(require.main===module){
 const opts=process.argv.slice(2);assert(opts.length===0||(opts.length===1&&opts[0]==='--rows'),'only --rows');
 const {totals,evidence}=audit();if(opts[0]==='--rows'){for(const r of evidence)process.stdout.write(JSON.stringify(r)+'\n');}
 else console.log(JSON.stringify(totals,null,2));
}
module.exports={audit};
