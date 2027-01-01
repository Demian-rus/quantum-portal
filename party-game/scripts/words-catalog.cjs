const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'); const sim=require(root+'/scripts/game-simulation.cjs').createSimulation(7003,new Map(),root);
const cfg=sim.eval(`newGame();(()=>{const p=game.contentPack,s={...game,contentPack:p,awardTo:'guesser',promptTypes:['word','phrase','idiom'],songLanguages:['ru','en'],taskDifficultyPolicy:QuipEditorialSelection.preferences({version:1,choices:Object.fromEntries(QuipEditorialSelection.MODES.map(m=>[m,m==='secret'?'method':'general']))})};const themes=[['general',p],...QuipExpansion10.packs.map(x=>[x.id,pinEditorialSelection(QuipExpansion10.compose([x.id]))]),...QuipExpansion10.legacy.map(id=>[id,{...p,pack:QuipExpansion10.compose([id])}])];return {p,s,themes,edition:p.edition,cats:QUIP_GENERAL_CATEGORY_LABELS,themeLabels:Object.fromEntries(themes.slice(1).map(([id,p])=>[id,getContentPack(p).name])),counts:themes.map(([id,n])=>[id,contentPackCount(n)])};})()`);
const modes=[['talk',null],['mime',null],['draw',null],['blitz',null],['sing',null],['yesno',null],['approx',null],['secret','talk'],['secret','mime'],['secret','draw'],['secret','sing'],['secret','yesno']],tiers=['easy','medium','hard'];let rows=new Map(),sing=new Map();let start=Date.now();
for(const [id,p] of cfg.themes){
 const set=new Set;sim.context.p=p;sim.context.s=cfg.s;
 for(const [m,md]of modes)for(const t of tiers){Object.assign(sim.context,{m,md,t});const data=sim.eval('editorialPoolFor(p,s,m,t,md)');
 for(const r of data){if(!rows.has(r.id))rows.set(r.id,{id:r.id,text:r.text||r.question,type:r.type||(r.question?'number':'word'),categories:r.categories||[],modes:{},secret:{},themes:[],lang:'',source:r.pack||'core',comment:r.note||r.meta?.comment||'',meta:r.meta||null,number:r.question?{answer:String(r.answer),unit:r.unit||'',source:r.source||'',checks:r.note||''}:null});
 const x=rows.get(r.id);set.add(r.id);if(m==='secret'){x.secret[md]??=t}else{x.modes[m]??=t;}if(m==='sing'){x.lang=r.meta?.language||x.lang;}
 if(id==='general')x.general=true;
 }}
 assert.equal(set.size,cfg.counts.find(x=>x[0]===id)[1],id);
 if(id!=='general')for(const rid of set)rows.get(rid).themes.push(id);
 console.log(id,set.size,rows.size,Date.now()-start);
}
sim.context.p=cfg.p;sim.context.s=cfg.s;for(const lang of ['ru','en']){sim.context.lang=lang;
 for(const t of tiers){sim.context.t=t;const d=sim.eval(`filterSongLanguagePool(editorialPoolFor(p,{...s,songLanguages:[lang]},'sing',t,null),{...s,songLanguages:[lang]},'sing')`);for(const r of d){if(rows.has(r.id)){const x=rows.get(r.id);x.lang=x.lang||lang;}}}
}
sim.context.ids=JSON.stringify([...rows.keys()]);const classData=sim.eval(`JSON.parse(ids).map(id=>[id,editorialRecordForId({contentPack:p},id)])`);const catKeys=sim.eval('QUIP_EDITORIAL_EDITION_V2.categories'); for(const [id,rec]of classData){if(!rec)continue;const x=rows.get(id);x.categories=catKeys.filter((c,i)=>rec[1]&(2**i));if(rec[4])x.lang=rec[4];}
const arr=[...rows.values()].map(x=>({...x,categories:[...x.categories],themes:[...x.themes]}));const general=arr.filter(r=>r.general);assert.equal(general.length,30000);console.log('types',Object.fromEntries([...new Set(general.map(x=>x.type))].map(t=>[t,general.filter(x=>x.type===t).length])));console.log('Snow',arr.filter(r=>r.text.toLowerCase()==='снег'));console.log('total',arr.length);
const meta={cats:cfg.cats,themes:cfg.themeLabels,edition:cfg.edition,general:general.length,ordinary:general.filter(r=>r.type==='word').length,total:arr.length};
const encoded=arr.map(r=>[r.id,r.text,r.type,r.categories,r.modes,r.secret,r.themes,r.lang,r.source,r.comment,r.number,r.general?1:0,r.meta]);const body=JSON.stringify(encoded);
const output="'use strict';\n// Generated projection of v135. Compressed, only decompressed when editor opens.\nconst QUIP_WORDS_META=Object.freeze("+JSON.stringify(meta)+");\nconst QUIP_WORDS_CATALOG_GZIP="+JSON.stringify(require('node:zlib').gzipSync(body,{level:9}).toString('base64'))+";\n";
const file=path.join(root,'words-catalog-v10.js');if(process.argv.includes('--write'))fs.writeFileSync(file,output);else assert.equal(fs.readFileSync(file,'utf8'),output,'Catalogue projection is stale');console.log('bytes',Buffer.byteLength(output));
