'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),cp=require('child_process'),zlib=require('zlib'),{performance}=require('perf_hooks'),{chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..'),base='77b7157484a5bc156f6c75e4d095037d1defd297',cache=new Map();
const types={'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.woff':'font/woff'};
function bytes(g,f){let key=g+'/'+f;if(!cache.has(key))cache.set(key,g==='v127'?cp.execFileSync('git',['show',base+':party-game/'+f],{cwd:path.dirname(root),maxBuffer:40e6}):fs.readFileSync(path.join(root,f)));return cache.get(key);}
const samples=[],server=http.createServer((req,res)=>{let u=new URL(req.url,'http://127.0.0.1'),[_,g,...r]=u.pathname.split('/'),f=r.join('/')||'index.html';if(!['v127','v128'].includes(g)||f.includes('..'))return res.writeHead(404).end();try{res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');res.end(bytes(g,f))}catch{res.writeHead(404).end('not found')}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
 const sizes={};for(const g of ['v127','v128']){const inv=JSON.parse(bytes(g,'precache-'+g+'.json')),files=[...new Set(Object.keys(inv).map(k=>(k.split('?')[0].replace(/^\.\//,'')||'index.html'))),'precache-'+g+'.json','sw.js'],data=files.map(f=>bytes(g,f));sizes[g]={files:files.length,raw:data.reduce((a,b)=>a+b.length,0),gzip:data.reduce((a,b)=>a+zlib.gzipSync(b,{level:6}).length,0)}}
 for(const [g,cpu] of [['v127',1],['v128',1],['v128',1],['v127',1],['v127',4],['v128',4]]){
  const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),p=await c.newPage();p.setDefaultTimeout(7500);await c.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());const cdp=await c.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu});const pending=[];
  const measure=async(fn)=>{let t=performance.now();await fn();return +(performance.now()-t).toFixed(1)};
  const raf=()=>p.evaluate(()=>Promise.race([new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),new Promise(r=>setTimeout(r,200))]));
  const heap=async()=>{await cdp.send('HeapProfiler.collectGarbage');return (await cdp.send('Runtime.getHeapUsage')).usedSize};
  try{
   let ms={};ms.load=await measure(async()=>{await p.goto('http://127.0.0.1:'+server.address().port+'/'+g+'/',{waitUntil:'domcontentloaded'});await p.evaluate(()=>QuipTeams.whenReady());});
   const idle=await heap();ms.wizard=await measure(async()=>{await p.locator('#new-game-menu').click();await p.locator('#thematic-game').waitFor();await raf()});
   ms.catalog=await measure(async()=>{await p.locator('#thematic-game').click();await p.locator('#collection-search').waitFor();await raf()});
   let values=[];for(let i=0;i<6;i++)values.push(await measure(async()=>{await p.locator('[data-theme="cx-new-year"]').click();await raf()}));
   ms.selectMedian=values.sort((a,b)=>a-b)[3];ms.selectMax=values.at(-1);
   ms.scroll=await p.evaluate(async()=>{const el=document.querySelector('#wizard-scroll'),dts=[];let last=performance.now();for(let i=0;i<12;i++){el.scrollTop=Math.min(el.scrollHeight,i*100);await Promise.race([new Promise(r=>requestAnimationFrame(r)),new Promise(r=>setTimeout(r,200))]);let now=performance.now();dts.push(now-last);last=now;}el.scrollTop=0;dts.sort((a,b)=>a-b);return {median:dts[6],max:dts.at(-1)}});
   const active=await heap();samples.push({g,cpu,ms,idle,active});console.log(JSON.stringify(samples.at(-1)));
  }finally{await c.close()}
 }
 let result={browser:b.version(),sizes,samples,method:'Paired cloud Chromium headless, two runs per version at CPU×1, one at CPU×4, external network blocked; click wall-clock incl Playwright+two RAF (200ms diagnostic cap); CPU/JS heap only, not hardware GPU or physical phone.'};if(process.env.QUIP_EVIDENCE_DIR){fs.mkdirSync(process.env.QUIP_EVIDENCE_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.QUIP_EVIDENCE_DIR,'performance.json'),JSON.stringify(result,null,2));}console.log(JSON.stringify(sizes));
 }finally{await b.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
