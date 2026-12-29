'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..'),p=path.join(root,'party-game/content/expansion03'),docs=path.join(root,'party-game/docs/ce031');
// Tree of the frozen, independently verified CE03 control point 21233c0.
const oldTree='e3d8a4095b6fa03ea6967a54bcaacb0ec86bf4fd';
const old=f=>cp.execFileSync('git',['show',oldTree+':party-game/content/expansion03/'+f],{cwd:root,encoding:'utf8',maxBuffer:20e6});
const json=f=>JSON.parse(fs.readFileSync(path.join(p,f),'utf8'));
function tsv(s){const lines=s.trimEnd().split('\n'),keys=lines.shift().split('\t');return lines.filter(Boolean).map(line=>{const fields=line.split('\t');assert.equal(fields.length,keys.length,'malformed TSV row');return Object.fromEntries(keys.map((k,i)=>[k,fields[i]]))})}
const text=(dir,f)=>fs.readFileSync(path.join(dir,f),'utf8'),fold=s=>String(s).normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,'');
test('CE03.1 reviews every original ID, retains identity, only removes candidate IDs',()=>{
 const o=JSON.parse(old('reviewed-source.json')),n=json('reviewed-source.json'),before=new Map(o.rows.map(r=>[r[0],r])),after=new Map(n.rows.map(r=>[r[0],r]));assert.equal(before.size,2330);assert.equal(n.parent,o.parent);assert.deepEqual(n.groups,o.groups);assert(after.size>0&&after.size<=before.size);
 const coverage=tsv(text(docs,'ce031-review-coverage.tsv')),removed=tsv(text(docs,'ce031-removed-ids.tsv')),rd=new Set(removed.map(r=>r.id));assert.equal(coverage.length,before.size);assert.equal(new Set(coverage.map(r=>r.id)).size,before.size);assert.equal(rd.size,before.size-after.size);
 for(const row of coverage){const b=before.get(row.id);assert(b,row.id);assert.equal(row.word,b[1]);assert(row.reason.trim());assert(['keep','drop'].includes(row.decision));if(row.decision==='drop'){assert(rd.has(row.id));assert(!after.has(row.id))}else{const a=after.get(row.id);assert(a);assert.deepEqual(a.slice(0,3),b.slice(0,3));assert.equal(a[3],row.levels);assert.equal(a[4],row.secret==='true')}}
});
test('CE03.1 previous 521 easy gestures each have a separate blind attempt; retained easy matches first answer',()=>{
 const o=JSON.parse(old('reviewed-source.json')),n=json('reviewed-source.json'),initial=new Map(o.rows.filter(r=>r[3][1]==='1').map(r=>[r[0],r[1]])),final=new Map(n.rows.map(r=>[r[0],r]));assert.equal(initial.size,521);const blind=tsv(text(docs,'ce031-blind-gestures.tsv'));assert.equal(blind.length,521);assert.equal(new Set(blind.map(r=>r.id)).size,521);
 for(const r of blind){assert.equal(initial.get(r.id),r.word);assert(r.scene.trim());assert(r.first.trim());assert(r.reason.trim());assert.equal(r.original_mime,'1');const a=final.get(r.id);if(a&&a[3][1]==='1')assert.equal(fold(r.first),fold(r.word),'unverified easy gesture '+r.id)}
 for(const a of n.rows)if(a[3][1]==='1')assert(initial.has(a[0]),'new easy gesture without blind evidence '+a[0]);
});
test('CE03.1 all 78 prior-ID candidate theme links accounted for; previous approved v8 remains unchanged',()=>{
 const o=tsv(old('existing-theme-links.tsv')),n=tsv(text(p,'existing-theme-links.tsv')),k=r=>r.id+'|'+r.theme,prev=new Set(o.map(k)),retained=new Set(n.map(k));assert.equal(prev.size,78);assert.equal(n.length,retained.size);for(const r of n)assert(prev.has(k(r)));const removed=tsv(text(docs,'ce031-changes.tsv')).filter(r=>r.field==='Связь прежнего ID');assert.equal(removed.length,prev.size-retained.size);for(const r of removed)assert(prev.has(r.id+'|'+r.before)&&!retained.has(r.id+'|'+r.before));
 const old8=JSON.parse(fs.readFileSync(path.join(root,'party-game/content/expansion021/reviewed-source.json'),'utf8')),v9=json('reviewed-source.json');for(const c of old8.collections){const a=v9.collections.find(x=>x.id===c.id);assert(a);assert.deepEqual(a.ids.slice(0,c.ids.length),c.ids)}
});
