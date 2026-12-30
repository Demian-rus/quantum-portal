'use strict';
// Run from repository root with Node and Playwright installed. No server: opens the
// exact standalone owner deliverable at file://, with network deliberately disabled.
// Browser binaries may be supplied by PLAYWRIGHT_BROWSERS_PATH/CHROME_BIN.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..');
const url=pathToFileURL(path.resolve(process.env.PC02_HTML||path.join(__dirname,'QUIP-Player-Cards-02-NEON.html'))).href;
const browsers=process.env.PLAYWRIGHT_BROWSERS_PATH||path.resolve(root,'../pw-browsers');
process.env.PLAYWRIGHT_BROWSERS_PATH=browsers;
const candidates=[path.resolve(root,'../pw-runtime/node_modules/playwright-core'),'playwright-core'];
let pw;for(const m of candidates){try{pw=require(m);break}catch{}}
assert(pw,'Playwright core unavailable');
const chrome=process.env.CHROME_BIN||path.join(browsers,'chromium_headless_shell-1187/chrome-linux/headless_shell');
const sizes=[[320,568],[390,844],[430,932],[844,390]];
const variants=['A','B','C'];
const report={file:url,engines:{},failures:[],externalRequests:[],pageErrors:[]};
const qaOutput=process.env.QA_EVIDENCE_DIR||null;
async function setup(browser,engine,width,height){
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,reducedMotion:'reduce',offline:engine!=='webkit'});
 await ctx.route(/^https?:\/\//,r=>{report.externalRequests.push(r.request().url());return r.abort()});
 const p=await ctx.newPage();p.setDefaultTimeout(4000);
 p.on('pageerror',err=>report.pageErrors.push({engine,width,height,error:String(err)}));
 await p.goto(url,{waitUntil:'domcontentloaded'});
 // WebKit's offline simulation blocks file:// navigation itself. Deny every HTTP(S)
 // route before navigation, then activate the engine's offline state after load.
 if(engine==='webkit')await ctx.setOffline(true);
 await p.waitForFunction(()=>window.PC02_DEMO&&window.PC02_DATA&&window.PC02_ICONS);
 assert(await p.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches));
 const fonts=await p.evaluate(async()=>{await document.fonts.ready;return [...document.fonts].map(f=>({family:f.family,weight:f.weight,status:f.status}));});
 if(!report.engines[engine].fontStates)report.engines[engine].fontStates=[];report.engines[engine].fontStates.push({w:width,h:height,fonts});
 return {ctx,p};
}
const get=p=>p.evaluate(()=>window.PC02_DEMO.get());
async function set(p,args){await p.evaluate(args=>window.PC02_DEMO.set(args),args);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))}
async function scale(p,factor){
 await p.evaluate(factor=>{
  document.getElementById('qa-pc02-scale')?.remove();
  document.querySelectorAll('[data-qa-font]').forEach(n=>n.removeAttribute('data-qa-font'));
  if(factor===1)return;
  // This is text-only scaling, not page zoom: measure each original computed
  // font size before applying any doubled styles to avoid recursive inflation.
  const nodes=Array.from(document.querySelectorAll('body *')).filter(n=>n instanceof HTMLElement&&n.getClientRects().length);
  const sizes=nodes.map(n=>parseFloat(getComputedStyle(n).fontSize));
  const style=document.createElement('style');style.id='qa-pc02-scale';document.head.append(style);
  style.textContent=nodes.map((n,i)=>{n.dataset.qaFont=i;return '[data-qa-font="'+i+'"]{font-size:'+(sizes[i]*factor)+'px!important}';}).join('\n');
 },factor);
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
}
async function geometry(p,ctx){
 return p.evaluate(ctx=>{
  const visible=n=>n instanceof HTMLElement&&n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden'&&getComputedStyle(n).display!=='none'&&n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0;
  const desc=n=>({tag:n.tagName,cls:n.className?.toString()?.slice(0,90),action:n.dataset.action,value:n.dataset.value,text:(n.innerText||n.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,60)});
  const controls=[...document.querySelectorAll('button,select,input,[role=button]')].filter(n=>visible(n)&&!n.closest('[inert]'));
  const dimensions=controls.map(n=>{const b=n.getBoundingClientRect();return {...desc(n),x:b.x,w:b.width,h:b.height,right:b.right}});
  const cards=[...document.querySelectorAll('.phone')].filter(visible).map(n=>({variant:n.dataset.variant,width:n.clientWidth,height:n.clientHeight,scrollWidth:n.scrollWidth,scrollHeight:n.scrollHeight,box:n.getBoundingClientRect().toJSON()}));
  const dialogs=[...document.querySelectorAll('[role=dialog],dialog[open]')].filter(visible).map(n=>({id:n.id,box:n.getBoundingClientRect().toJSON(),scrollWidth:n.scrollWidth,clientWidth:n.clientWidth}));
  const narrow=dimensions.filter(x=>x.w<43.5||x.h<43.5);
  const outside=dimensions.filter(x=>x.x<-1||x.right>innerWidth+1);
  const overflows=[...document.querySelectorAll('.phone, .phone *')].filter(n=>visible(n)&&n instanceof HTMLElement&&!n.classList.contains('sr-only')&&n.clientWidth>0&&n.scrollWidth>n.clientWidth+2&&['visible','clip','hidden'].includes(getComputedStyle(n).overflowX)&&!['SVG','PATH'].includes(n.tagName)).map(n=>({...desc(n),scroll:n.scrollWidth,client:n.clientWidth})).slice(0,25);
  return {...ctx,bodyWidth:document.documentElement.clientWidth,bodyScroll:document.documentElement.scrollWidth,cards,dialogs,controls:dimensions.length,narrow,outside,overflows};
 },ctx)
}
function recordGeometry(row,summary){
 summary.geometry.push(row);
 const bad=[];
 if(row.bodyScroll>row.bodyWidth+1)bad.push('document horizontal overflow');
 if(row.cards.some(x=>x.scrollWidth>x.width+1))bad.push('phone horizontal overflow');
 if(row.dialogs.some(x=>x.scrollWidth>x.clientWidth+1))bad.push('dialog horizontal overflow');
 if(row.outside.length)bad.push('controls outside viewport');
 if(row.narrow.length)bad.push('targets under 44px');
 if(row.overflows.length)bad.push('clipped/horizontal overflow in content');
 if(bad.length)report.failures.push({...row,reason:bad.join('; ')});
}
async function matrix(browser,engine,summary){
 for(const [w,h] of sizes){
  const {ctx,p}=await setup(browser,engine,w,h);
  try{
   for(const variant of variants)for(const factor of [1,2])for(const view of ['profile','gallery','detail']){
    await scale(p,1);
    // Detail is a central modal above the gallery, not a separate fake page.
    await set(p,{variant,compare:false,format:'duel',view:view==='detail'?'gallery':view,awardId:view==='detail'?'mime-20':null,filterGroup:'all',filterState:'all',sort:'catalog',tone:'calm',iconStyle:'auto'});
    await scale(p,factor);
    recordGeometry(await geometry(p,{engine,w,h,variant,factor,view}),summary);
   }
  }finally{await ctx.close();}
 }
}
const control=(p,action,value,scope=null)=>{
 const selector='[data-action="'+action+'"]'+(value===undefined?'':'[data-value="'+value+'"]');
 return (scope?scope.locator(selector+':visible'):p.locator(selector+':visible')).first();
};
async function press(p,a,v,s){const e=control(p,a,v,s);if(await e.count()===0)throw Error('Missing visible control '+a+' '+String(v));const tag=await e.evaluate(n=>n.tagName);if(tag==='SELECT')await e.selectOption(v);else await e.click();}
async function choose(p,a,v,s){const e=(s||p).locator('select[data-action="'+a+'"]:visible').first();if(await e.count())await e.selectOption(v);else await press(p,a,v,s)}
async function actionAssertions(p,summary){
 // Written in a separate context: matrix captures cannot conceal state failures.
 const check=async(name,fn)=>{try{await fn();summary.interactions.push({name,pass:true})}catch(e){summary.interactions.push({name,pass:false,error:String(e)});report.failures.push({engine:summary.engine,name,error:String(e)})}};
 const data=await p.evaluate(()=>({profiles:PC02_DATA.profiles.map(x=>({id:x.id,name:x.name,pins:x.pins,achievements:x.achievements})),awards:PC02_DATA.awards.map(x=>({id:x.id,group:x.group,rarity:x.rarity}))}));
 const ds=data.profiles.find(x=>x.name==='ДС');assert(ds);
 const newbie=data.profiles.find(x=>Object.values(x.achievements).every(a=>!a.unlocked));
 const complete=data.profiles.find(x=>Object.values(x.achievements).every(a=>a.unlocked));
 const earned=Object.entries(ds.achievements).filter(([,v])=>v.unlocked).map(([id])=>id);
 let fourth=earned.find(id=>!ds.pins.includes(id));
 assert(fourth,'DS must have a fourth unlocked unpinned award');
 const dialog=p.locator('[role=dialog]:visible,dialog[open]:visible').first();
 await check('mobile starts on DS, profile state and consistent variant switch',async()=>{
  const initial=await get(p);assert.equal(initial.profileId,ds.id);
  await press(p,'variant','B');assert.equal((await get(p)).variant,'B');
  await press(p,'format','team');assert.equal((await get(p)).format,'team');
  await press(p,'variant','C');const after=await get(p);assert.equal(after.variant,'C');assert.equal(after.profileId,ds.id);assert.equal(after.format,'team');
 });
 await check('gallery all 40 and filter/sort semantics',async()=>{
  await set(p,{profileId:ds.id,variant:'A',view:'gallery',format:'duel',filterGroup:'all',filterState:'all',sort:'catalog',awardId:null});
  const all=await p.locator('.phone:visible [data-action=award]:visible').evaluateAll(nodes=>[...new Set(nodes.map(x=>x.dataset.value))]);assert.equal(all.length,40,'not all 40 gallery awards');
  for(const group of ['duel','modes','team','tournament','all']){await choose(p,'filter-group',group);assert.equal((await get(p)).filterGroup,group);assert.equal(await p.locator('.phone:visible .gallery-grid [data-action=award]').count(),group==='all'?40:group==='duel'?20:10);}
  for(const state of ['open','locked','all']){await choose(p,'filter-state',state);assert.equal((await get(p)).filterState,state);assert.equal(await p.locator('.phone:visible .gallery-grid [data-action=award]').count(),state==='open'?earned.length:state==='locked'?40-earned.length:40);}
  for(const order of ['near','rarity','catalog']){await choose(p,'sort',order);assert.equal((await get(p)).sort,order);}
 });
 await check('dialog closes by Escape, keyboard focus returns',async()=>{
  await set(p,{profileId:ds.id,variant:'A',view:'profile',filterState:'all',filterGroup:'all',awardId:null});
  await choose(p,'view','gallery');
  await press(p,'award','mime-20');await dialog.waitFor();
  assert.equal((await get(p)).awardId,'mime-20');await p.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});assert.equal((await get(p)).awardId,null);
  assert(await p.evaluate(()=>document.activeElement?.dataset?.action==='award'&&document.activeElement.dataset.value==='mime-20'),'focus not returned to award');
 });
 await check('gallery last row reachable; closing modal restores filter/scroll/focus',async()=>{
  await set(p,{profileId:ds.id,variant:'A',view:'profile',awardId:null,filterGroup:'all',filterState:'all',sort:'catalog'});
  await choose(p,'view','gallery');const phone=p.locator('.phone:visible').first(),sc=phone.locator('.phone-scroll');
  const last=phone.locator('.gallery-grid [data-action=award]').last(),id=await last.getAttribute('data-value');await last.scrollIntoViewIfNeeded();
  const before=await sc.evaluate(n=>n.scrollTop);assert(before>0);await last.click();await dialog.waitFor();await p.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});const after=await sc.evaluate(n=>n.scrollTop);assert(Math.abs(before-after)<4,'scroll moved '+before+' → '+after);
  assert.equal((await get(p)).filterGroup,'all');assert.equal(await p.evaluate(()=>document.activeElement?.dataset?.value),id);
 });
 await check('backdrop and browser Back close detail',async()=>{
  await set(p,{profileId:ds.id,view:'profile',awardId:null});await choose(p,'view','gallery');
  await press(p,'award','mime-20');await dialog.waitFor();await p.goBack();await dialog.waitFor({state:'hidden'});assert.equal((await get(p)).awardId,null);
  await press(p,'award','mime-20');await dialog.waitFor();
  await p.locator('.phone:visible').first().scrollIntoViewIfNeeded();
  const b=await dialog.boundingBox(),back=await p.locator('.backdrop:visible').first().boundingBox();
  const candidate=[{x:back.x+3,y:back.y+3},{x:back.x+back.width-3,y:back.y+3},{x:back.x+3,y:back.y+back.height-3}];
  const target=candidate.find(t=>t.x>=0&&t.x<390&&t.y>=0&&t.y<844&&(t.x<b.x||t.x>b.x+b.width||t.y<b.y||t.y>b.y+b.height));assert(target,'no tappable backdrop position');await p.mouse.click(target.x,target.y);await dialog.waitFor({state:'hidden'});
 });
 await check('pin fourth cancel/replace, move and remove, title independent',async()=>{
  await set(p,{profileId:ds.id,view:'profile',awardId:null,filterGroup:'all',filterState:'all'});
  await choose(p,'view','gallery');const original=(await get(p)).pins;
  assert.deepEqual(original,ds.pins);
  await press(p,'award',fourth);await dialog.waitFor();await press(p,'pin',fourth);
  assert.equal((await get(p)).replacement,fourth);await press(p,'cancel-replacement');assert.deepEqual((await get(p)).pins,original);
  await press(p,'pin',fourth);await press(p,'choose-replacement',ds.pins[1]);
  assert.deepEqual((await get(p)).pins,[original[0],fourth,original[2]]);
  await press(p,'make-main',fourth);assert.deepEqual((await get(p)).pins,[fourth,original[0],original[2]]);
  await press(p,'close');await dialog.waitFor({state:'hidden'});
  await choose(p,'view','profile');await press(p,'edit-pins');await dialog.waitFor();
  await press(p,'move-down',fourth);assert.deepEqual((await get(p)).pins,[original[0],fourth,original[2]]);
  await press(p,'move-up',fourth);assert.deepEqual((await get(p)).pins,[fourth,original[0],original[2]]);
  await press(p,'close');await dialog.waitFor({state:'hidden'});
  const pinsBeforeTitle=(await get(p)).pins;
  await press(p,'title');await dialog.waitFor();await press(p,'choose-title',fourth);assert.equal((await get(p)).title,fourth);assert.deepEqual((await get(p)).pins,pinsBeforeTitle);
  await press(p,'close');await dialog.waitFor({state:'hidden'});
  await choose(p,'view','gallery');await press(p,'award',fourth);await press(p,'remove-pin',fourth);
  assert(!(await get(p)).pins.includes(fourth));assert.equal((await get(p)).title,fourth);
  await press(p,'close');await dialog.waitFor({state:'hidden'});
 });
 await check('profile switch and same-name identities, empty/full data',async()=>{
  assert(newbie&&complete);await set(p,{awardId:null,profileId:ds.id});await choose(p,'view','gallery');await choose(p,'view','profile');
  for(const q of [newbie,complete,ds]){
   await press(p,'players');await dialog.waitFor();await press(p,'profile',q.id);await dialog.waitFor({state:'hidden'});
   assert.equal((await get(p)).profileId,q.id);
  }
  const duplicates=data.profiles.filter(q=>data.profiles.some(x=>x.id!==q.id&&x.name===q.name));
  assert(duplicates.length>=2);
  for(const q of duplicates.slice(0,2)){await press(p,'players');await dialog.waitFor();await press(p,'profile',q.id);await dialog.waitFor({state:'hidden'});assert.equal((await get(p)).profileId,q.id)}
 });
 await check('icons: 40 IDs / 52 drawings, tone/styling independent',async()=>{
  const totals=await p.evaluate(()=>({awards:PC02_DATA.awards.length,icons:Object.values(PC02_ICONS).reduce((a,b)=>a+Object.keys(b).length,0)}));assert.deepEqual(totals,{awards:40,icons:52});
  await set(p,{profileId:ds.id,awardId:null});await choose(p,'view','icons');assert.equal(await p.locator('.icon-lab .icon-pair').count(),18);assert.equal(await p.locator('.icon-lab .lab-grid .badge').count(),40);
  await choose(p,'style','A');
  const signature=locator=>locator.evaluate(n=>n.innerHTML.replace(/pc[0-9]+-/g,''));
  const iconA=await signature(p.locator('[data-action=lab-award][data-value="mime-20|A"] .tiny svg')),iconB=await signature(p.locator('[data-action=lab-award][data-value="mime-20|B"] .tiny svg'));
  assert.notEqual(iconA,iconB,'B is not distinct from A');
  await press(p,'lab-award','mime-20|B');await dialog.waitFor();assert.equal((await get(p)).labStyle,'B');assert.equal((await get(p)).iconStyle,'A');
  assert.equal(await signature(dialog.locator('.detail-illustration svg').first()),iconB,'enlargement must show clicked B, not global A');
  assert.equal(await dialog.locator('.detail-illustration .locked-icon').count(),0,'icon lab should show full-color artwork even for locked awards');
  await press(p,'close');await dialog.waitFor({state:'hidden'});await choose(p,'tone','playful');assert.equal((await get(p)).tone,'playful');
  await choose(p,'style','B');assert.equal((await get(p)).iconStyle,'B');
 });
 await check('after-result celebration action and reduced motion',async()=>{
  await set(p,{profileId:ds.id,view:'profile',awardId:null});await press(p,'celebrate');
  assert(await p.getByText('Открыто 3 достижения',{exact:false}).first().isVisible());
 });
}
async function run(engine){
 const summary={engine,geometry:[],interactions:[],version:null};report.engines[engine]=summary;
 let browser;
 try{
  browser=await pw[engine].launch({headless:true,...(engine==='chromium'?{executablePath:chrome,args:['--no-sandbox','--disable-dev-shm-usage']}:{}),env:{...process.env,XDG_CACHE_HOME:process.env.XDG_CACHE_HOME||'/tmp/pc02-font-cache'}});
  summary.version=browser.version();
  if(!process.env.QA_INTERACTIONS_ONLY)await matrix(browser,engine,summary);
  if(!process.env.QA_MATRIX_ONLY){
   const {ctx,p}=await setup(browser,engine,390,844);try{await actionAssertions(p,summary)}finally{await ctx.close()}
  }
 }catch(e){summary.error=String(e);report.failures.push({engine,error:String(e)})}
 finally{await browser?.close()}
}
(async()=>{
 for(const engine of (process.env.QA_ENGINE||'chromium,webkit').split(','))await run(engine);
 for(const [engine,s] of Object.entries(report.engines))console.log(JSON.stringify({engine,version:s.version,geometry:s.geometry.length,geometryFailed:report.failures.filter(f=>f.engine===engine&&f.view).length,interactionPass:s.interactions.filter(x=>x.pass).length,interactionTotal:s.interactions.length,error:s.error}));
 console.log(JSON.stringify({external:report.externalRequests.length,errors:report.pageErrors.length,failures:report.failures.length}));
 if(qaOutput){fs.mkdirSync(qaOutput,{recursive:true});fs.writeFileSync(path.join(qaOutput,'browser-report.json'),JSON.stringify(report,null,2))}
 else for(const f of report.failures.slice(0,20))console.error(JSON.stringify(f));
 if(report.failures.length||report.externalRequests.length||report.pageErrors.length)process.exitCode=1;
})().catch(err=>{console.error(err);process.exitCode=1})
