const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const repo=path.resolve(__dirname,'../..');
const core=require(repo+'/diagnostics/tournament01/browser.cjs'),{scale}=require(repo+'/diagnostics/tournament01/geometry.cjs');
const os=require('node:os');const output=process.env.QA_EVIDENCE||path.join(os.tmpdir(),'quip-layout-'+(process.env.ENGINE||'chromium'));
fs.mkdirSync(output,{recursive:true});
const variants=[
 ['Тест 3','Тест 4','Тест 2','Тест'],
 ['ДС','ПА','ИК','ВМ'],
 ['ДлинноеИмяБезРазрывовТес','Длинное Имя с пробелами','Тест + 2','Тест + 2'],
];
(async()=>{
 const s=await core.server(),b=await core.browser(process.env.ENGINE||'chromium'),ctx=await b.newContext({hasTouch:true,viewport:{width:390,height:844},serviceWorkers:'allow',isMobile:true,reducedMotion:'reduce'}),p=await ctx.newPage(),out=[];
 try {
 await p.goto(s.url);await p.evaluate(()=>QuipTeams.whenReady());await p.evaluate(()=>document.fonts.ready);
 for(let v=0;v<variants.length;v++){
 const [a,b,c,d]=['a','b','c','d'];
 const players=variants[v].map((name,i)=>({id:[a,b,c,d][i],name,color:['cyan','coral','green','green'][i]}));
 const plan=[{matchId:'first000000000001',teams:[[a,b],[c,d]],opening:{teamIndex:0,setterPlayerIndices:[1,0]}},{matchId:'second00000000001',teams:[[a,c],[b,d]],opening:{teamIndex:0,setterPlayerIndices:[0,1]}},{matchId:'third000000000001',teams:[[a,d],[b,c]],opening:{teamIndex:1,setterPlayerIndices:[0,1]}}];
 for(const phase of ['draw','between','completed']){
 const results = phase==='draw'?[]:phase==='between'?[{matchIndex:0,scores:v===2?[105,108]:[7,8],winnerSide:1}]:[{matchIndex:0,scores:[7,8],winnerSide:1},{matchIndex:1,scores:[15,15],winnerSide:0},{matchIndex:2,scores:[105,108],winnerSide:1}];
 await scale(p,1);await p.evaluate(({phase,players,plan,results})=>{setScene('tournament');QuipTournamentView.render(document.getElementById('scene-tournament'),{phase,players,plan,results});},{phase,players,plan,results});
 await p.evaluate(()=>document.fonts.ready);
 const details=p.locator(phase==='between'?'.qt-last-match':'.qt-schedule'); await details.evaluate(n=>n.open=true);
 // A layout-only projection uses a valid plan with large synthetic scores; actual turns are checked separately.
 for(const [w,h] of [[320,568],[360,800],[390,844],[430,932],[844,390]])for(const factor of [1,2]){
 await scale(p,1);await p.setViewportSize({width:w,height:h});await scale(p,factor);
 const result=await p.evaluate(()=>{const root=document.querySelector('#scene-tournament'),scroll=root.querySelector('.qt-scroll'),report={doc:document.documentElement.scrollWidth,scroll:scroll.scrollWidth-scroll.clientWidth,over:[],under:[],targets:[],tableVisible:null,body:root.innerText};for(const n of root.querySelectorAll('.qt-person-name,.qt-role-label,.qt-side-score,.qt-table th,.qt-score-value,.qt-members,.qt-meta,.qt-caption'))if(n.getClientRects().length&&(!n.closest('details:not([open])')||n.closest('summary'))){const box=n.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(n);let rs=Array.from(r.getClientRects());for(const a of rs)if(a.width&&(a.left<box.left-1.1||a.right>box.right+1.1||a.left<0||a.right>innerWidth+1.1)){report.over.push({text:n.textContent,b:[box.left,box.right],t:[a.left,a.right],cls:n.className});break;}}for(const n of root.querySelectorAll('button,summary'))if(n.getClientRects().length){let a=n.getBoundingClientRect();if(a.width<43.9||a.height<43.9)report.targets.push({text:n.innerText,width:a.width,height:a.height});}const tr=root.querySelector('.qt-table tbody tr:last-child');if(tr){const b=tr.getBoundingClientRect(),s=scroll.getBoundingClientRect();report.tableVisible=b.bottom<=s.bottom+1.1;}return report;});
 const reachable=await p.evaluate(()=>{let r=document.querySelector('#scene-tournament'),sc=r.querySelector('.qt-scroll'),last=sc.lastElementChild;let use= sc.scrollHeight>sc.clientHeight+1?sc:r;let previous=use.scrollTop;use.scrollTop=use.scrollHeight;let l=last.getBoundingClientRect(),b=use.getBoundingClientRect();const ok=l.bottom<=b.bottom+2;use.scrollTop=previous;return ok;});const state={v,phase,w,h,factor,reachable,...result};out.push(state);
 if((factor===1&&w===390&&phase!=='completed')||(v===2&&w===320&&factor===2&&phase!=='completed'))await p.screenshot({path:output+'/'+v+'-'+phase+'-'+w+'-'+factor+'.png',animations:'disabled'});
 }

 }
 }
 fs.writeFileSync(output+'/results.json',JSON.stringify(out,null,2));const failures=out.filter(r=>r.scroll>1||r.doc>r.w+1||r.over.length||r.targets.length||!r.reachable);console.log(JSON.stringify({total:out.length,failures:failures.map(r=>({v:r.v,phase:r.phase,w:r.w,h:r.h,factor:r.factor,doc:r.doc,scroll:r.scroll,over:r.over,targets:r.targets,reachable:r.reachable})),visible:out.filter(r=>r.phase==='between'&&r.factor===1).map(r=>[r.v,r.w,r.tableVisible])},null,2));assert.equal(failures.length,0);
 }finally{await ctx.close();await b.close();await s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
