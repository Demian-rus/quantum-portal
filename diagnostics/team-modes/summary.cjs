'use strict';
// Regression on the shipped wizard, real controls and bundled Cyrillic font.
// Font-size-only 200% emulates accessible text size in both engines; it is not
// an assertion about a physical iPhone's OS zoom. Test evidence is not shipped.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {browser,server}=require('../tournament01/browser.cjs');
const {scale}=require('../tournament01/geometry.cjs');
const {provisionProfiles}=require('../../party-game/tests/profile-fixtures.cjs');
const {provisionTeamProfiles,chooseTeamProfiles}=require('../../party-game/tests/team-profile-fixtures.cjs');
const output=process.env.QA_EVIDENCE||path.join(os.tmpdir(),'quip-team-mode-summary');
const dims=[[320,568],[390,844],[430,932],[844,390]];
const names=['Саша','Ирина','Вера','Лев'];
const labels={talk:'Слова',mime:'Жесты',draw:'Нарисуй',sing:'Напой',yesno:'Данетки',secret:'Секретка',blitz:'Блиц',approx:'Примерно'};
const all=Object.keys(labels),formats=['duel','teams','tournament'];
async function readyFonts(p){await p.evaluate(async()=>{await document.fonts.load('520 12px "Quip Manrope"','Секретка Примерно Нарисуй');await document.fonts.ready;});}
async function waitFrames(p){await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
async function capture(p,name){await p.screenshot({path:path.join(output,name+'.png'),scale:'css',animations:'disabled'});}
async function click(p,s){await p.locator(s+':visible').first().click();}
async function startWizard(p,format){
 await p.evaluate(()=>QuipTeams.whenReady());
 await provisionTeamProfiles(p,names);await provisionProfiles(p);
 await click(p,'#new-game-menu');await click(p,'#standard-game');
 await click(p,'#wizard-format-'+format);
 if(format==='duel')await click(p,'#award-policy-choices [data-value=guesser]');
 if(format==='teams')await chooseTeamProfiles(p,[names.slice(0,2),names.slice(2)]);
 if(format==='tournament')for(let i=0;i<4;i++){
  await click(p,'#tournament-players [data-tournament-slot="'+i+'"]');
  await p.locator('#profile-backdrop [data-profile-id]').filter({hasText:names[i]}).first().click();
 }
 await click(p,'[data-wizard-step="3"]');await click(p,'#wizard-mode-settings');
}
async function modesInUI(p){return p.locator('#mode-toggles input[type=checkbox]').evaluateAll(nodes=>nodes.filter(n=>!n.closest('[hidden]')&&n.getClientRects().length).map(n=>n.value));}
async function verifyNoNumericFocus(p,format){
 const r=await p.evaluate(()=>{
  const row=document.querySelector('[data-wizard-rule="approx"]');
  const input=document.querySelector('#mode-toggles input[value="approx"]');
  const focusable=[];for(const node of row?.querySelectorAll('input,button,summary,a[href],[tabindex]')||[]){node.focus();if(document.activeElement===node)focusable.push(node.tagName);}
  if(input)input.focus();
  return {focusable,rowVisible:!!row?.getClientRects().length,inputVisible:!!input?.getClientRects().length,focal:!!input&&document.activeElement===input};
 });
 assert.deepEqual(r,{focusable:[],rowVisible:false,inputVisible:false,focal:false},format+': unavailable number mode remains in focus or rules');
}
async function scrollSummary(p){
 await p.evaluate(()=>{
  const n=document.querySelector('.qn-mode-summary .qn-mode:last-child');
  if(n)n.scrollIntoView({block:'end',inline:'nearest',behavior:'instant'});
 });await waitFrames(p);
}
async function measure(p){
 return p.evaluate(()=>{
  const rect=n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
  const dd=document.querySelector('.qn-mode-summary>dd'),scroll=document.getElementById('wizard-scroll'),cta=document.getElementById('start-game');
  const cells=Array.from(dd.querySelectorAll('.qn-mode')).map(n=>{
   const t=n.querySelector('span'),im=n.querySelector('img'),range=document.createRange();range.selectNodeContents(t);
   return {text:t.textContent,cell:rect(n),icon:rect(im),lines:Array.from(range.getClientRects()).map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height})),font:parseFloat(getComputedStyle(t).fontSize),fontFamily:getComputedStyle(t).fontFamily,imageLoaded:im.complete&&im.naturalWidth>0};
  });
  const rowTops=[];for(const c of cells){const i=rowTops.findIndex(x=>Math.abs(x.top-c.cell.top)<=1);if(i<0)rowTops.push({top:c.cell.top,count:1});else rowTops[i].count++;}
  return {cells,rows:rowTops.map(r=>r.count),dd:rect(dd),cta:rect(cta),ctaEnabled:!cta.disabled,footer:rect(cta.closest('.wizard-footer')),scroll:rect(scroll),scrollWidth:scroll.scrollWidth,clientWidth:scroll.clientWidth,scrollTop:scroll.scrollTop,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,viewportWidth:innerWidth,viewportHeight:innerHeight,fontReady:document.fonts.status==='loaded',fontLocal:document.fonts.check('520 12px "Quip Manrope"','Секретка'),};
 });
}
function verify(r,expected,width,height,factor,format,baselineFonts){
 const tag=`${format} ${expected.length} @${width}×${height} ${factor*100}%`;
 assert.equal(r.cells.length,expected.length,tag+' count');assert.deepEqual(r.cells.map(c=>c.text),expected.map(x=>labels[x]),tag+' captions/order');
 assert(r.fontReady&&r.fontLocal,tag+' bundled font unavailable '+JSON.stringify({ready:r.fontReady,local:r.fontLocal}));
 assert(r.documentWidth<=width+1&&r.bodyWidth<=width+1&&r.scrollWidth<=r.clientWidth+1,tag+' horizontal overflow');
 assert(r.ctaEnabled,tag+' inaccessible launch button (disabled)');
 assert(r.cta.left>=-1&&r.cta.right<=width+1&&r.cta.top>=-1&&r.cta.bottom<=height+1&&r.cta.height>=43.9,tag+' launch button outside viewport');
 const tol=1.25;
 for(const c of r.cells){
  assert(c.imageLoaded,tag+' icon missing '+c.text);
  assert(c.lines.length===1,tag+' label split '+JSON.stringify(c));const l=c.lines[0];
  assert(l.left>=c.cell.left-tol&&l.right<=c.cell.right+tol&&l.left>=r.dd.left-tol&&l.right<=r.dd.right+tol,tag+' caption clipped '+JSON.stringify(c));
  assert(Math.abs((l.left+l.right-c.icon.left-c.icon.right)/2)<=tol,tag+' label not centered under its icon '+c.text);
  assert(c.cell.left>=r.dd.left-tol&&c.cell.right<=r.dd.right+tol,tag+' mode cell overflows summary');
  assert(c.fontFamily.includes('Quip Manrope'),tag+' wrong font');
  if(factor===1)baselineFonts[c.text]=c.font;else assert(Math.abs(c.font-baselineFonts[c.text]*factor)<=0.2,tag+' text was squeezed');
 }
 for(let i=0;i<r.cells.length;i++)for(let j=i+1;j<r.cells.length;j++){
  const a=r.cells[i].cell,b=r.cells[j].cell,la=r.cells[i].lines[0],lb=r.cells[j].lines[0];
  const overlap=(x,y)=>x.left<y.right-.5&&x.right>y.left+.5&&x.top<y.bottom-.5&&x.bottom>y.top+.5;
  assert(!overlap(a,b)&&!overlap(la,lb),tag+' mode cells or labels overlap');
 }
 const last=r.cells.at(-1),line=last.lines[0];
 assert(last.icon.top>=r.scroll.top-tol&&line.bottom<=r.scroll.bottom+tol&&line.bottom<=r.footer.top+tol,tag+' last row covered; '+JSON.stringify({last,scroll:r.scroll,footer:r.footer}));
 if(width===390&&factor===1&&expected.length>=7)assert.deepEqual(r.rows,[4,expected.length-4],tag+' expected 4+3 / 4+4');
}
async function run(b,url,engine,format){
 const ctx=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'}),p=await ctx.newPage(),result={engine,format,states:[],errors:[]};
 p.setDefaultTimeout(15000);p.on('pageerror',e=>result.errors.push(String(e)));
 try{
  await p.goto(url);await startWizard(p,format);
  const expected=format==='duel'?all.slice():all.filter(id=>id!=='approx');
  assert.deepEqual(await modesInUI(p),expected,format+' available mode controls');
  if(format!=='duel')await verifyNoNumericFocus(p,format);
  for(const id of expected){const i=p.locator('#mode-toggles input[value="'+id+'"]');if(!await i.isChecked())await i.locator('..').click();}
  await p.evaluate(()=>{document.getElementById('wizard-scroll').scrollTop=0;});await readyFonts(p);await waitFrames(p);
  await capture(p,`${engine}-${format}-rules`);
  for(const fullCount=expected.length;expected.length>0;){
   assert.deepEqual(await p.evaluate(()=>options.modes),expected,'mode controls must write actual settings');
   await click(p,'#wizard-rules-done');
   if(expected.length===fullCount||expected.length===1&&format==='duel'){
    await p.evaluate(()=>document.getElementById('wizard-mode-count').parentElement.scrollIntoView({block:'start',inline:'nearest',behavior:'instant'}));await waitFrames(p);
    await capture(p,engine+'-'+format+'-active-'+expected.length);
   }
   await click(p,'[data-wizard-step="4"]');
   await p.locator('.qn-mode-summary .qn-mode').first().waitFor();await readyFonts(p);await waitFrames(p);
   for(const [w,h] of dims){
    const base={};await p.setViewportSize({width:w,height:h});
    for(const factor of [1,2]){
     await scale(p,factor);await readyFonts(p);await scrollSummary(p);
     const row=await measure(p);verify(row,expected,w,h,factor,format,base);
     result.states.push({width:w,height:h,factor,count:expected.length,rows:row.rows,labels:row.cells.map(c=>c.text),font:row.cells[0].font,maxLineWidth:Math.max(...row.cells.map(c=>c.lines[0].width)),lastLineBottom:row.cells.at(-1).lines[0].bottom,scrollBottom:row.scroll.bottom,footerTop:row.footer.top});
     if(expected.length===1&&format==='duel'&&w===390&&factor===1){await p.evaluate(()=>document.getElementById('wizard-scroll').scrollTop=0);await waitFrames(p);await capture(p,engine+'-'+format+'-summary-approx-only');}
     if(expected.length===fullCount&&w===390){
      await capture(p,`${engine}-${format}-summary-${factor*100}-scrolled`);
      if(factor===1){await p.evaluate(()=>document.getElementById('wizard-scroll').scrollTop=0);await waitFrames(p);await capture(p,`${engine}-${format}-summary`);}
     }
    }
    await scale(p,1);
   }
   if(expected.length===1)break;
   await p.setViewportSize({width:390,height:844});
   await click(p,'[data-wizard-step="3"]');await click(p,'#wizard-mode-settings');
   // Keep the longest caption through the single-mode case to stress its fit
   // and keep «Примерно» as the actual sole duel choice.
   const keep=format==='duel'?'approx':'secret',id=expected.find(x=>x!==keep);
   await p.locator('#mode-toggles input[value="'+id+'"]').locator('..').click();expected.splice(expected.indexOf(id),1);
  }
  assert.deepEqual(result.errors,[]);
  result.pass=true;return result;
 }catch(e){result.failure=e.stack;await capture(p,engine+'-'+format+'-failure').catch(()=>{});throw e;}
 finally{fs.writeFileSync(path.join(output,engine+'-'+format+'.json'),JSON.stringify(result,null,2));await ctx.close();}
}
if(require.main===module)(async()=>{
 fs.mkdirSync(output,{recursive:true});const s=await server();let count=0;
 try{for(const engine of (process.env.QA_ENGINES||'chromium,webkit').split(',')){
  const b=await browser(engine);try{for(const format of (process.env.QA_FORMATS||formats.join(',')).split(',')){
   const result=await run(b,s.url,engine,format);count+=result.states.length;console.log(engine,format,result.states.length,'geometry cases PASS');
  }}finally{await b.close();}
 }}finally{await s.close();}console.log('Total measured summary states:',count);
})().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run,measure,verify};
