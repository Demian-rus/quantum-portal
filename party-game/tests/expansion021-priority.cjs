'use strict';
// One fresh 100-turn party vs repeated sessions, fixed content/selector and RNG.
const {createSimulation}=require('../scripts/game-simulation.cjs'),fs=require('node:fs'),path=require('node:path');
const output={description:'Three themes, talk/easy. Ten 100-turn parties with persistent history. Same seed for paired balanced/priority runs. Single seed is a reproducible example, not a population-confidence estimate.'};
for(const prioritized of [false,true]){const h=createSimulation(14829226);h.context.prioritized=prioritized;output[prioritized?'priority':'balanced']=JSON.parse(h.eval(`newGame();JSON.stringify((()=>{
const api=QuipExpansion08,ids=['cx-new-year','cx-kitchen','cx-actions'],mix=pinEditorialSelection(api.compose(ids,prioritized?ids[0]:null)),cfg={...game,contentPack:mix,modes:['talk'],promptTypes:['word']},rs=editorialPoolFor(mix,cfg,'talk','easy');let memory=freshTaskMemory();const parties=[];
for(let i=0;i<10;i++){let st=startTaskHistory(memory),n=Object.fromEntries(ids.map(id=>[id,0])),seen=new Set();for(let j=0;j<100;j++){const draw=api.select(rs,mix,st.history,st.memory);if(seen.has(draw.record.id))throw Error('Repeated within party');seen.add(draw.record.id);n[draw.theme]++;st.history=draw.history;}parties.push(n);memory=archiveTaskHistory(st.memory,st.history);}
return{fresh:parties[0],subsequentNine:parties.slice(1).reduce((s,n)=>s+n[ids[0]],0)/900,parties};})())`));}
console.log(JSON.stringify(output,null,2));if(process.env.QUIP_EVIDENCE_DIR)fs.writeFileSync(path.join(process.env.QUIP_EVIDENCE_DIR,'priority-diagnostic.json'),JSON.stringify(output,null,2));
