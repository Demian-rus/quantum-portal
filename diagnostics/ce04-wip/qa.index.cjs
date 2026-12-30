'use strict';
// Private build-time QA. Compile the exact released fallback editions as well as today's live pools. Labels only, never extract text quotations from songs.
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const wd=__dirname,root=path.join(wd,'../quip-ce04/party-game'),f=p=>fs.readFileSync(path.join(root,p),'utf8'),read=p=>JSON.parse(f(p)),tsv=p=>{const [h,...r]=f(p).trimEnd().split(/\r?\n/);const names=h.split('\t');return r.map(line=>Object.fromEntries(line.split('\t').map((v,i)=>[names[i],v])));};
const norm=t=>t.normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,''),hom={a:'а',b:'в',c:'с',e:'е',h:'н',k:'к',m:'м',o:'о',p:'р',t:'т',x:'х',y:'у'},visual=t=>norm(t).replace(/[abcehkmoptxy]/g,c=>hom[c]),pairs=new Map(),cnt={};
function push(id,text,type,source){if(!id||!text)return;const k=id+'\0'+text;let r=pairs.get(k);if(!r){r={id,text,type,sources:[],key:norm(text),visual:visual(text)};pairs.set(k,r);}if(!r.sources.includes(source))r.sources.push(source);cnt[source]=(cnt[source]||0)+1;}
function old(r,s){push(r.id,r.text||r.question,r.type||'number',s);if(r.originalText)push(r.id,r.originalText,r.type,s+':alias');}
const ds=require(root+'/scripts/content.cjs').readDataset();
for(const r of ds.cards)old(r,'source.cards');for(const r of ds.questions)old(r,'source.questions');
for(const r of require(root+'/scripts/quality01-source.cjs').source().rows)old(r,'quip2–5');
const mod=require(root+'/scripts/quality01-build.cjs'),six=mod.output(require(root+'/scripts/quality01-source.cjs').source(),mod.loadInputs());for(const r of six.ledger)old(r,'v6.archive');for(const r of six.active)old(r,'v6.active');
for(const fi of ['ordinary-decisions','thematic-decisions'])for(const r of read('content/quality01/'+fi+'.json'))for(const t of ['before','after'])if(r[t])push(r.id,r[t],r.id.split('-')[0],'v6.'+fi+':alias');
for(const dir of ['expansion02','expansion021','expansion03'])for(const [id,t] of read('content/'+dir+'/reviewed-source.json').rows)push(id,t,'word',dir);
for(const r of read('content/editorial/dictionary-spelling-review.json'))for(let i=0;i<r.ids.length;i++)push(r.ids[i],r.texts[i],'word','spelling-review');
for(const [filename,source] of [['dictionary-word-review','legacy.review'],['dictionary-exact-rejections','legacy.exact-reject']])for(const [i,r] of read('content/editorial/'+filename+'.json').entries())push(r.id||source+'#'+(i+1),r.text,'word',source);
for(const [i,r] of tsv('content/expansion03/rejected-candidates.tsv').entries())push('ce03.reject#'+(i+1),r.word,'word','ce03.reject:'+r.kind);
for(const r of tsv('docs/ce031/ce031-removed-ids.tsv'))push(r.id,r.word,'word','ce031.remove');
const reach=JSON.parse(z.gunzipSync(fs.readFileSync(path.join(wd,'qa.v134.reachable.json.gz'))));
for(const r of reach)old(r,'v9.reachable');
for(const r of ds.cards)for(const e of r.meta?.examples||[])if(e.wordForm)push(r.id,e.wordForm,r.type,'sing.wordForm');
const live=new Map;for(const r of reach){const k=visual(r.text);if(!live.has(k))live.set(k,[]);live.get(k).push(r);}
const groups=[...live.entries()].filter(([k,a])=>a.length>1).map(([k,a])=>({key:k,rows:a,sameType:new Set(a.map(r=>r.type)).size===1}));
const v=[...pairs.values()],summary={entries:v.length,keys:new Set(v.map(r=>r.key)).size,visual:new Set(v.map(r=>r.visual)).size,reachable:reach.length,preexistingClusters:groups.length,sameType:groups.filter(g=>g.sameType).length,crossType:groups.filter(g=>!g.sameType).length,provenance:cnt,hyphenRegistry:read('content/quality01/reviewed-compounds.json').length};
fs.writeFileSync(path.join(wd,'qa.history.json.gz'),z.gzipSync(JSON.stringify(v)));fs.writeFileSync(path.join(wd,'qa.legacy-duplicate-clusters.json'),JSON.stringify(groups));fs.writeFileSync(path.join(wd,'qa.history-summary.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify(summary));
