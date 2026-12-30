'use strict';
// CE03: real Chromium DOM/actions and durable saves, not a simulator.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('./team-game-browser.cjs'),{provisionProfiles}=require('./profile-fixtures.cjs'),{settled}=require('./task024-fixtures.cjs');
const url=process.env.QUIP_TEST_URL||'http://127.0.0.1:8765/party-game/',out=process.env.CE03_EVIDENCE_DIR||'artifacts/quip-ce03';
const data=require('../content/expansion03/reviewed-source.json'),newIDs=new Set(data.rows.map(r=>r[0])),v10=require('../content/expansion04/reviewed-source.json'),newV10IDs=new Set(v10.rows.map(r=>r[0]));
const key=s=>s.normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,'');
const info=p=>p.evaluate(()=>({id:game.current?.cardId,word:game.current?.word,conditions:game.current?.conditions||[],edition:game.contentPack.edition.version,index:game.roundIndex,visible:game.current?.visible}));
async function duel(p){await provisionProfiles(p);await p.evaluate(()=>{soundOn=false;Object.assign(options,{modes:['talk'],promptTypes:['word'],difficulty:'medium',rounds:100,finishType:'rounds',awardTo:'setter',complications:true,riskRounds:false,modifierChance:100,modifierSettings:{...sanitizeModifierSettings(),groups:['letters','speech'],difficulty:'medium',doubleEnabled:true,doubleChance:100}});chooseStartingTeam=()=>0;newGame();persist();render();});}
async function runParty(b,format){
 const cx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'}),p=await cx.newPage(),error=[];p.setDefaultTimeout(25000);p.on('pageerror',e=>error.push(e.message));try{
  const time=Date.now();await p.goto(url);await p.evaluate(()=>QuipTeams.whenReady());const loaded=Date.now()-time,start=Date.now();await p.evaluate(()=>{let seed=20261229;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}});
  if(format==='1×1'){await duel(p);}else{await T.start(p,{mode:'talk',rounds:100,difficulty:'medium',complications:false,risk:false});}
  // A newly started party must adopt v10; the pinned v9 reference must still
  // resolve its original catalog and must not silently acquire CE04 records.
  const catalogs=await p.evaluate(()=>{const active=game.contentPack,old={...active,edition:{id:'quip',version:9,digest:QUIP_EXPANSION_V9.digest}};return {version:active.edition.version,digestMatches:active.edition.digest===QUIP_EXPANSION_V10.digest,counts:[contentPackCount(old),contentPackCount(active)]}});
  assert.deepEqual(catalogs,{version:10,digestMatches:true,counts:[26270,30000]});
  const startMs=Date.now()-start,ids=new Set,words=new Set,news=new Set,newsV10=new Set;let modifiers=0,double=0;
  for(let n=0;n<100;n++){
   await T.select(p);const a=await info(p);assert.equal(a.edition,10);assert.equal(a.index,n);
   assert(a.id&&a.word);assert(!ids.has(a.id),'repeated id '+a.id);assert(!words.has(key(a.word)),'repeated word '+a.word);ids.add(a.id);words.add(key(a.word));if(newIDs.has(a.id))news.add(a.id);if(newV10IDs.has(a.id))newsV10.add(a.id);
   modifiers+=Number(a.conditions.length>0);double+=Number(a.conditions.length===2);if(format==='2×2')assert.equal(a.conditions.length,0);
   await T.begin(p);await T.click(p,n%10===0?'[data-action="wrong-now"]':'[data-action="correct-now"]');assert.equal(await p.evaluate(()=>game.roundIndex),n+1);
   if(n===46){
    const raw=await p.evaluate(()=>JSON.stringify(game));
    await T.click(p,'#exit-game');const old=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));await p.reload();await T.click(p,format==='1×1'?'#continue-game':'#continue-teams');assert.equal(await p.evaluate(()=>JSON.stringify(game)),raw);assert.deepEqual(await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))),old);
   }
   if(n%25===24)console.log('CE03 BROWSER',format,n+1,'unique',ids.size,'CE03 new',news.size,'CE04 new',newsV10.size);
  }
  await T.click(p,'[data-action="confirm-results"]');assert.equal(await p.evaluate(()=>game.phase),'results');assert(news.size>0,'CE03 words never drawn');assert(newsV10.size>0,'CE04 words never drawn');assert.deepEqual(error,[]);
  const result={format,turns:100,unique:ids.size,newDraws:news.size,newDrawsV10:newsV10.size,modifiers,double,loaded,startMs,durationMs:Date.now()-time,scores:await p.evaluate(()=>game.scores),restoredAt47:true};
  await p.screenshot({path:path.join(out,'result-'+(format==='1×1'?'duel':'teams')+'.png')});console.log(JSON.stringify(result));return result;
 }finally{await cx.close()}
}
async function longWord(b,w,h,edition){
 const cx=await b.newContext({viewport:{width:w,height:h},hasTouch:true,reducedMotion:'reduce'}),p=await cx.newPage();try{await p.goto(url);await provisionProfiles(p);await p.evaluate(()=>{soundOn=false;Object.assign(options,{modes:['talk'],difficulty:'hard',rounds:4,finishType:'rounds',complications:false,riskRounds:false});newGame();game.dice=false;roll();});
 const picked=await p.evaluate(edition=>{const rows=(edition===9?QUIP_EXPANSION_V9:QUIP_EXPANSION_V10).rows.filter(r=>r[3][0]!=='0').sort((a,b)=>b[1].length-a[1].length);const c=rows[0];game.current.word=c[1];game.current.cardId=c[0];game.current.conditions=[];game.current.complication='';game.current.complicationId=null;game.current.modifierPoints=0;game.current.points=game.current.basePoints;render();return c[1]},edition);
 await settled(p);const anchor=await p.locator('.round-fixed-card').boundingBox();await T.click(p,'[data-action="toggle-word"]');await settled(p);assert.deepEqual(await p.locator('.round-fixed-card').boundingBox(),anchor,'card moved after reveal');
 const g=await p.locator('.challenge-word').evaluate(e=>{const range=document.createRange();range.selectNodeContents(e);const r=range.getBoundingClientRect(),card=e.closest('.challenge-card'),b=card.getBoundingClientRect();return {text:e.textContent,x:r.x,y:r.y,right:r.right,bottom:r.bottom,cardX:b.x,cardY:b.y,cardRight:b.right,cardBottom:b.bottom,sw:e.scrollWidth,cw:e.clientWidth,sh:card.scrollHeight,ch:card.clientHeight}});assert.equal(g.text,picked);assert(g.x>=g.cardX-1&&g.y>=g.cardY-1&&g.right<=g.cardRight+1&&g.bottom<=g.cardBottom+1&&g.sw<=g.cw+1&&g.sh<=g.ch+1,JSON.stringify(g));
 if(await p.evaluate(()=>game.phase==='task'))await T.click(p,'button[data-action="start-timer"]');await p.waitForFunction(()=>game.phase==='play');await settled(p);assert.deepEqual(await p.locator('.round-fixed-card').boundingBox(),anchor,'card moved on timer');await p.screenshot({path:path.join(out,'long-v'+edition+'-'+w+'x'+h+'.png')});return {w,h,edition,picked,g};
 }finally{await cx.close()}
}
(async()=>{fs.mkdirSync(out,{recursive:true});const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});try{const long=[];for(const edition of [9,10])for(const [w,h]of [[320,568],[390,844]])long.push(await longWord(b,w,h,edition));console.log('CE03 LONG',JSON.stringify(long));const matches=[];if(!process.argv.includes('--long-only'))for(const f of process.argv.includes('--duel-only')?['1×1']:process.argv.includes('--teams-only')?['2×2']:['1×1','2×2'])matches.push(await runParty(b,f));fs.writeFileSync(path.join(out,'measurements.json'),JSON.stringify({long,matches},null,2));}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
