'use strict';
// Real browser actions on exact app entry point; no production test hooks.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs'),{chromium,webkit}=require('playwright-core');
const T=require('./team-game-browser.cjs'),{provisionProfiles}=require('./profile-fixtures.cjs'),{settled}=require('./task024-fixtures.cjs');
const root=path.resolve(__dirname,'..'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,s)=>{let f=path.resolve(root,'.'+new URL(q.url,'http://localhost').pathname);if(f!==root&&!f.startsWith(root+'/'))return s.writeHead(403).end();try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');s.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'}).end(fs.readFileSync(f));}catch{s.writeHead(404).end();}});
const labels={easy:'Легко',medium:'Средне',hard:'Сложно'},out=process.env.DIFFICULTY_EVIDENCE_DIR||'artifacts/card-difficulty';
async function hidden(p){
 assert.equal(await p.locator('.challenge-difficulty').count(),0);
 if(await p.locator('.challenge-card').count()){assert.equal(await p.locator('.challenge-card').getAttribute('aria-label'),'Открыть задание');assert.match(await p.locator('.challenge-word').textContent(),/НАЖМИ, ЧТОБЫ ОТКРЫТЬ/);}
}
async function visible(p,expectVisual=true){
 const expected=await p.evaluate(()=>{const c=game.current,method=c.modeId==='secret'?c.methodId:c.modeId,pos=QuipEditorialSelection.STORED_MODES.indexOf(method),record=editorialRecordForId(game,c.cardId);return {id:c.cardId,word:c.word,method,round:c.difficulty,tier:QuipEditorialSelection.TIERS[Number(record[3][pos])-1],deadline:c.deadline};});
 const card=p.locator('.challenge-card'),label=p.locator('.challenge-difficulty');
 assert.equal(await label.textContent(),labels[expected.tier]);
 assert.match(await card.getAttribute('aria-label'),new RegExp(labels[expected.tier]));
 assert.equal((await p.locator('.challenge-word').textContent()).replace(/\u00ad/g,''),expected.word);
 if(expectVisual)assert(await label.isVisible(),JSON.stringify(expected));
 return expected;
}
async function geometry(p,caption,scaled=false){
 await settled(p);const m=await p.evaluate(()=>{const box=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};const card=document.querySelector('.challenge-card'),word=card.querySelector('.challenge-word'),label=card.querySelector('.challenge-difficulty'),buttons=[...document.querySelectorAll('.round-bottom button')];const range=document.createRange();range.selectNodeContents(word);
 const coords=()=>({card:box(card),word:box(range),buttons:buttons.map(box)}),before=coords(),l=box(label),shown=getComputedStyle(label).visibility!=='hidden',style=label.style.cssText;label.style.display='none';const after=coords();label.style.cssText=style;return {before,after,label:l,shown,lines:range.getClientRects().length,viewport:[innerWidth,innerHeight],word:word.textContent,computedFont:getComputedStyle(label).fontSize,local:[label.offsetTop,label.offsetHeight,word.offsetTop,label.offsetParent===card&&word.offsetParent===card]};});
 assert.deepEqual(m.before,m.after,caption+' label must not move existing geometry');
 if(m.shown)assert(m.local[3]?m.local[0]+m.local[1]+2<=m.local[2]:m.label[1]+m.label[3]+1<=m.before.word[1],caption+' label overlaps word: '+JSON.stringify(m));
 if(!scaled)assert(m.shown,caption+' unnecessary suppression');
 console.log('DIFFICULTY GEOMETRY',caption,JSON.stringify(m));return m;
}
async function duel(p,{mode='talk',difficulty='medium',choice='general',conditions=false,pair=false,chosen=null}={}){
 await provisionProfiles(p);
 return p.evaluate(({mode,difficulty,choice,conditions,pair,chosen})=>{soundOn=false;game=null;coveredTask=null;taskMemory=freshTaskMemory();chooseStartingTeam=()=>0;
 const policy=QuipEditorialSelection.preferences({version:1,choices:{...QuipEditorialSelection.DEFAULT_CHOICES,[mode]:choice}});localStorage.setItem(QUIP_TASK_DIFFICULTY_KEY,JSON.stringify(policy));taskDifficultyPreferenceCache=null;
 Object.assign(options,{modes:[mode],promptTypes:['word','phrase','idiom'],awardTo:mode==='yesno'?'guesser':'setter',dice:false,complications:conditions,riskRounds:false,difficulty,modifierChance:100,finishType:'rounds',rounds:12,duration:60,modifierSettings:{...sanitizeModifierSettings(),groups:mode==='mime'?['gestures']:['letters'],difficulty:'medium',doubleEnabled:pair,doubleChance:100}});
 newGame();if(!game)throw Error('newGame failed: '+mode+' '+$('toast').textContent);const base=JSON.stringify(game),rng=Math.random;let found;
 for(let seed=1;seed<1400;seed++){game=JSON.parse(base);let r=seed*11717;Math.random=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296};const c=rollOutcome(),ids=c.conditions.map(x=>x.id);
 if(pair?ids[0]==='gp-mime-loop'&&ids[1]==='v2-neutral-face':conditions?ids.length===1:mode==='blitz'?new Set(c.blitzCardIds.map(id=>editorialRecordForId(game,id)[3][5])).size>1:true){found=c;break;}}
 Math.random=rng;if(!found)throw Error('fixture selection failure '+mode);
 if(chosen){const pool=editorialPoolFor(game.contentPack,{...game,promptTypes:['word','phrase','idiom']},mode,difficulty,mode==='secret'?found.methodId:null);const row=pool.find(r=>r.id===chosen);if(!row)throw Error('chosen card is not in actual pinned pool '+chosen);found.cardId=row.id;found.word=row.text;}
 game.current=found;game.current.visible=false;game.phase='task';render();stopTicking();return {id:found.cardId,word:found.word,conditions:found.conditions.length};
 },{mode,difficulty,choice,conditions,pair,chosen});
}
async function shoot(p,name){await settled(p);await p.screenshot({path:out+'/'+name+'.png'});}
async function run(b,url){
 const cx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'}),p=await cx.newPage(),errors=[];p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.evaluate(()=>QuipTeams.whenReady());
 try{
  for(const [tier,id] of [['easy','cx03-000023'],['medium','cx03-000010'],['hard','phrase-000192']]){
   const f=await duel(p,{difficulty:tier,chosen:id});await hidden(p);if(tier==='medium')await shoot(p,'closed');await T.begin(p);const meta=await visible(p);assert.equal(meta.tier,tier);await geometry(p,tier);await shoot(p,tier);
   const deadline=meta.deadline;await T.click(p,'.challenge-card');await hidden(p);await T.click(p,'.challenge-card');assert.equal((await visible(p)).deadline,deadline);
  }
  // Same actual card ID in a mixed round with a mode-specific override.
  await duel(p,{difficulty:'mixed',choice:'easy'});await T.begin(p);let mixed=await visible(p);assert.equal(mixed.tier,'easy');
  await duel(p,{mode:'mime',difficulty:'hard',choice:'easy',conditions:true});await T.preparePrivateTask(p);await hidden(p);await T.begin(p);let mismatch=await visible(p);assert.equal(mismatch.round,'hard');assert.equal(mismatch.tier,'easy');const before=await p.evaluate(()=>JSON.stringify(game));await p.locator('.mc-live-row').first().click();await hidden(p);await p.locator('.mc-live-confirm').click();assert.equal((await visible(p)).id,mismatch.id);assert.equal(await p.evaluate(()=>JSON.stringify(game)),before);await p.evaluate(()=>document.dispatchEvent(new Event('freeze')));await hidden(p);await T.click(p,'.challenge-card');assert.equal((await visible(p)).id,mismatch.id);
  for(const mode of ['secret','sing','yesno']){await duel(p,{mode,difficulty:'medium',choice:'general'});await T.preparePrivateTask(p);await hidden(p);await T.begin(p);await visible(p);}
  await duel(p,{mode:'blitz',difficulty:'medium',choice:'all'});await T.begin(p);const first=await visible(p);const captures=[first.tier];await T.click(p,'[data-action="blitz-skip"]');const second=await visible(p);captures.push(second.tier);assert.notEqual(first.id,second.id);assert.equal(first.deadline,second.deadline);await T.click(p,'[data-action="blitz-correct"]');const third=await visible(p);captures.push(third.tier);assert(new Set(captures).size>1);assert.equal(first.deadline,third.deadline);console.log('DIFFICULTY BLITZ',JSON.stringify({first,second,third}));
  await duel(p,{mode:'approx',difficulty:'medium'});assert.equal(await p.locator('.challenge-card,.challenge-difficulty').count(),0);
  await p.setViewportSize({width:320,height:568});await p.reload();await duel(p,{mode:'mime',difficulty:'medium',choice:'easy',conditions:true,pair:true});await hidden(p);await T.begin(p);const pair=await visible(p);assert.equal(await p.locator('.mc-live-row').count(),2);await geometry(p,'320×568 pair');await shoot(p,'compact');
  for(const [w,h]of [[390,844],[430,932],[844,390]]){await p.setViewportSize({width:w,height:h});await settled(p);await geometry(p,w+'×'+h);if(h===390)await shoot(p,'landscape');await p.evaluate(()=>document.documentElement.style.fontSize='200%');await geometry(p,w+'×'+h+' at 200%',true);await p.evaluate(()=>document.documentElement.style.fontSize='');}
  const enlarged=await p.addStyleTag({content:'.challenge-word{font-size:36px!important}.challenge-difficulty{font-size:22px!important}'});await geometry(p,'844×390 doubled card text',true);await enlarged.evaluate(e=>e.remove());
  // Actual four-player route, selected via wizard and stored in native team transaction.
  await p.setViewportSize({width:390,height:844});await p.reload();await p.evaluate(()=>{localStorage.removeItem(QUIP_TASK_DIFFICULTY_KEY);taskDifficultyPreferenceCache=null;backToMenu();});await T.start(p,{mode:'talk',rounds:4,difficulty:'mixed',complications:false,risk:false});await T.select(p);await hidden(p);await T.begin(p);const team=await visible(p);const raw=await T.raw(p);await T.click(p,'#exit-game');await T.click(p,'#continue-teams');await hidden(p);await T.click(p,'.challenge-card');assert.equal((await visible(p)).id,team.id);assert.equal(await T.raw(p),raw);await T.click(p,'[data-action="correct-now"]');await hidden(p);
  for(const success of [false,true,false])await T.answer(p,{success});assert.equal(await p.evaluate(()=>game.phase),'review');
  await T.click(p,'#match-team-a');await p.locator('#result-history-backdrop').waitFor({state:'visible'});await p.locator('#result-history-rows [data-review-expand]').first().tap();
  await p.keyboard.press('Escape');await T.idle(p);await p.locator('#result-history-backdrop').waitFor({state:'hidden'});assert.equal(await p.evaluate(()=>Boolean(game.resultEditor)),false);
  await T.click(p,'[data-action="confirm-results"]');assert.equal(await p.evaluate(()=>game.phase),'results');assert.equal(await p.evaluate(()=>QuipTeams.record().game.phase),'results');await p.locator('#scene-results [data-action="menu"]').waitFor();await hidden(p);
  assert.deepEqual(errors,[]);console.log('DIFFICULTY BROWSER PASS',b.version(),JSON.stringify({mixed,mismatch,pair,team}));
 }finally{await cx.close();}
}
(async()=>{fs.mkdirSync(out,{recursive:true});await new Promise(r=>srv.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+srv.address().port+'/';let b;try{b=process.env.DIFFICULTY_WEBKIT==='1'?await webkit.launch({headless:true}):await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});await run(b,url);}finally{if(b)await b.close();srv.close();}})().catch(e=>{console.error(e);process.exit(1)});
