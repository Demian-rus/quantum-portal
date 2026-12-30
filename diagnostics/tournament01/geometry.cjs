'use strict';
// Measured on the real active scene; never rerender the approved mock to obtain
// a screen. WebKit/Chromium rerun the same started tournament under rotation.
const assert=require('node:assert/strict');
const dims=[[320,568],[360,740],[390,844],[430,932],[844,390],[1120,760]];
async function scale(page,factor){
 await page.evaluate(()=>{
  document.getElementById('qa-tournament-text-size')?.remove();
  document.querySelectorAll('[data-qa-font-id]').forEach(n=>n.removeAttribute('data-qa-font-id'));
 });
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 if(factor===1)return;
 await page.evaluate(f=>{
  const style=document.createElement('style');style.id='qa-tournament-text-size';document.head.append(style);
  // Playwright's WebKit GTK doesn't expose an OS text-zoom preference; inflate
  // only authored font-size after recording each element's unscaled computed value.
  const nodes=Array.from(document.querySelectorAll('body *')).filter(n=>n instanceof HTMLElement&&n.getClientRects().length);
  const sizes=nodes.map(n=>parseFloat(getComputedStyle(n).fontSize));style.textContent=nodes.map((n,i)=>{n.dataset.qaFontId=i;return '[data-qa-font-id="'+i+'"]{font-size:'+(sizes[i]*f)+'px!important}';}).join('\n');
 },factor);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
}
async function scan(page,label,log){
 const rows=[];for(const [width,height]of dims){await page.setViewportSize({width,height});for(const factor of [1,2]){
  await scale(page,factor);const entry=await page.evaluate(()=>{
   const root=[...document.querySelectorAll('section.scene')].find(n=>n.getClientRects().length&&!n.hidden);
   const scoped=(root.id==='scene-wizard'?'#tournament-players button,.wizard-formats button,#wizard-next,#wizard-back':root.id==='scene-game'?'#exit-game,#play-content button':'#scene-tournament button,#scene-tournament summary');
   const targets=[...root.querySelectorAll(scoped)].filter(e=>e.getClientRects().length&&!e.closest('[inert]')).map(e=>{const box=e.getBoundingClientRect();return {text:e.getAttribute('aria-label')||e.innerText,id:e.id,width:Math.round(box.width*10)/10,height:Math.round(box.height*10)/10,left:Math.round(box.left),right:Math.round(box.right),top:Math.round(box.top)};});
   const box=root.getBoundingClientRect(),scroll=root.querySelector('.qt-scroll')||root.querySelector('.wizard-body');
   const over=[...root.querySelectorAll('h1,h2,.qt-pairs,.qt-slot,.qt-pair-list,.qt-subhead,.qt-table,.qt-footer,.qt-title,.qt-score,.qt-caption,.qt-starter,.qt-detail')].filter(e=>e.getClientRects().length&&e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>({tag:e.tagName,cls:e.className,text:e.textContent.slice(0,100),extra:e.scrollWidth-e.clientWidth}));
   return {scene:root.id,doc:document.documentElement.scrollWidth,body:document.body.scrollWidth,view:innerWidth,viewportHeight:innerHeight,rootWidth:box.width,targets,over,clipped:scroll&&scroll.scrollWidth>scroll.clientWidth+2?scroll.scrollWidth-scroll.clientWidth:0};
  });
  const errors=[];if(entry.doc>width+1||entry.body>width+1||entry.rootWidth>width+1||entry.over.length||entry.clipped)errors.push('horizontal-overflow');
  if(entry.targets.filter(t=>!t.text.trim()||t.width<43.9||t.height<43.9).length)errors.push('target');
  rows.push({label,width,height,factor,errors,...entry});
 }}await scale(page,1);await page.setViewportSize({width:390,height:844});log.geometry??=[];log.geometry.push(...rows);return rows;
}
module.exports={scan,scale,dims};
