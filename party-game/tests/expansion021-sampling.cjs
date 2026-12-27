'use strict';
// Real candidate selector with deterministic PRNG, not a population spreadsheet.
// Also report legal alternative proposals on the identical eligible union.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{createSimulation}=require('../scripts/game-simulation.cjs');
const h=createSimulation(14829226),per=Number(process.env.QUIP_TEST_DRAWS||8400);
h.context.per=per;
const obj=JSON.parse(h.eval(`newGame();JSON.stringify((()=>{
 const api=QuipExpansion08,all=[...api.packs.map(p=>p.id),...api.legacy],ny='cx-new-year',mixes=[
 [ny,'cx-kitchen'],[ny,'cx-actions'],[ny,'cx-emotions'],[ny,'cx-sport'],[ny,'cx-kitchen','cx-actions'],
 ['cx-tech','cx-cars','cx-video-games'],['cx-space','cx-fantasy','science'],['cx-nature','animals','geography'],
 [...all].sort((a,b)=>a.localeCompare(b)).filter((a,i)=>i%3===0).slice(0,5),[...all].sort((a,b)=>a.localeCompare(b)).filter((a,i)=>i%2===0).slice(0,10),all,
 [...all].sort((a,b)=>api.size(a)-api.size(b)).filter((_,i,a)=>i===0||i===a.length-1)
 ];const results=[];if(mixes[8].length!==5||mixes[9].length!==10)throw Error('Missing topics');
 for(const ids of mixes){if(!ids.every(id=>all.includes(id))){results.push({ids,notApplicable:'topic not installed'});continue;}
 const choice=api.compose(ids),priorityChoice=api.compose(ids,ids[0]),s=pinEditorialSelection(choice),sp=pinEditorialSelection(priorityChoice),cfg={...game,contentPack:s,promptTypes:['word'],awardTo:'guesser',modes:['talk','mime','draw','blitz','secret'],taskDifficultyPolicy:QuipEditorialSelection.preferences({version:1,choices:Object.fromEntries(QuipEditorialSelection.MODES.map(m=>[m,m==='secret'?'method':m==='blitz'?'all':'general']))})};
 const {union}=api.selectionInfo(choice),seen=new Set(),modes={},worst={};let memory=freshTaskMemory(),state=startTaskHistory(memory),seenIds=new Set(),emitted=0,repeat=0,fair=0,covered=new Set(),priorTrace=0,shows=0;
 const sampled=Object.fromEntries(ids.map(id=>[id,0])),byPriority={...sampled};
 const common=editorialPoolFor(s,cfg,'talk','easy'),parts=api.partition(common,api.selectionInfo(choice)).parts;
 const uniform=Object.fromEntries([...parts].map(([k,l])=>[k,l.length/common.length])),equal=Object.fromEntries([...parts].map(([k,l])=>[k,l.length?1/[...parts].filter(([a,b])=>!!b.length).length:0]));
 const slots=[['talk',null],['mime',null],['draw',null],['blitz',null],['secret','talk'],['secret','mime'],['secret','draw']];
 const comparison={};const standardPool=common,nonempty=[...parts].filter(([id,rs])=>rs.length),owner=api.partition(common,api.selectionInfo(choice)).owners;
 for(const policy of ['uniform-union','equal-topic','soft-balance','soft-priority']){const c=Object.fromEntries(ids.map(id=>[id,0]));let st=startTaskHistory(freshTaskMemory()),t=0,repeat=0,prevGroup=null,adjacent=0,classified=0;for(let j=0;j<800;j++){
  if(j&&j%40===0)st=startTaskHistory(archiveTaskHistory(st.memory,st.history));let r;
  if(policy.startsWith('soft-')){const pick=api.select(common,policy==='soft-priority'?sp:s,st.history,st.memory);st.history=pick.history;r=pick.record;}
  else{const used=new Set(st.history.seen),old=new Map(st.memory.seen),m=st.memory.parties;
  const fresh=row=>selectionRecordKeys(row).every(k=>!used.has(k)&&!m.includes(old.get(k)));for(let n=0;n<16;n++){const bucket=policy==='equal-topic'?nonempty[(Math.random()*nonempty.length)|0][1]:standardPool;const trial=bucket[(Math.random()*bucket.length)|0];if(fresh(trial)){r=trial;break;}}
  if(!r){const ex=selectHistoryRecord(common,st.history,st.memory);r=ex.record;st.history=ex.history;if(ex.exhausted)repeat++;}else st.history=rememberTaskKeys(st.history,selectionRecordKeys(r));}
  c[owner.get(r.id)]++;const gr=api.group(r.id);if(gr&&prevGroup){classified++;if(gr===prevGroup)adjacent++;}prevGroup=gr;t++;}
  comparison[policy]={actualDraws:t,byTopic:c,adjacentClassified:adjacent,knownTransitions:classified};
 }
 let min=Infinity,first20=new Set,first20Total=0,first20Count=0,adj=0,known=0,last=null;const tierCounts={easy:0,medium:0,hard:0};for(let i=0;i<per;i++){if(i&&i%100===0){memory=archiveTaskHistory(state.memory,state.history);state=startTaskHistory(memory);seenIds.clear();}
 const s0=(i%2===0)?s:sp,[m,method]=slots[(i/2|0)%slots.length],tier=['easy','medium','hard'][(i/14|0)%3],rs=editorialPoolFor(s0,cfg,m,tier,method);if(!rs.length)continue;
 const old=state.history,res=api.select(rs,s0,old,state.memory),r=res.record;state.history=res.history;emitted++;
 if(!union.has(r.id)||!res.theme||!ids.includes(res.theme))throw Error('external card or owner');
 if(seenIds.has(r.id)){repeat++;if(!res.exhausted)throw Error('unjustified repeat');if(rs.some(other=>!seenIds.has(other.id)&&!old.seen.includes('prompt:text:'+editorialTaskKey(other))))throw Error('unused card bypassed');}seenIds.add(r.id);seen.add(r.id);covered.add(res.theme);if(i%100===0)first20.clear();if(i%100<20)first20.add(res.theme);if(i%100===19){first20Total+=first20.size;first20Count++;}tierCounts[tier]++;
 const g=api.group(r.id);if(g&&last){known++;if(g===last)adj++;}last=g;
 const counter=i%2===0?sampled:byPriority;counter[res.theme]++;if(i%2!==0){shows++;priorTrace+=res.theme===ids[0];}
 const key=m+(method?':'+method:'');modes[key]=(modes[key]||0)+1;worst[key]=Math.min(rs.length,worst[key]??Infinity);min=Math.min(min,rs.length);}
 results.push({ids,actualSelections:emitted,canonicalUnion:union.size,meanFirst20Themes:first20Count?first20Total/first20Count:null,tierCounts,comparison,uniqueDraws:seen.size,playedThemes:covered.size,repeats:repeat,minCompatible:min,perMode:modes,minimumByMode:worst,uniformProposal:uniform,equalThemeProposal:equal,actualBalanced:sampled,actualPriority:byPriority,priorityObserved:shows?priorTrace/shows:0,adjacentKnownGroup:adj,groupTransitions:known});
 }
 return {edition:game.contentPack.edition,goal:'Balanced proposals weight compatible exclusive topic buckets by n^0.18; optionally 60% main vs 40% collectively; history and previous parties take precedence.',scope:'production sample per match, 100 picks, 10 party memory; 7 ordinary/Secret mode-method pairs and three turn-linked difficulty tiers (Blitz all tiers, Secret by actual method); odd/even balance vs chosen priority; alternatives simulated in 800 additional actual draws per policy per mixture; hard history rules shared; proposal baselines analytic on same talk union; diagnostic not human play.',results,total:results.reduce((n,r)=>n+(r.actualSelections||0),0)};
})())`));console.log(JSON.stringify({version:obj.edition.version,total:obj.total,mixtures:obj.results.filter(r=>r.actualSelections).length}));if(!process.env.QUIP_TEST_DRAWS)assert(obj.total>=100000);
if(process.env.QUIP_EVIDENCE_DIR){fs.mkdirSync(process.env.QUIP_EVIDENCE_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.QUIP_EVIDENCE_DIR,'sampling.json'),JSON.stringify(obj,null,2));}
