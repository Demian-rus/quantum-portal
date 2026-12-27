'use strict';
// Paired same-process samples, not handset benchmarks. JS heap is sampled at
// controlled states after GC; native compositor/GPU allocations are not measured.
const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),before='8d583808dc5601b326a13478006db14ef52ab4a8',version='8';
const table=new Map(),types={'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
function bytes(g,key){const cacheId=g+'/'+key;if(!table.has(cacheId))table.set(cacheId,g==='v126'?cp.execFileSync('git',['show',before+':party-game/'+key],{cwd:root,maxBuffer:40e6,stdio:['ignore','pipe','ignore']}):fs.readFileSync(path.join(root,key)));return table.get(cacheId);}
const {provisionProfiles}=require('./profile-fixtures.cjs');
(async()=>{const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),[,group,...rest]=u.pathname.split('/'),rel=rest.join('/')||'index.html';if(!['v126','v127'].includes(group)||rel.includes('..'))return res.writeHead(404).end();try{const b=bytes(group,rel);res.writeHead(200,{'Content-Type':types[path.extname(rel)]||'application/octet-stream','Cache-Control':'no-cache'}).end(b);}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const samples=[];let browser;
 try{browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox'],headless:true});
 const loads={};for(const g of ['v126','v127']){const inventory=JSON.parse(bytes(g,'precache-'+g+'.json')),files=[...new Set(Object.keys(inventory).map(k=>(k.split('?')[0].replace(/^\.\//,'')||'index.html'))),'precache-'+g+'.json','sw.js'];loads[g]=files.reduce((o,k)=>{const b=bytes(g,k);o.files++;o.uncompressed+=b.length;o.gzipIndependent+=zlib.gzipSync(b,{level:6}).length;return o;},{files:0,uncompressed:0,gzipIndependent:0});}
 for(const [g,source]of [['v126','standard'],['v127','standard'],['v127','holiday'],['v127','holiday'],['v127','standard'],['v126','standard']]){
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),p=await ctx.newPage(),cdp=await ctx.newCDPSession(p);
  try{const heap=async()=>{await cdp.send('HeapProfiler.collectGarbage');return (await cdp.send('Runtime.getHeapUsage')).usedSize;};
   await p.goto('http://127.0.0.1:'+server.address().port+'/'+g+'/');await p.evaluate(()=>QuipTeams.whenReady());await provisionProfiles(p);
   const idleHeapBytes=await heap();const timeClick=async selector=>{await p.evaluate(selector=>{window.captureNext=new Promise(resolve=>{const el=document.querySelector(selector);el.addEventListener('click',()=>{const t=performance.now();requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(performance.now()-t)));},{capture:true,once:true});});},selector);await p.locator(selector).click();return await p.evaluate(()=>captureNext);};
   const sourceMs=await timeClick('#new-game-menu'),settingsMs=await timeClick(source==='standard'?'#standard-game':'#new-year-game');await p.locator('[data-wizard-step="4"]').click();const startMs=await timeClick('#start-game');assert.equal(await p.evaluate(()=>activeScene),'game');const activeHeapBytes=await heap();
   const navigation=await p.evaluate(()=>{const q=performance.getEntriesByType('navigation')[0];return {domReadyMs:q.domContentLoadedEventEnd,loadMs:q.loadEventEnd};});let operations=null;
   if(g==='v127'){operations=await p.evaluate(()=>{
    const ms=(fn,n=1)=>{const a=[];for(let i=0;i<n;i++){const t=performance.now();fn(i);a.push(performance.now()-t);}a.sort((a,b)=>a-b);return{p50:a[a.length>>1],p95:a[Math.floor(a.length*.95)],max:a.at(-1),n};};
    const many=QuipExpansion08.packs.map(p=>p.id),pack=pinEditorialSelection(QuipExpansion08.compose(['cx-new-year','cx-kitchen','cx-actions'])),all=pinEditorialSelection(QuipExpansion08.compose(many));
    const dst={...game,contentPack:pack,promptTypes:['word']};const unionMs=ms(i=>getContentPack(QuipExpansion08.compose([...new Set([many[i%many.length],many[(i+2)%many.length],many[(i+5)%many.length]])])),40);
    const allCount=contentPackCount(all),pool=editorialPool(dst,'talk','easy'),blitz=editorialPool(dst,'blitz','easy'),state=startTaskHistory(freshTaskMemory());
    const nextCardMs=ms(()=>{const r=QuipExpansion08.select(pool,pack,state.history,state.memory);state.history=r.history;},100);
    const blitz3Ms=ms(()=>{const skip=[];for(let j=0;j<3;j++){const r=QuipExpansion08.select(blitz,pack,state.history,state.memory,skip);skip.push(r.record.text);state.history=r.history;}},40);
    const raw=JSON.stringify(game);const saveMs=ms(()=>persist(),12),restoreMs=ms(()=>restoreSession(),12);if(JSON.stringify(game)!==raw)throw Error('Restored game differs');
    return {unionMs,nextCardMs,blitz3Ms,saveMs,restoreMs,allCount};
   });const burn=async()=>p.evaluate(()=>{const all=QuipExpansion08.packs.map(p=>p.id);for(let n=0;n<100;n++){let id=n%all.length;const s=QuipExpansion08.compose([all[id],all[(id+3)%all.length],all[(id+5)%all.length]]);contentPackCount(s);}});await burn();const after100=await heap();await burn();operations.retainedHeapAfter100=after100;operations.retainedHeapAfter200=await heap();}
   samples.push({g,source,sourceMs,settingsMs,startMs,idleHeapBytes,activeHeapBytes,navigation,operations});
  }finally{await ctx.close();}
 }const out={method:'Chromium Linux headless, same browser, clean 390×844 contexts, 2 samples per route in mirrored order; input-to-second-rAF ms; retained JS heap after GC; per-file gzip at level 6 (estimate, not wire bytes).',browser:browser.version(),loads,samples};console.log(JSON.stringify(out,null,2));if(process.env.QUIP_EVIDENCE_DIR){fs.mkdirSync(process.env.QUIP_EVIDENCE_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.QUIP_EVIDENCE_DIR,'performance.json'),JSON.stringify(out,null,2));}
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
