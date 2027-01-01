'use strict';
// Pass-and-play QA at the shipped entry point. The page lifecycle is explicitly
// dispatched: this does not emulate Android's task switcher or its screenshots.
const assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const t=require('./team-game-browser.cjs'),{enter}=require('./silent-save-browser.cjs');
const bad=[];
function check(label,pass,details=''){if(!pass)bad.push(label+' '+details);}
async function privacy(page,team){
 const word=await page.evaluate(()=>game.current.word);
 const card=page.locator('.challenge-card'),report=page.locator('#report-target');
 const hasGlyphs=await card.locator('.challenge-word').evaluate(n=>{const r=document.createRange();r.selectNodeContents(n);const b=r.getBoundingClientRect();return b.width>0&&b.height>0;});
 assert(hasGlyphs,'Headless font setup is invalid: visible task must have painted glyphs.');
 const freeze=()=>page.evaluate(()=>document.dispatchEvent(new Event('freeze')));
 const raw=()=>page.evaluate(team=>localStorage.getItem(team?QuipTeamStorage.KEY:STORAGE_KEY),team);
 await t.click(page,'[data-feedback="report"]');
 assert.equal(await report.innerText(),word,'An intentionally opened, visible task is shown in its report.');
 const holding=await raw();
 await freeze();
 check('Backgrounded report leaked its task',!(await report.innerText()).includes(word));
 check('Cover must not persist',await raw()===holding);
 await t.click(page,'#report-close');
 check('Closing report uncovered the task',await card.getAttribute('aria-pressed')==='false');
 await freeze();await t.click(page,'[data-feedback="report"]');
 check('Opening report after return leaked covered task',!(await report.innerText()).includes(word));
 await t.click(page,'#report-close');
 check('Closing previously covered report uncovered task',await card.getAttribute('aria-pressed')==='false');
 // Explicit card activation, not closing a sheet, should reveal it.
 await freeze();
 const before=await raw(),deadline=await page.evaluate(()=>game.current.deadline);
 await t.click(page,'.challenge-card');
 check('Intentional reveal failed',((await card.locator('.challenge-word').textContent()).replace(/\u00ad/g,''))===word&&await card.getAttribute('aria-pressed')==='true');
 check('Privacy reveal wrote the game',await raw()===before);
 check('Privacy reveal changed the clock',await page.evaluate(()=>game.current.deadline)===deadline);
}
async function timer(page){
 const m=await page.evaluate(async()=>{
  const digits=document.querySelector('#active-timer'),ring=document.querySelector('#timer-progress'),surface=document.querySelector('#play-content');
  updateTimerVisual(19750);await Promise.resolve();
  const o=new MutationObserver(()=>{});o.observe(digits,{childList:true,subtree:true,characterData:true});
  const prior=ring.style.strokeDashoffset;
  for(let n=0;n<10;n++)updateTimerVisual(19750-50*n);
  const same=o.takeRecords().length,delta=prior!==ring.style.strokeDashoffset;
  updateTimerVisual(19000);const next=o.takeRecords().length;o.disconnect();
  return {same,next,delta,label:digits.textContent,timerLive:digits.getAttribute('aria-live'),panelLive:surface.getAttribute('aria-live'),phaseLive:document.querySelector('#play-step').getAttribute('aria-live'),phaseText:document.querySelector('#play-step').textContent};
 });
 console.log('Timer DOM',JSON.stringify(m));
 check('Repeated writes inside one displayed second',m.same===0,'changes='+m.same);
 check('Second boundary lost',m.next===1&&m.label.endsWith(':19'));
 check('Dial no longer advances inside a second',m.delta);
 check('Private card/timer is a live announcement',m.panelLive!=='polite'&&m.panelLive!=='assertive');
 check('No public phase announcement',m.phaseLive==='polite'&&!!m.phaseText);
}
async function editing(page){
 await page.goto(t.URL);
 await page.tap('#settings-menu');await page.tap('#preferences-dictionary');if(await page.locator('#words-add').count())await page.tap('#words-add');
 const probe=selector=>page.locator(selector).evaluate(el=>{
  const result={style:getComputedStyle(el).userSelect};
  for(const type of ['selectstart','contextmenu']){const event=new Event(type,{bubbles:true,cancelable:true});el.dispatchEvent(event);result[type]=event.defaultPrevented;}
  return result;
 });
 const edit=await probe('#dictionary-text'),button=await probe('#dictionary-close');
 console.log('Editing',JSON.stringify({edit,button}));
 check('Long-press edit unavailable',edit.style==='text'&&!edit.selectstart&&!edit.contextmenu);
 check('Chrome/buttons unexpectedly selectable',button.style==='none'&&button.selectstart&&button.contextmenu);
 if(await page.locator('#words-modal-close:visible').count())await page.tap('#words-modal-close');await page.tap('#dictionary-close');await page.tap('#preferences-back');
 await page.tap('#statistics-menu');await page.tap('#statistics-profile');await page.tap('#profile-create-open');
 const name=await probe('#profile-name');check('Profile-name long-press edit unavailable',name.style==='text'&&!name.selectstart&&!name.contextmenu);
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  for(const [w,h,team] of [[320,568,false],[390,844,true],[844,390,false]]){
   const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   try{
    await enter(p,team);await privacy(p,team);await timer(p);
    if(w===320)await editing(p);
    assert.deepEqual(errors,[]);console.log('Exercised',w,h,team?'2×2':'1×1');
   }finally{await ctx.close();}
  }
 }finally{await browser.close();}
 assert.equal(bad.length,0,bad.join('\n'));
})().catch(error=>{console.error(error);process.exitCode=1;});
