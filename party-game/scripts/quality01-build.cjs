'use strict';
// Append-only release compiler. --check is read-only. Excluded and pending rows
// live in the editorial archive, not in the service-worker inventory.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {source,root,read,ordinary,modes,tiers}=require('./quality01-source.cjs'),w=require('../quality01-words.js');
const dir='content/quality01/',sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const fold=s=>s.normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,'');
const cmp=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
function validateText(row,approved){
 if(!ordinary.has(row.type))return ['person','song','number'].includes(row.type)?[]:[{id:row.id,text:row.text,message:'unregistered-form='+row.type}];
 const n=w.count(row.text),out=[];
 if(n<1||n>2)out.push('word-count='+n);
 if(/[\p{Cf}\p{Cc}]/u.test(row.text))out.push('invisible-control');
 for(const compound of w.compounds(row.text))if(!approved.has(compound))out.push('unreviewed-compound='+compound);
 return out.map(message=>({id:row.id,text:row.text,message}));
}
function compile(s,decisions,approved,replacements=[]){
 const parentIds=new Map(s.rows.map(r=>[r.id,r]));
 const edits=new Map(),ledger=[],pending=[],exclude=[],active=[],updates=[];
 for(const d of decisions){
  const r=parentIds.get(d.id);assert(r&&!edits.has(d.id),'Missing/duplicate decision: '+d.id);
  assert(ordinary.has(r.type)&&d.before===r.text,'Source/form mismatch: '+d.id);
  assert(typeof d.reason==='string'&&d.reason.trim().length>4,'Missing reason: '+d.id);
  assert(['correct','exclude','retier','dispute'].includes(d.action),d.id);
  assert(Object.keys(d).every(k=>['id','before','action','reason',...(d.action==='correct'?['after']:d.action==='retier'?['levels']:[])].includes(k)),d.id);
  if(d.action==='correct'){
   assert(typeof d.after==='string'&&d.after===d.after.trim()&&d.after!==r.text&&w.count(r.text)<=2&&w.count(d.after)<=2&&w.count(d.after)>0,'Not a short source correction: '+d.id);
   assert(!(w.count(d.after)<w.count(r.text)&&fold(d.after)===fold(r.text)),'Artificial joining: '+d.id);
   assert(!r.levels[5]||r.levels[5]==='0'||!(/\s/u.test(d.after)),'Correction incompatible with Blitz '+d.id);
  }
  if(d.action==='retier')assert(typeof d.levels==='string'&&/^[0-3]{7}$/.test(d.levels)&&d.levels!==r.levels&&d.levels.replace(/[123]/g,'1')===r.levels.replace(/[123]/g,'1'),'Invalid/altered eligibility: '+d.id);
  edits.set(d.id,d);
 }
 const proposals=new Map(),usedNames=new Set(s.rows.map(r=>fold(r.text)));
 // The source is frozen for this release. Include *all* historic raw text too,
 // including inactive base records, the uncorrected revision and protected cards.
 const historic=require('./content.cjs').readDataset();
 for(const r of [...historic.cards,...historic.questions])usedNames.add(fold(r.text??r.question));
 for(const d of decisions)if(d.after)usedNames.add(fold(d.after));
 for(const proposed of replacements){
  const r=parentIds.get(proposed.id),d=edits.get(proposed.id);
  assert(Object.keys(proposed).every(k=>['id','before','after','reason','type'].includes(k)),proposed.id);
  assert(r&&ordinary.has(r.type)&&r.text===proposed.before&&!proposals.has(r.id),'Missing/duplicate replacement source: '+proposed.id);
  assert(w.count(r.text)>2||d?.action==='exclude'||d?.action==='dispute','Replacement must follow a removed original: '+r.id);
  assert(typeof proposed.after==='string'&&proposed.after===proposed.after.trim().toUpperCase()&&!/\s{2,}/u.test(proposed.after)&&!usedNames.has(fold(proposed.after)),'Replacement duplicate/invalid: '+r.id+' '+proposed.after);
  // A new task has its own identity, and inherits explicit context; not a
  // disguised shortening of a multiword named entity or old ID reassignment.
  const key='cq01-'+r.id,type=proposed.type??(w.count(proposed.after)===1?'word':r.type==='idiom'?'idiom':'phrase');
  assert(!parentIds.has(key)&&ordinary.has(type),'Invalid replacement identity/form '+key);
  assert(!(r.levels[5]!=='0'&&(type!=='word'||/\s/u.test(proposed.after))),'Blitz replacement must stay one word: '+r.id);
  assert(fold(proposed.after)!==fold(proposed.before),'Artificial joining of original: '+r.id);
  const a={id:key,text:proposed.after,type,categories:r.categories,catalogs:r.catalogs,declaredCatalogs:r.declaredCatalogs,levels:r.levels,difficulty:r.difficulty,source:'quip@6',replaces:r.id};
  const err=validateText(a,approved);assert(!err.length,'Invalid replacement: '+JSON.stringify(err));
  usedNames.add(fold(proposed.after));proposals.set(r.id,a);
 }
 const counts=Object.fromEntries(s.catalogs.map(k=>[k,0])),masks=new Map();
 for(const r of s.rows){
  const n=w.count(r.text),d=edits.get(r.id),long=ordinary.has(r.type)&&n>2;
  if(long||d?.action==='exclude'||d?.action==='dispute'){
   const rec={...r,wordCount:n,modeTiers:Object.fromEntries(modes.flatMap((m,i)=>r.levels[i]!=='0'?[[m,tiers[+r.levels[i]-1]]]:[])),
    reason:d?.reason??'Три слова и более в обычной карточке.',decision:d?.action==='dispute'?'pending-entity-review':d?.action==='exclude'?'editorial-exclusion':'word-limit'};
   if(proposals.has(r.id))rec.replacementId=proposals.get(r.id).id;
   ledger.push(rec);if(d?.action==='dispute')pending.push(rec);exclude.push(r.id);
   if(proposals.has(r.id)){const a=proposals.get(r.id);active.push(a);
    const {id,text,type,categories,catalogs,levels,difficulty}=a;updates.push({id,text,type,categories,catalogs,levels,difficulty});
    for(const pack of a.catalogs)counts[pack]++;
    if(a.catalogs.includes('general')){const mask=a.categories.reduce((v,t)=>v|2**s.categories.indexOf(t),0);masks.set(mask,(masks.get(mask)||0)+1);}
   }continue;
  }
  const a={...r,text:d?.after??r.text,levels:d?.levels??r.levels};
  if(d){
   assert(!validateText(a,approved).length,'Invalid corrected row '+a.id);
   updates.push({id:a.id,text:a.text,type:a.type,categories:a.categories,catalogs:a.catalogs,levels:a.levels,difficulty:d.action==='retier'?tiers[+a.levels.match(/[123]/)[0]-1]:r.difficulty});
  }
  active.push(a);for(const pack of a.catalogs)counts[pack]++;
  if(a.catalogs.includes('general')){const mask=a.categories.reduce((v,t)=>v|2**s.categories.indexOf(t),0);masks.set(mask,(masks.get(mask)||0)+1);}
 }
 const issues=active.flatMap(r=>validateText(r,approved));
 if(issues.length)throw Error('Active ordinary records violate editorial rules:\n'+issues.map(x=>JSON.stringify(x)).join('\n'));
 for(const d of edits.values())if(d.action==='correct'){
  const r=parentIds.get(d.id);assert(!active.some(a=>a.id!==r.id&&ordinary.has(a.type)&&fold(a.text)===fold(d.after)),'Correction collides with existing ordinary text: '+d.id);
 }
 ledger.sort(cmp);pending.sort(cmp);updates.sort(cmp);exclude.sort();
 // Aggregate multi-tag masks, NOT per-tag subtractions: one row excluded by
 // two categories only counts once. Theme totals reflect real selector masks.
 const blockedPersonal=[...new Set([...ledger.filter(r=>r.wordCount<=2).map(r=>r.text),...decisions.filter(d=>d.action==='correct').map(d=>d.before)])].sort();
 const compact={parent:s.parent,excluded:exclude,edits:updates,blockedPersonal,counts,categoryMasks:[...masks].sort((a,b)=>a[0]-b[0]),compounds:[...approved].sort()};
 const digest=sha(JSON.stringify(compact));
 return {data:{...compact,digest},ledger,pending,active};
}
function loadInputs({draft=false}={}){
 const decisions=[];
 for(const name of ['ordinary','thematic','special']){
  const file=dir+name+'-decisions.json';
  if(fs.existsSync(path.join(root,file)))decisions.push(...JSON.parse(read(file)));
  else if(name!=='special'&&!draft)throw Error('Missing reviewed editorial decisions: '+file);
 }
 const replacementFiles=fs.readdirSync(path.join(root,dir)).filter(f=>/^replacements-[a-z0-9-]+\.json$/.test(f)).sort();
 const replacements=replacementFiles.flatMap(f=>JSON.parse(read(dir+f)));
 return {decisions,replacements,approved:new Set(JSON.parse(read(dir+'reviewed-compounds.json')))};
}
function output(s,inputs){const {data,ledger,pending,active}=compile(s,inputs.decisions,inputs.approved,inputs.replacements);
 const writeRows=list=>'[\n'+list.map(r=>JSON.stringify(r)).join(',\n')+'\n]\n';
 const payload="'use strict';\n// Generated by scripts/quality01-build.cjs. Never edit a historical release.\nconst QUIP_QUALITY_V6=freezeEditorialData("+JSON.stringify(data)+");\n";
 return {files:{'catalog-quality-v6.js':payload,[dir+'archive.json']:writeRows(ledger),[dir+'disputed.json']:writeRows(pending)},data,ledger,pending,active};}
module.exports={compile,output,loadInputs,validateText};
if(require.main===module){
 const opts=process.argv.slice(2);assert(opts.length===1&&['--check','--write'].includes(opts[0]),'Usage: node scripts/quality01-build.cjs --check|--write');
 const result=output(source(),loadInputs());
 for(const [name,bytes] of Object.entries(result.files))if(opts[0]==='--check')assert.equal(sha(read(name)),sha(bytes),'Stale '+name);else fs.writeFileSync(path.join(root,name),bytes);
 console.log(JSON.stringify({version:6,digest:result.data.digest,catalogCounts:result.data.counts,excluded:result.ledger.length,pending:result.pending.length,correctedOrRetiered:result.data.edits.length}));
}
