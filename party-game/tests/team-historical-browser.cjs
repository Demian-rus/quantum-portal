'use strict';
// Serve the exact historical commit on an isolated origin, then install the
// candidate on the same origin. Real storage/receipts and SW are never injected.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..'),v131='d225b82a219a13f985168b4b000c111baa27ad0c',v132='67cc63bd4e00d269895eec29dd19f24827b93468';
const types={'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2'};
async function historical(base=v131){
 let generation='old',missing='';const old=new Map(),scope='/party-game/';
 const s=http.createServer((q,r)=>{const u=new URL(q.url,'http://localhost'),rel=decodeURIComponent(u.pathname.slice(scope.length))||'index.html';if(!u.pathname.startsWith(scope)||!/^(?:[\w-]+\/)*[\w.-]+$/.test(rel)||rel.includes('..'))return r.writeHead(404).end();if(rel===missing)return r.writeHead(503).end();try{let b;if(generation==='old'){if(!old.has(rel))old.set(rel,cp.execFileSync('git',['show',base+':party-game/'+rel],{cwd:root,maxBuffer:40e6}));b=old.get(rel);}else b=fs.readFileSync(path.join(root,'party-game',rel));r.writeHead(200,{'Content-Type':types[path.extname(rel)]||'application/octet-stream','Cache-Control':'no-cache'}).end(b);}catch{r.writeHead(404).end();}});
 await new Promise(r=>s.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+s.address().port+scope;
 async function ready(p){await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);}
 async function update(p,fail=false){await ready(p);generation='new';missing=fail?'tournament-engine.js':'';const state=await p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update();const worker=reg.installing||reg.waiting;if(!worker)throw Error('Fresh worker not observable');return new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('SW timeout: '+worker.state)),35000),done=()=>{if(['redundant','activated'].includes(worker.state)){clearTimeout(t);ok(worker.state);}};worker.addEventListener('statechange',done);done();});});assert.equal(state,fail?'redundant':'activated');return state;}
 return {url,ready,update,close:()=>new Promise(r=>s.close(r))};
}
module.exports={historical,v131,v132};
