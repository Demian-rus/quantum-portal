'use strict';
// Pixel equality is a comparison of the two production documents, not of two
// independently initialized font rasterizers. Same-origin opener holds one
// renderer alive; each navigation still loads fresh HTML/JS and fresh storage.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto'),F=require('./task024-fixtures.cjs');
const {execFileSync}=require('node:child_process'),{historicalRuntimeFiles}=require('./profile-fixtures.cjs');
const paint=page=>page.evaluate(()=>({
 fonts:[...document.fonts].map(f=>({family:f.family,weight:f.weight,status:f.status})),fontStatus:document.fonts.status,
 nodes:[...document.querySelectorAll('.match-team-meta,.match-team-meta small,.match-team-label,.mode-name,.play-title,.approx-question')].map(n=>{
  const s=getComputedStyle(n);return{text:n.textContent,rect:n.getBoundingClientRect().toJSON(),font:s.font,spacing:s.letterSpacing,transform:s.transform,opacity:s.opacity};
 })
}));
async function installHistoricalFonts(ctx,fontResponses=new Map(),routeErrors=[],isCandidate=()=>false){
  // The baseline really used these versioned remote font responses. The exact
  // response CSS and WOFF2 bytes are retained as immutable local provenance.
  // Serve those bytes at their ORIGINAL URLs in the historical document only.
  // The candidate independently loads the same bytes via its own production
  // local stylesheet. This removes CDN drift and preserves the byte-exact PNG
  // gate (including the positive baseline repeat and deliberate 1px regression).
  const fontCSS=fs.readFileSync(path.join(__dirname,'fixtures/task024-google-fonts.css'));
  const fontSource=require('./fixtures/task024-google-fonts.json');
  assert.equal(createHash('sha256').update(fontCSS).digest('hex'),fontSource.css,'Historical CSS source checksum');
  const fontAssets=new Map(Object.entries(fontSource.originalFonts).map(([url,{path:rel,sha256}])=>{
   const body=fs.readFileSync(path.join(__dirname,'..',rel));
   assert.equal(createHash('sha256').update(body).digest('hex'),sha256,'Historical font source checksum '+url);
   return [url,body];
  }));
  const fontCssURL='https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Unbounded:wght@500;600;700;800;900&display=swap';
  await ctx.route(/^https:\/\/fonts\.(?:googleapis|gstatic)\.com\//,async r=>{
   try{
    assert(!isCandidate(),'Candidate must not load a legacy font from the Internet');
    const key=r.request().url();
    if(!fontResponses.has(key)){
      const body=key===fontCssURL?fontCSS:fontAssets.get(key);assert(body,'Unknown historical font URL '+key);
      fontResponses.set(key,{body,contentType:key===fontCssURL?'text/css':'font/woff2',headers:{'access-control-allow-origin':'*'}});
    }
    await r.fulfill(fontResponses.get(key));
   }catch(e){routeErrors.push(String(e));await r.abort();}
  });
}
async function compareApprox({browser,w,h,url,oldFiles,folder}){
 const ctx=await browser.newContext({viewport:{width:w,height:h},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 const images=[],evidence=[],fontResponses=new Map(),routeErrors=[];
 const base129='c29fb97c70b7a842199e60563cf61a6290c452a6',git=a=>execFileSync('git',a,{cwd:path.resolve(__dirname,'../..'),maxBuffer:30e6});
 const v129Files=new Map(historicalRuntimeFiles(git,base129,['index.html','style.css','sw.js']).map(n=>[n,git(['show',base129+':party-game/'+n])]));
 try{
  const anchorURL=new URL('/__task024_raster_anchor__',url).href,origin=new URL(url).origin;
  await ctx.route(anchorURL,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Raster process anchor</title>'}));
  // A URL denotes one response for this comparison. The production stylesheets
  // still choose the fonts. An absent/failed font must not silently use fallback.
  let version='';
  await installHistoricalFonts(ctx,fontResponses,routeErrors,()=>version!=='before'&&version!=='before-control');
  const anchor=await ctx.newPage();await anchor.goto(anchorURL);
  const popup=anchor.waitForEvent('popup');await anchor.evaluate(url=>window.open(url,'task024_raster')!==null,anchorURL);const page=await popup;
  await page.waitForLoadState();await page.bringToFront();
  const cdp=await ctx.newCDPSession(page),keeper=await ctx.newCDPSession(anchor);
  const isolate=(await keeper.send('Runtime.getIsolateId')).id;
  await page.route('**/party-game/**',r=>{
   const name=new URL(r.request().url()).pathname.split('/party-game/')[1]||'index.html';
   const source=version==='after'?(name==='index.html'?fs.readFileSync(path.join(__dirname,'../index.html')):null):version==='before'||version==='before-control'?oldFiles.get(name):v129Files.get(name);
   if(!source)return r.continue();
   const body=name==='index.html'?source.toString().replace('<head>','<head><style id="approx-first-paint">html{visibility:hidden!important}</style>'):source;
   return r.fulfill({body,contentType:name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html'});
  });
  const snap=label=>page.screenshot({path:path.join(folder,w+'-approx-'+label+'.png'),animations:'disabled'});
  for(version of ['before','v129-control','before-control','approved-reference','after','approved-reference-control']){
   // Unload the previous game before resetting all state, including pending
   // pagehide writes. Only these disposable localhost test origins are cleared.
   await page.goto(anchorURL);await cdp.send('Storage.clearDataForOrigin',{origin,storageTypes:'all'});
   assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
   const script=page.waitForResponse(r=>new URL(r.url()).pathname===new URL('./app.js',url).pathname);
   const [,loaded]=await Promise.all([F.setup(page,url),script]);
   const actual=await loaded.body(),expected=version==='after'?fs.readFileSync(path.join(__dirname,'../app.js')):version==='before'||version==='before-control'?oldFiles.get('app.js'):v129Files.get('app.js');
   assert.ok(actual.equals(expected),'Wrong app.js executed in '+version);
   const appSHA256=createHash('sha256').update(actual).digest('hex');
   assert.equal((await cdp.send('Runtime.getIsolateId')).id,isolate,'Approx documents must share one renderer isolate');
   assert.equal(await page.evaluate(()=>window.opener.document.title),'Raster process anchor');
   await page.evaluate(()=>{Math.random=()=>0;Object.assign(options,{modes:['approx'],dice:false,difficulty:'easy'});newGame();if(game.modifierSelectionVersion===3){game.modifierSelectionVersion=2;game.modifierCatalogVersion=2;delete game.modifierSettings;}game.dice=false;roll();
    const q=QUIP_APPROX_QUESTIONS.find(q=>q.id==='approx-0007');if(!q)throw Error('Missing published question fixture');
    game.current.question={...q};game.current.word=q.question;game.current.cardId=q.id;render();stopTicking();});
   await page.evaluate(async()=>{await Promise.all([...document.fonts].map(f=>f.load()));await document.fonts.ready;});
   assert.deepEqual(routeErrors,[]);
   assert.ok(await page.evaluate(()=>['Manrope','Unbounded'].every(n=>[...document.fonts].some(f=>f.family===n&&f.status==='loaded'))),'Required production fonts not loaded');
   if(version.startsWith('approved-reference'))await page.addStyleTag({content:fs.readFileSync(path.join(__dirname,'fixtures/modifier-cards-approved.css'),'utf8')});
   await F.settled(page);await page.locator('#approx-first-paint').evaluate(n=>n.remove());await F.settled(page);
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,0)))));
   await page.waitForTimeout(500);await F.settled(page);
   const screenshot=await snap(version);images.push(screenshot);
   const repeated=await snap(version+'-repeat');
   evidence.push({version,isolate,appSHA256,...await paint(page),samePageRepeatExact:screenshot.equals(repeated)});
   if(version==='after'){
    // A real, reversible 1 CSS pixel regression MUST fail the same PNG gate.
    const q=page.locator('.approx-question'),bounds=()=>q.boundingBox(),before=await bounds();
    const mutation=await page.addStyleTag({content:'.approx-question{transform:translateX(1px)!important}'});
    await F.settled(page);const shifted=await bounds();assert.equal(shifted.x,before.x+1);assert.equal(shifted.y,before.y);
    assert.ok(!screenshot.equals(await snap('negative-1px')),'Exact raster gate accepted 1px movement');
    await mutation.evaluate(n=>n.remove());await F.settled(page);assert.ok(screenshot.equals(await snap('restored')),'Removing 1px shift must restore exact pixels');
   }
  }
  for(const entry of evidence)assert.ok(entry.samePageRepeatExact,'Same-document repeat changed: '+w+' '+entry.version);
  assert.ok(images[0].equals(images[2]),'Historical Approx control not repeatable '+w);
  assert.ok(images[0].equals(images[1])&&images[1].equals(images[2]),'Historical v87→v129 Approx exact pixels '+w);
  assert.ok(images[3].equals(images[5]),'Approved reference not repeatable '+w);
  assert.ok(images[3].equals(images[4])&&images[4].equals(images[5]),'Approx pixels changed beyond approved NEON presentation '+w);
 }finally{
  fs.writeFileSync(path.join(folder,w+'-approx-paint.json'),JSON.stringify({width:w,height:h,playwright:require('playwright-core/package.json').version,evidence,fontURLs:[...fontResponses.keys()].sort(),routeErrors},null,2));
  await ctx.close();
 }
}
module.exports={compareApprox,installHistoricalFonts};
