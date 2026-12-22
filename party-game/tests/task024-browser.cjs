'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),{chromium}=require('playwright-core');
const F=require('./task024-fixtures.cjs'),{historicalRuntimeFiles}=require('./profile-fixtures.cjs');
const BASE='c4220005d43e2a86d448466617698b2ed069455a',URL=process.env.QUIP_TEST_URL||'http://127.0.0.1:8765/party-game/',folder='artifacts/quip-task024';
const devices=[[320,568],[360,640],[390,844],[412,915],[844,390]],measurements=[];
const same=(a,b,label,tolerance=2)=>{for(const k of ['x','y','w','h'])assert.ok(Math.abs(a[k]-b[k])<=tolerance,label+' '+k+' '+JSON.stringify({a,b}));};
const overlap=(a,b)=>a.x<b.right-.5&&a.right>b.x+.5&&a.y<b.bottom-.5&&a.bottom>b.y+.5;
function fits(g){
 assert.ok(g.document.w<=g.viewport.w+1&&g.document.h<=g.viewport.h+1,'Document overflow '+JSON.stringify(g));
 for(const b of [g.card,...g.ratings,...g.decisions])assert.ok(b.x>=0&&b.right<=g.viewport.w+1&&b.y>=0&&b.bottom<=g.viewport.h+1,'Offscreen '+JSON.stringify(g));
 for(const b of [...g.ratings,...g.decisions])assert.ok(b.w>=43.9&&b.h>=43.9,'Touch target');
 for(const b of [g.timer,...g.ratings].filter(Boolean)){
  assert.ok(!overlap(b,g.card),'Timer/rating intersects card');
  const gap=g.viewport.w>g.viewport.h?g.card.x-b.right:g.card.y-b.bottom;assert.ok(gap>=11.9,'Header/card gap '+JSON.stringify({gap,g}));
 }
 if(g.timeText)assert.ok(g.timeText.w<=g.timer.w*.84,'Clock text must fit inside the ring '+JSON.stringify(g));
 if(g.timer&&g.ratings.length===2)assert.ok(g.timer.x-g.ratings[0].right>=11.9&&g.ratings[1].x-g.timer.right>=11.9,'Rating/ring gutter must be at least 12px');
 if(g.condition){
  assert.ok(g.condition.y-g.card.bottom>=11.9,'Condition must be below card '+JSON.stringify(g));
  assert.ok(g.copy.y>=g.conditionRegion.y-1&&g.copy.bottom<=g.conditionRegion.bottom+1,'Ordinary condition clipped '+JSON.stringify(g));
  assert.ok(!g.regionScroll.scrollable,'Ordinary condition scrolls '+JSON.stringify(g));
  for(const b of g.decisions)assert.ok(b.y-g.condition.bottom>=11.9,'Condition touches decisions '+JSON.stringify(g));
 }
 assert.ok(g.cardScroll.scroll<=g.cardScroll.client+1&&g.cardScroll.scrollWidth<=g.cardScroll.width+1,'Prompt overflow '+JSON.stringify(g));
 assert.ok(g.word.y>=g.card.y-1&&g.word.bottom<=g.card.bottom+1,'Prompt clipped');
}
(async()=>{
 fs.rmSync(folder,{recursive:true,force:true});fs.mkdirSync(folder,{recursive:true});const git=a=>execFileSync('git',a,{cwd:path.resolve(__dirname,'../..'),maxBuffer:12e6});
 const files=historicalRuntimeFiles(git,BASE,['index.html','style.css','sw.js']),oldFiles=new Map(files.map(n=>[n,git(['show',BASE+':party-game/'+n])]));
 // Pin the exact-raster harness to Playwright's matching Chromium revision.
 // Android performance/functional suites retain the runner's native Chrome.
 // Identical glyph geometry produced ten different antialias pixels at 390px
 // after a different selector warmed Skia's fractional glyph cache (b52125f).
 // Snap font positions in BOTH pages; retain the byte-exact screenshot gate.
 // https://playwright.dev/docs/api/class-browsertype#browser-type-launch-option-executable-path
 const browser=await chromium.launch({executablePath:chromium.executablePath(),headless:true,args:['--no-sandbox','--disable-font-subpixel-positioning','--disable-gpu','--disable-partial-raster','--deterministic-mode','--disable-threaded-animation','--disable-threaded-scrolling','--run-all-compositor-stages-before-draw','--font-render-hinting=none','--num-raster-threads=1','--disable-lcd-text','--force-color-profile=srgb']});
 console.log('TASK024 exact raster environment',JSON.stringify({playwright:require('playwright-core/package.json').version,chromium:browser.version()}));
 try{for(const[w,h]of devices){
  const contexts=[];try{
   const old=await browser.newContext({viewport:{width:w,height:h},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});contexts.push(old);const before=await old.newPage();
   await before.route('**/party-game/**',async route=>{const name=new globalThis.URL(route.request().url()).pathname.split('/party-game/')[1]||'index.html';if(!oldFiles.has(name))return route.continue();return route.fulfill({body:oldFiles.get(name),contentType:name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html'});});
   await F.setup(before,URL);
   const ctx=await browser.newContext({viewport:{width:w,height:h},hasTouch:true,reducedMotion:'reduce'});contexts.push(ctx);const after=await ctx.newPage(),errors=[];after.on('pageerror',e=>errors.push(e.message));await F.setup(after,URL);
   // Isolate Approx from every unrelated scene and glyph cache. Before/after
   // each get a fresh native renderer; their FIRST visible scene is Approx.
   // Keep a full, byte-exact first screenshot gate on every viewport.
   const approxBrowsers=[],approxPages=[],approxImages=[];
   try{
    for(const version of ['before','after']){
     const isolated=await chromium.launch({executablePath:chromium.executablePath(),headless:true,args:['--no-sandbox','--disable-font-subpixel-positioning','--disable-gpu','--disable-partial-raster','--deterministic-mode','--disable-threaded-animation','--disable-threaded-scrolling','--run-all-compositor-stages-before-draw','--font-render-hinting=none','--num-raster-threads=1','--disable-lcd-text','--force-color-profile=srgb']});approxBrowsers.push(isolated);
     const context=await isolated.newContext({viewport:{width:w,height:h},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'}),page=await context.newPage();approxPages.push(page);
     await page.route('**/party-game/**',route=>{const name=new globalThis.URL(route.request().url()).pathname.split('/party-game/')[1]||'index.html',source=version==='before'?oldFiles.get(name):name==='index.html'?fs.readFileSync(path.join(__dirname,'../index.html')):null;
      if(!source)return route.continue();const body=name==='index.html'?source.toString().replace('<head>','<head><style id="approx-first-paint">html{visibility:hidden!important}</style>'):source;return route.fulfill({body,contentType:name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html'});});
     await F.setup(page,URL);
     // Both comparisons enter the same fixture before revealing the page.
     await page.evaluate(()=>{Math.random=()=>0;Object.assign(options,{modes:['approx'],dice:false,difficulty:'easy'});newGame();game.dice=false;roll();const q=QUIP_APPROX_QUESTIONS.find(q=>q.id==='approx-0007');if(!q)throw Error('Missing published question fixture');game.current.question={...q};game.current.word=q.question;game.current.cardId=q.id;render();stopTicking()});
     // Resolve web fonts and layout while hidden to avoid caching fallback glyphs.
     await page.evaluate(async()=>{await Promise.all([...document.fonts].map(face=>face.load()));await document.fonts.ready;});
     await F.settled(page);
     await page.locator('#approx-first-paint').evaluate(n=>n.remove());await F.settled(page);
     // Animation.finished resolves before its final composited frame. The
     // 412px failure captured an incomplete scene (same-page repeat differed).
     // Present the settled scene before the FIRST screenshot; never retry a
     // failed pixel comparison or relax its all-pixel assertion.
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(resolve,0)))));
     // A hidden scene may not send a compositor frame until it becomes visible.
     // Wait one complete 450ms scene-enter interval and flush the visible layout.
     await page.waitForTimeout(500);
     await F.settled(page);
     approxImages.push(await page.screenshot({path:folder+'/'+w+'-approx-'+version+'.png',animations:'disabled'}));
    }
    if(!approxImages[0].equals(approxImages[1])){
     const evidence=[];
     for(const [i,page]of approxPages.entries()){
      const state=await page.evaluate(()=>({fonts:[...document.fonts].map(f=>({family:f.family,weight:f.weight,status:f.status})),fontStatus:document.fonts.status,nodes:[...document.querySelectorAll('.match-team-meta,.match-team-meta small,.match-team-label,.mode-name,.play-title,.approx-question')].map(n=>{const s=getComputedStyle(n);return{text:n.textContent,rect:JSON.parse(JSON.stringify(n.getBoundingClientRect())),font:s.font,spacing:s.letterSpacing,transform:s.transform,opacity:s.opacity};})}));
      const repeated=await page.screenshot({path:folder+'/'+w+'-approx-'+(i?'after':'before')+'-repeat.png',animations:'disabled'});evidence.push({version:i?'after':'before',...state,samePageRepeatExact:approxImages[i].equals(repeated)});
     }
     fs.writeFileSync(folder+'/'+w+'-approx-paint.json',JSON.stringify({width:w,height:h,playwright:require('playwright-core/package.json').version,evidence},null,2));
    }
    assert.ok(approxImages[0].equals(approxImages[1]),'Approx pixels changed '+w);
   }finally{for(const isolated of approxBrowsers)await isolated.close();}
   const longest=await after.evaluate(()=>PARTY_CARDS.filter(r=>['word','phrase','idiom'].includes(r.type)).sort((a,b)=>b.text.length-a.text.length)[0].text);
   for(const s of [...F.scenarios,{id:'longest',mode:'talk',modifier:null,word:longest}]){
    const baseline={},candidate={};await F.fixture(before,s);await F.fixture(after,s);
    for(const name of ['task','opened','countdown','play','hidden','revealed']){
     await F.phase(before,name);await F.phase(after,name);baseline[name]=await F.geometry(before);candidate[name]=await F.geometry(after);fits(candidate[name]);
     if((name==='task'||name==='play')&&((w===320||w===390)&&['sing','secret'].includes(s.id)||w===390||w===844&&s.id==='secret'))for(const [version,page]of [['before',before],['after',after]])await page.screenshot({path:folder+'/'+w+'-'+s.id+'-'+name+'-'+version+'.png',animations:'disabled'});
     same(candidate[name].card,candidate.task.card,s.id+' fixed card '+w+' '+name,0.05);
     same(candidate[name].bottom,candidate.task.bottom,s.id+' fixed decisions track '+w+' '+name,0.05);
     same(candidate[name].top,candidate.task.top,s.id+' shared header '+w+' '+name,0.05);
     if(candidate[name].decisions.length)candidate[name].decisions.forEach((b,i)=>same(b,baseline[name].decisions[i],'v87 bottom anchor '+s.id+' '+w,0.05));
     if(name!=='task')assert.equal(await after.locator('.round-top .mode-symbol').count(),0,'Large icon must be replaced after reveal');
    }
    if(w<h)assert.ok(candidate.task.card.y<baseline.task.card.y-20,'Card must move upwards from v87');
    measurements.push({width:w,height:h,scenario:s.id,before:baseline,after:candidate});
   }
   // Every displayed V2 condition fits at the smallest portrait, without scroll.
   if(w===320){const ids=await after.evaluate(()=>QUIP_MODIFIERS_V2.map(r=>r.id));for(const modifier of ids){await F.fixture(after,{mode:'mime',modifier});await F.phase(after,'play');fits(await F.geometry(after));}}
   if(w===320){
    const style=await after.addStyleTag({content:'.scene--game{padding-top:32px!important;padding-bottom:28px!important}'});
    await F.fixture(after,F.scenarios[2]);const anchor=(await F.geometry(after)).card;
    for(const name of ['task','countdown','play']){await F.phase(after,name);const g=await F.geometry(after);fits(g);same(g.card,anchor,'Additional safe area '+name,.05);}await style.evaluate(el=>el.remove());
   }
   if(w===320||w===390){
    await F.fixture(after,F.scenarios[1]);const anchor=(await F.geometry(after)).card;
    const sizes=await after.evaluate(()=>({word:parseFloat(getComputedStyle(document.querySelector('.challenge-word')).fontSize),condition:parseFloat(getComputedStyle(document.querySelector('.round-condition')).fontSize)}));
    const style=await after.addStyleTag({content:'.stable-round .challenge-word{font-size:'+sizes.word*1.2+'px!important}.stable-round .round-condition{font-size:'+sizes.condition*1.2+'px!important}'});
    for(const name of ['task','opened','play']){await F.phase(after,name);const g=await F.geometry(after);fits(g);same(g.card,anchor,'120% prompt/condition text '+name,.05);}await style.evaluate(el=>el.remove());
   }
   assert.deepEqual(errors,[]);console.log('TASK024 geometry PASS',w,h,'0px phase shift / v87 bottom anchors / condition below card / Approx exact pixels');
  }finally{for(const ctx of contexts)await ctx.close();}
 }}finally{await browser.close();fs.writeFileSync(folder+'/geometry.json',JSON.stringify(measurements,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1});
