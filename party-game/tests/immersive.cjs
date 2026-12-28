'use strict';
const {setupStep,setupRules,setupPlayers,startFromSetup,setupBack,setupFold,modeCenter,closeModeCenter}=require('./wizard-ui.cjs');
const {provisionProfiles,chooseNamedProfile}=require('./profile-fixtures.cjs');
const {capture}=require('./screenshots.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright-core');
const URL='http://127.0.0.1:8765/party-game/';
(async()=>{
  fs.mkdirSync('artifacts/quip-immersive',{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
  try{
    for(const device of [
      {width:360,height:640,name:'small-phone'},
      {width:390,height:844,name:'phone'},
      {width:412,height:915,name:'large-phone'},
      {width:1440,height:900,name:'desktop'}
    ]){
      const page=await browser.newPage({viewport:{width:device.width,height:device.height},deviceScaleFactor:device.width<500?2:1});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.goto(URL,{waitUntil:'load'});await provisionProfiles(page);
      // This suite exercises timed explanations; Approx has dedicated shared-award coverage.
      await page.evaluate(()=>{chooseStartingTeam=()=>0;options.awardTo='guesser';options.complications=false;options.modes=options.modes.filter(id=>id!=='approx')});
      await page.waitForSelector('#new-game-menu',{state:'visible'});
      const home=await page.evaluate(()=>{
        const e=document.getElementById('scene-home');
        const background=getComputedStyle(document.body,'::before');
        return {scroll:document.documentElement.scrollHeight,viewport:innerHeight,
          gameDisabled:document.getElementById('continue-game').disabled,
          bg:background.backgroundImage,
          button:document.getElementById('new-game-menu').getBoundingClientRect().height};
      });
      assert.equal(home.gameDisabled,true);
      // The approved NEON 01 home replaces the wallpaper with a local deck
      // illustration on a matte surface. Prove the asset actually decoded.
      assert.equal(home.bg,'none',JSON.stringify(home));
      assert.equal(await page.locator('#scene-home .gp-deck').evaluate(async img=>{await img.decode();return img.getAttribute('src')==='./assets/neon/home-deck.svg'&&img.naturalWidth>0;}),true);
      assert.ok(home.scroll<=home.viewport+2,'Home scrolls: '+JSON.stringify(home));
      await capture(page,{path:'artifacts/quip-immersive/'+device.name+'-home.png',fullPage:true});
      await page.locator('#new-game-menu').click();
      await page.locator('#standard-game').click();
      await setupStep(page,3);await page.locator('[data-setting="difficulty"] [data-value="medium"]').click();
      assert.equal(await page.locator('[data-wizard-page="3"]').isVisible(),true);
      const setup=await page.evaluate(()=>({
        bg:getComputedStyle(document.body,'::before').backgroundImage,
        viewport:innerHeight,pageScroll:document.documentElement.scrollHeight,
        scroller:document.getElementById('wizard-scroll').scrollHeight,
        viewHeight:document.getElementById('wizard-scroll').clientHeight
      }));
      assert.ok(setup.bg.includes('bg-setup.webp'),JSON.stringify(setup));
      assert.ok(setup.pageScroll<=setup.viewport+2,'Setup scrolls whole document');
      if(device.width<500 && setup.scroller>setup.viewHeight){
        const scrolled=await page.locator('#wizard-scroll').evaluate(el=>{
          el.scrollTop=el.scrollHeight;
          return el.scrollTop>0;
        });
        assert.ok(scrolled,'Long setup form must scroll inside its own pane');
        await page.locator('#wizard-scroll').evaluate(el=>el.scrollTop=0);
      }
      await capture(page,{path:'artifacts/quip-immersive/'+device.name+'-setup.png',fullPage:true});
      await setupRules(page);
      assert.equal(await page.locator('[data-wizard-page="3"]').isVisible(),true);
      const before=await page.evaluate(()=>getComputedStyle(document.body,'::before').backgroundImage);
      await page.locator('#wizard-scroll').evaluate(el=>el.scrollTop=el.scrollHeight);
      const after=await page.evaluate(()=>getComputedStyle(document.body,'::before').backgroundImage);
      assert.equal(before,after,'Backdrop should stay fixed behind scrolling options');
      await capture(page,{path:'artifacts/quip-immersive/'+device.name+'-advanced.png',fullPage:true});
      await setupPlayers(page);
      await startFromSetup(page);
      assert.equal(await page.locator('#scene-game').isVisible(),true);
      const ready=await page.evaluate(()=>({
        viewport:innerHeight,scroll:document.documentElement.scrollHeight,
        bg:getComputedStyle(document.body,'::before').backgroundImage,
        gameBackground:getComputedStyle(document.getElementById('scene-game')).backgroundImage,
        gameColor:getComputedStyle(document.getElementById('scene-game')).backgroundColor,
        viewScroll:document.getElementById('scene-game').scrollHeight,
        viewHeight:document.getElementById('scene-game').clientHeight
      }));
      assert.equal(ready.bg,'none',JSON.stringify(ready));
      assert.equal(ready.gameBackground,'radial-gradient(at 87% -12%, rgb(53, 39, 80) 0px, rgba(0, 0, 0, 0) 38%), none',JSON.stringify(ready));
      assert.equal(ready.gameColor,'rgb(16, 14, 36)',JSON.stringify(ready));
      assert.ok(ready.scroll<=ready.viewport+2,'Game scrolls document');
      assert.ok(ready.viewScroll<=ready.viewHeight+3,'Game itself overflows: '+JSON.stringify(ready));
      await capture(page,{path:'artifacts/quip-immersive/'+device.name+'-ready.png',fullPage:true});
      await page.evaluate(()=>{soundOn=false;persist();});
      await page.locator('[data-action="roll"]').click();
      await page.waitForSelector('.reel-window',{state:'visible'});
      const images=await page.locator('.reel-item img').count();
      assert.ok(images>=35,'The reel needs repeating tiles, not a final card: '+images);
      // Sample the real animation each frame. The landing glow is brief, so
      // don't wait for a transient DOM element after a potentially slow screenshot.
      const first=await page.evaluate(()=>{
        const t=document.getElementById('reel-track');
        window.__iskraReelProbe={best:null};
        const sample=()=>{
          const windowEl=document.getElementById('reel-window');
          const winner=document.querySelector('.reel-item--winner');
          if(!windowEl||!winner)return;
          const before=winner.previousElementSibling;
          const after=winner.nextElementSibling;
          const rect=windowEl.getBoundingClientRect();
          const w=winner.getBoundingClientRect();
          const left=before.getBoundingClientRect(),right=after.getBoundingClientRect();
          const centerError=Math.abs((w.left+w.right)/2-(rect.left+rect.right)/2);
          const record={target:game.current.modeId,winner:winner.dataset.mode,
            centerError,beforeVisible:left.right>rect.left+1,afterVisible:right.left<rect.right-1,
            leftId:before.dataset.mode,rightId:after.dataset.mode,
            x:document.getElementById('reel-track').getBoundingClientRect().left,
            loaded:[...windowEl.querySelectorAll('img')].every(img=>img.complete&&img.naturalWidth>=256)};
          if(!window.__iskraReelProbe.best||centerError<window.__iskraReelProbe.best.centerError)
            window.__iskraReelProbe.best=record;
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
        return {x:t.getBoundingClientRect().left,items:t.children.length};
      });
      await capture(page,{path:'artifacts/quip-immersive/'+device.name+'-reel.png',fullPage:true});
      await page.waitForSelector('[data-action="toggle-word"]',{timeout:5000});
      const landing=await page.evaluate(()=>window.__iskraReelProbe.best);
      assert.equal(landing.winner,landing.target,'Carousel displayed the wrong selected mode');
      assert.ok(landing.centerError<=3,'The selected icon did not land at center: '+JSON.stringify(landing));
      assert.ok(landing.beforeVisible&&landing.afterVisible,
        'The reel must have visible tiles BOTH before and after the winner: '+JSON.stringify(landing));
      assert.ok(landing.x>first.x+500,'The carousel did not travel from left to right: '+JSON.stringify({first,landing}));
      assert.ok(landing.loaded,'Some of the new WebP icons failed to load');
      await capture(page,{path:'artifacts/quip-immersive/'+device.name+'-task.png',fullPage:true});
      await page.locator('#exit-game').click();
      assert.equal(await page.locator('#scene-home').isVisible(),true);
      assert.equal(await page.locator('#continue-game').isEnabled(),true);
      await page.reload({waitUntil:'load'});
      assert.equal(await page.locator('#continue-game').isEnabled(),true);
      await page.locator('#continue-game').click();
      assert.equal(await page.locator('#scene-game').isVisible(),true);
      await page.locator('[data-action="toggle-word"]').click();
      await page.waitForSelector('#active-timer',{timeout:4500});
      assert.equal(await page.locator('.ring-svg .ring-progress').count(),1);
      await capture(page,{path:'artifacts/quip-immersive/'+device.name+'-circular-timer.png',fullPage:true});
      const state=await page.evaluate(()=>({
        scroll:document.documentElement.scrollHeight,
        h:innerHeight,gameScroll:document.getElementById('scene-game').scrollHeight,
        gameHeight:document.getElementById('scene-game').clientHeight,
        ringDash:getComputedStyle(document.getElementById('timer-progress')).strokeDasharray
      }));
      assert.ok(state.scroll<=state.h+2,'Timer causes body scroll: '+JSON.stringify(state));
      assert.ok(state.gameScroll<=state.gameHeight+3,'Timer scene overflows: '+JSON.stringify(state));
      assert.deepEqual(errors,[],'Uncaught JavaScript errors');
      console.log(device.name,JSON.stringify({home,setup,ready,state}));
      await page.close();
    }
    // Simulate the installed PWA's short Android bar reveal: the view shrinks
    // but its fullscreen canvas and scrollable setup must not reflow.
    const stablePage=await browser.newPage({viewport:{width:390,height:844}});
    await stablePage.addInitScript(()=>{
      const original=window.matchMedia.bind(window);
      window.matchMedia=query=>query==='(display-mode: fullscreen)'?{matches:true}:original(query);
    });
    await stablePage.goto(URL,{waitUntil:'load'});await provisionProfiles(stablePage);
    await stablePage.locator('#new-game-menu').click();
    await stablePage.locator('#standard-game').click();
    const geometry=()=>stablePage.evaluate(()=>{
      const shell=document.querySelector('.site-shell');
      const scroller=document.getElementById('wizard-scroll');
      const panel=document.getElementById('setup-panel');
      return {height:shell.getBoundingClientRect().height,
        scrollerHeight:scroller.getBoundingClientRect().height,
        scrollerTop:scroller.getBoundingClientRect().top,
        panelTop:panel.getBoundingClientRect().top,
        panelWidth:panel.getBoundingClientRect().width,
        bgHeight:parseFloat(getComputedStyle(document.body,'::before').height),
        locked:getComputedStyle(document.documentElement).getPropertyValue('--kvip-locked-height').trim()};
    });
    const full=await geometry();
    assert.equal(full.locked,'844px','Emulated fullscreen baseline missing');
    await stablePage.setViewportSize({width:390,height:770});
    const bars=await geometry();
    for(const key of ['height','scrollerHeight','scrollerTop','panelTop','panelWidth','bgHeight'])
      assert.ok(Math.abs(full[key]-bars[key])<1,'Fullscreen system bars shifted '+key+': '+JSON.stringify({full,bars}));
    await stablePage.setViewportSize({width:844,height:390});
    // Chromium dispatches resize asynchronously after changing viewport dimensions.
    await stablePage.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--kvip-locked-height').trim()==='390px',null,{timeout:5000});
    const rotated=await geometry();
    assert.ok(Math.abs(rotated.height-390)<2,'Rotation should rebase the canvas');
    await stablePage.close();
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.goto(URL,{waitUntil:'load'});await provisionProfiles(page);
      await page.evaluate(()=>{chooseStartingTeam=()=>0;options.awardTo='guesser';options.complications=false});
    const manifest=await page.evaluate(async()=>{
      const response=await fetch('./manifest.webmanifest');return response.json();
    });
    assert.equal(manifest.display,'fullscreen','Installed KVIP should request immersive fullscreen, without Android status bar');
    assert.deepEqual(manifest.display_override,['fullscreen','standalone']);
    assert.equal(manifest.icons.length,4);
    assert.deepEqual(manifest.icons.map(({sizes,purpose})=>({sizes,purpose})),[
      {sizes:'192x192',purpose:'any'},{sizes:'512x512',purpose:'any'},
      {sizes:'192x192',purpose:'maskable'},{sizes:'512x512',purpose:'maskable'}
    ]);
    assert.equal(await page.locator('link[rel="manifest"]').count(),1);
    await page.close();
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
