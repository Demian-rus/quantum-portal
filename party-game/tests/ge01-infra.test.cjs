'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm'),crypto=require('node:crypto'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),repo=path.dirname(root),base='d50fc928dfdf97049f20751c6426778224236da5';
const {createSimulation}=require('../scripts/game-simulation.cjs'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const old=f=>cp.execFileSync('git',['show',base+':party-game/'+f],{cwd:repo,maxBuffer:30e6});
function fixture(t,gen,rows){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'quip-ge01-edition-'));t.after(()=>fs.rmSync(dir,{force:true,recursive:true}));
 const html=gen==='old'?old('index.html').toString():read('index.html').replace(/^\s*<script src="\.\/(?:catalog-persons-v5|editorial-release-v5|quality01-words|catalog-quality-v6|editorial-release-v6|catalog-expansion-v7|editorial-release-v7|collections-ui|legacy-word-members-v8|catalog-expansion-v8|editorial-release-v8|catalog-expansion-v9|editorial-release-v9|catalog-expansion-v10|editorial-release-v10|collections-v8-ui|neon-wizard)\.js\?v=[123456]" defer><\/script>\s*$/gm,'');fs.writeFileSync(path.join(dir,'index.html'),html);
 for(const [,name] of html.matchAll(/<script src="\.\/([^?"]+)\?/g)){
  if(gen==='old')fs.writeFileSync(path.join(dir,name),old(name));else if(!rows||name!=='catalog-delta-v4.js')fs.symlinkSync(path.join(root,name),path.join(dir,name));
 }
 if(rows){
  const digest=hash(JSON.stringify(['dca7f5797461ef5ca525ae67fae600d33ea8ee8207c8436510550fe81875e1f3',rows]));
  const categories={},counts={general:rows.length,animals:0,geography:0,science:0};for(const r of rows){categories[r[2]]=(categories[r[2]]||0)+1;if(r[2]in counts&&r[2]!=='general')counts[r[2]]++;}
  fs.writeFileSync(path.join(dir,'catalog-delta-v4.js'),'const QUIP_CATALOG_DELTA_V4='+JSON.stringify({digest,counts,categories,rows})+';');
 }
 return createSimulation(725,new Map(),dir);
}
const get=(h,s)=>JSON.parse(h.eval('JSON.stringify('+s+')'));
test('Immutable release payload: digest binds v3 parent, IDs/labels and counts match all active rows',()=>{
 const h=createSimulation(),d=get(h,'QUIP_CATALOG_DELTA_V4'),v3=get(h,'QUIP_CATALOG_DELTA'),e=get(h,'QUIP_EDITORIAL_EDITION_V2');
 assert.equal(d.digest,hash(JSON.stringify([v3.digest,d.rows])));
 const counts={general:0,...Object.fromEntries(e.themes.map(t=>[t,0]))},categories={},ids=new Set([...Object.keys(e.records),...v3.rows.map(r=>r[0])]);
 const norm=s=>s.normalize('NFKC').toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,'');
 const text=new Set([...get(h,'[...PARTY_CARDS,...QUIP_APPROX_QUESTIONS].map(r=>r.text||r.question)'),...v3.rows.map(r=>r[1]),'нашла коса на камень'].map(norm));
 for(const [id,title,category,levels,lang,answer] of d.rows){
  assert.match(id,/^(word|phrase|idiom|song|approx)-[0-9]+$/);assert(!ids.has(id),id);ids.add(id);assert(!text.has(norm(title)),title);text.add(norm(title));
  assert(e.categories.includes(category));assert.match(levels,/^[0-3]{4}0[0-3]{2}$/);assert(/[123]/.test(levels));
  counts.general++;if(e.themes.includes(category))counts[category]++;categories[category]=(categories[category]||0)+1;
  if(id.startsWith('song-'))assert(['ru','en'].includes(lang));if(id.startsWith('approx-'))assert(Number.isFinite(Number(answer))&&String(answer).trim()!=='',id);
 }
 assert.deepEqual(d.counts,counts);assert.deepEqual(d.categories,categories);
});
test('Published v3 vs v4: inherited order, unknown digest, frozen yesno, reachability, locale, numbers and exclusions',t=>{
 const rows=[['word-991001','ФИКСТУРА','science','1230010'],['song-991002','FIXTURE','music','0002000','en'],['approx-991003','Значение тестового нуля?','science','0000001','','0','определение','м']];
 const h=fixture(t,'new',rows),o=fixture(t,'old');
 for(const sim of [h,o])sim.eval("options.modes=['talk'];newGame(); var v3game={...game,contentPack:{...game.contentPack,edition:{id:'quip',version:3,digest:QUIP_CATALOG_DELTA.digest}}};");
 const prod=(h,g,mode,tier,method)=>get(h,'editorialPool('+g+','+JSON.stringify(mode)+','+JSON.stringify(tier)+','+JSON.stringify(method)+').map(x=>x.id)');
 assert.equal(h.eval('game.contentPack.edition.version'),4);
 for(const tier of ['easy','medium','hard'])for(const [mode,method] of [['talk',null],['mime',null],['draw',null],['sing',null],['yesno',null],['approx',null],['blitz',null],['secret','yesno'],['secret','mime']]){
  const oldIDs=prod(o,'game',mode,tier,method);assert.deepEqual(prod(h,'v3game',mode,tier,method),oldIDs,mode+' '+tier);
  if((method||mode)==='yesno')assert.deepEqual(prod(h,'game',mode,tier,method),oldIDs);
 }
 assert(prod(h,'game','talk','easy',null).includes('word-991001'));
 assert(prod(h,'game','secret','easy','mime').includes('word-991001')===false);
 assert(h.eval("editorialPool(game,'approx','easy').some(q=>q.id==='approx-991003'&&q.answer==='0'&&q.unit==='м')"));
 assert.equal(h.eval("editorialRecordForId(game,'song-991002')[4]"),'en');
 assert.equal(h.eval('editorialRecordForId(v3game,"song-991002")'),undefined);
 assert.equal(h.eval('editorialCategoryCounts(game.contentPack).total'),12722);
 assert.equal(h.eval('editorialCategoryCounts(v3game.contentPack).total'),12719);
 h.eval("game.contentPack.excluded=['science']");assert(!prod(h,'game','talk','easy',null).includes('word-991001'));
 h.eval("game.contentPack.edition.digest='0'.repeat(64)");assert.throws(()=>h.eval('validateEditorialGame(game)'));
});
test('All QUIP Playwright jobs pin supported Ubuntu and preserve historical browser versions',()=>{
 const dir=path.join(repo,'.github/workflows');let count=0;
 for(const f of fs.readdirSync(dir).filter(f=>/^quip-.*\.yml$/.test(f))){
  const s=fs.readFileSync(path.join(dir,f),'utf8');for(const job of s.split(/\n(?=  [\w-]+:\n    )/g)){
   if(!job.includes('npm install --no-save playwright-core@'))continue;count++;assert.match(job,/runs-on: ubuntu-24\.04\b/,f);
   assert.doesNotMatch(job,/npm install --no-save playwright-core@latest/);
  }
 }assert(count>=16);
});
test('Static worker has finite scope, bypasses non-bundle fetches and matches only its installed generation',async()=>{
 const baseURL='https://local.test/portal/party-game/sw.js',events={},opened=[],calls=[];
 const hasher=crypto.webcrypto,inventory=fs.readFileSync(path.join(root,'precache-v135.json'));
 cp.execFileSync(process.execPath,[path.join(root,'scripts/ge01-precache-integrity.cjs')]); // closure includes every source byte
 const byURL=new Map(),table=JSON.parse(inventory),inventoryURL=new URL('./precache-v135.json',baseURL).href;
 byURL.set(inventoryURL,()=>new Response(inventory));
 for(const [rel,digest] of Object.entries(table)){
  const filename=rel.split('?')[0];byURL.set(new URL(rel,baseURL).href,()=>new Response(fs.readFileSync(path.join(root,filename==='./'?'index.html':filename)),{headers:{'X-Quip-Verified-SHA256':digest}}));
 }
 const store={match:async url=>byURL.get(url)?.(),put:async()=>assert.fail('complete release requires no writes')};
 const ctx={URL,Request,Response,Headers,TextDecoder,crypto:hasher,caches:{open:async name=>{opened.push(name);return store;}},fetch:r=>{calls.push(r);return new Response('future bytes');},self:{registration:{update:async()=>{}},location:new URL(baseURL),addEventListener:(k,fn)=>events[k]=fn}};
 vm.createContext(ctx);vm.runInContext(read('sw.js'),ctx);
 function request(url,mode='cors',cache='default'){let result;events.fetch({request:{url:new URL(url,baseURL).href,method:'GET',mode,cache},waitUntil:()=>{},respondWith:p=>result=p});return result;}
 for(const r of ['./unrelated.json','../index.html','./style.css?not-in-release=1','https://other.test/x'])assert.equal(request(r),undefined,r);
 assert.equal(request('./unrelated.html','navigate'),undefined);assert.equal(request('./index.html','navigate','no-store'),undefined);
 assert.match(await (await request('./?installed=1','navigate')).text(),/data-quip-bundle="135"/);assert.equal(await (await request('./editorial-release-v4.js?v=1')).text(),read('editorial-release-v4.js'));
 assert.equal(opened.length,2);assert(opened.every(key=>key==='kvip-pwa-v135-20261230-content-expansion-04'));assert.equal(calls.length,0);
 byURL.delete(new URL('./editorial-release-v4.js?v=1',baseURL).href);
 assert.equal((await request('./editorial-release-v4.js?v=1')).status,503);
 assert.match(await (await request('./?damaged=1','navigate')).text(),/Сохранения не изменены/);
 assert.equal(calls.length,2);
});
test('GE01 shell normalizer restores actual v123 bytes and rejects adjacent edits',()=>{
 const {normalizeInfra,hunks}=require('./_contracts/ge01-infra/source-contract.cjs');
 for(const name of ['index.html','sw.js']){
  const s=require('./_contracts/quality01/source-contract.cjs').normalizeQuality(read(name)),before=old(name).toString();
  // Subsequent independent UI/engine changes are outside this source contract;
  // reconstruct just these precise infra hunks in the old file.
  const relevant=hunks.filter(h=>h.file===name);let sample=before;
  if(name==='index.html'){for(const h of relevant){const anchor=h.anchor;sample=sample.replace(anchor,()=>h.after+anchor);}}
  else {for(const h of relevant){sample=h.before?sample.replace(h.before,()=>h.after):sample.replace("'./editorial-release-v2.js?v=3'",a=>a+h.after);}}
  assert.equal(normalizeInfra(sample),before,name);
  for(const h of relevant){assert(s.includes(h.after),'current hunk '+name);assert.notEqual(normalizeInfra(sample.replace(h.after,()=>h.after+'/* extra */')),before);}
 }
});
