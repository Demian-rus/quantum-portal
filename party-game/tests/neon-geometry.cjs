'use strict';
// Real rendered geometry; no fixture CSS, no edited game state, no mock controls.
// First serve repository root, then: CHROME_BIN=… node party-game/tests/neon-geometry.cjs
const { chromium }=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const URL=process.env.QUIP_TEST_URL||'http://127.0.0.1:8765/party-game/';
const out=process.env.QUIP_GEOMETRY_DIR||'artifacts/neon-geometry';
const sizes=[[320,568],[360,740],[360,800],[375,812],[390,844],[393,873],[412,915],[430,932],[768,1024],[844,390]];
const delta=a=>Math.max(...a)-Math.min(...a),round=a=>Math.round(a*100)/100;
async function settle(p){await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})}
async function measure(p){return p.evaluate(()=>{
  const q=(s,e=document)=>e.querySelector(s),qq=(s,e=document)=>Array.from(e.querySelectorAll(s));
  const box=e=>{const r=e.getBoundingClientRect();return ['x','y','width','height','right','bottom'].reduce((o,k)=>(o[k]=r[k],o),{})};
  const sc=q('#wizard-scroll'),ft=q('#scene-wizard > .wizard-footer'),page=q('.wizard-page',sc),src=qq('#wizard-catalog .game-type-choice'),themes=qq('#theme-list [data-theme]');
  const shown=e=>e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
  const points=(a,typ)=>a.filter(shown).map(e=>{const r=box(e),title=box(q('strong',e)),icon=box(q(typ==='source'?'.choice-number':'.collection-icon',e));let edge=q(typ==='source'?'.choice-next':'.mix-check',e);return {id:e.id||e.dataset.theme,rect:r,titleOffset:title.x-r.x,iconOffset:icon.x-r.x,artWidth:icon.width,edgeInset:edge?r.right-box(edge).right:null};});
  return {screen:{width:innerWidth,height:innerHeight},wizard:box(q('#scene-wizard')),page:box(page),scroll:box(sc),scrollWidth:sc.scrollWidth,clientWidth:sc.clientWidth,footer:box(ft),outerWidth:document.documentElement.scrollWidth,sources:points(src,'source'),themes:points(themes,'theme'),targets:qq('.wizard-header button,.wizard-steps button,.wizard-footer button,.qn-search button,#collection-search',q('#scene-wizard')).filter(shown).map(e=>({label:e.id||e.getAttribute('aria-label')||e.textContent.trim(),...box(e)}))};
})}
function eq(a,name){assert(delta(a)<=1.01,`${name} differs ${round(delta(a))}px`)}
function shell(m,name){assert(m.outerWidth<=m.screen.width+1,`${name}: page overflows width`);assert(m.scrollWidth<=m.clientWidth+1,`${name}: wizard scroller overflows width`);assert(m.scroll.bottom<=m.footer.y+1&&m.footer.bottom<=m.screen.height+1,`${name}: scroll/CTA outside visible area`);for(const t of m.targets)assert(t.width>=43.99&&t.height>=43.99,`${name}: ${t.label} target ${round(t.width)}×${round(t.height)} below 44`);}
function compareGroup(rows,name){for(const k of ['titleOffset','iconOffset','artWidth','edgeInset']){const values=rows.map(v=>v[k]).filter(Number.isFinite);if(values.length)eq(values,name+' '+k)}eq(rows.map(v=>v.rect.width),name+' widths')}
(async()=>{fs.mkdirSync(out,{recursive:true});const metrics=[],errors=[];const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});try{
 for(const [width,height]of sizes){const size=width+'×'+height,c=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'}),p=await c.newPage();p.setDefaultTimeout(7500);let result={size};metrics.push(result);try{
  await p.goto(URL);await p.evaluate(()=>QuipTeams.whenReady());await p.locator('#new-game-menu').click();await settle(p);
  const m=result.source=await measure(p);shell(m,size+' source');assert.equal(m.sources.length,3);compareGroup(m.sources,size+' source');eq(m.sources.map(v=>v.rect.height),size+' equal source heights');for(const r of m.sources){assert(r.artWidth>=47.99,size+' source illustration collapsed');assert(r.rect.y>=m.scroll.y-1&&r.rect.bottom<=m.scroll.bottom+1,`${size} source ${r.id} y${round(r.rect.y)}–${round(r.rect.bottom)}, scroll ${round(m.scroll.y)}–${round(m.scroll.bottom)}`)}
  await p.locator('#thematic-game').click();await p.locator('#collection-search').waitFor();await settle(p);const cat=result.library=await measure(p);shell(cat,size+' catalog');const rows=cat.themes.filter(v=>v.edgeInset!=null);assert(rows.length>=38,size+' actual real collections');compareGroup(rows,size+' equivalent catalog cards');if(width>height){assert(rows[0].rect.y>=cat.scroll.y-1&&rows[0].rect.bottom<=cat.footer.y+1,'landscape hides the first full catalog row');}
  const tile=p.locator('#theme-list [data-theme="cx-new-year"]');await tile.scrollIntoViewIfNeeded();await settle(p);const before=await tile.boundingBox();await tile.click();await settle(p);const selected=await tile.boundingBox();assert.equal(await tile.getAttribute('aria-pressed'),'true');for(const k of ['x','y','width','height'])assert(Math.abs(before[k]-selected[k])<=1,`${size}: selection moved ${k} by ${round(selected[k]-before[k])}`); result.choiceMotion=Object.fromEntries(Object.keys(before).map(k=>[k,round(selected[k]-before[k])]));
  const last=p.locator('#theme-list [data-theme]:enabled').last();await last.scrollIntoViewIfNeeded();await settle(p);const tail=await last.boundingBox(),dock=await p.locator('.wizard-footer').boundingBox(),scroll=await p.locator('#wizard-scroll').boundingBox();assert(tail.y>=scroll.y-1&&tail.y+tail.height<=dock.y+1,`${size}: last available collection unreachable above sticky footer`);
  if(width===390){const inp=p.locator('#collection-search');await inp.focus();await inp.fill('Кухня');await p.setViewportSize({width:390,height:490});await settle(p);const reduced=result.shortViewport=await measure(p);shell(reduced,'keyboard-sized viewport');assert.equal(await inp.inputValue(),'Кухня');await p.setViewportSize({width:844,height:390});await settle(p);shell(await measure(p),'rotation');assert.equal(await inp.inputValue(),'Кухня');await p.setViewportSize({width,height});await settle(p);await inp.fill('');const same=p.locator('#theme-list [data-theme="cx-new-year"]');assert.equal(await same.getAttribute('aria-pressed'),'true','selection lost across viewport changes');
   // Chromium's device-emulated notch and home indicator, not a physical phone.
   const dev=await c.newCDPSession(p);await dev.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:21,left:0,bottom:29,right:0}});await settle(p);
   const safe=await p.evaluate(()=>{const w=document.getElementById('scene-wizard'),f=w.querySelector('.wizard-footer');return {top:parseFloat(getComputedStyle(w).paddingTop),bottom:parseFloat(getComputedStyle(f).paddingBottom),ctaBottom:document.getElementById('wizard-next').getBoundingClientRect().bottom,viewport:visualViewport.height}});result.safe=safe;assert(safe.top>=21&&safe.bottom>=29&&safe.ctaBottom+29<=safe.viewport+1,'simulated top notch/bottom home indicator not respected: '+JSON.stringify(safe));
   await dev.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:0,left:0,bottom:0,right:0}});await dev.detach(); }
  if(process.env.QUIP_GEOMETRY_SHOTS==='1')await p.screenshot({path:path.join(out,'pass-'+width+'x'+height+'.png')});
 }catch(e){result.error=e.message;errors.push(size+': '+e.message);try{await p.screenshot({path:path.join(out,'fail-'+width+'x'+height+'.png')})}catch{}}finally{await c.close()}}
  // Installed fullscreen can temporarily lose visible viewport height when
  // Android exposes system bars. Test both a normal reveal and reveals crossing
  // the wizard's compact/landscape (including modal-sheet) breakpoints. Actual
  // rotation and a focused text keyboard must still reflow the wizard normally.
  for(const [width,height,barsHeight]of [[390,844,770],[390,720,646],[844,512,438]]){
   const size=`fullscreen ${width}×${height}→${barsHeight}`,c=await b.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'}),p=await c.newPage(),result={size};metrics.push(result);
   try{
    await p.addInitScript(()=>{const original=window.matchMedia.bind(window);window.matchMedia=query=>query==='(display-mode: fullscreen)'?{matches:true}:original(query)});
    await p.goto(URL);await p.evaluate(()=>QuipTeams.whenReady());await p.locator('#new-game-menu').click();await p.locator('#thematic-game').click();await p.locator('#collection-search').waitFor();await settle(p);
    const withSheet=width===844;if(withSheet){await p.locator('#mix-quick').click();await p.locator('#mix-preset-sheet').waitFor();await settle(p);}
    const snapshot=async()=>({...(await measure(p)),sheet:withSheet?await p.locator('#mix-preset-sheet').boundingBox():null});
    const full=result.full=await snapshot();await p.setViewportSize({width,height:barsHeight});await settle(p);const bars=result.bars=await snapshot();
    for(const key of ['wizard','scroll','footer'])for(const dim of ['x','y','width','height','bottom'])assert(Math.abs(full[key][dim]-bars[key][dim])<=1,`${size}: bars moved ${key}.${dim}`);
    if(withSheet)for(const dim of ['x','y','width','height'])assert(Math.abs(full.sheet[dim]-bars.sheet[dim])<=1,`${size}: bars moved sheet.${dim}`);
    if(height===844){const inp=p.locator('#collection-search');await inp.focus();await inp.fill('Кухня');await p.setViewportSize({width,height:490});await settle(p);shell(await measure(p),size+' keyboard');assert.equal(await inp.inputValue(),'Кухня');await inp.blur();await p.setViewportSize({width,height});await settle(p);assert(Math.abs((await measure(p)).wizard.height-height)<=1,size+' failed to restore locked canvas');await p.setViewportSize({width:844,height:390});await settle(p);shell(await measure(p),size+' rotation');}
   }catch(e){result.error=e.message;errors.push(size+': '+e.message)}finally{await c.close()}
  }
}finally{await b.close();fs.writeFileSync(path.join(out,'metrics.json'),JSON.stringify(metrics,null,2));}if(errors.length){for(const x of errors)console.error(x);throw Error(`${errors.length} viewport(s) failed`)}console.log(`NEON geometry passed: ${sizes.length} viewports; 3 equal visible source cards, same catalog rails, ≥44px controls, zero selection drift within 1px, reachable last row, keyboard-sized viewport, rotation, 3 fullscreen bar reveals.`);})().catch(err=>{console.error(err.message);process.exitCode=1});
