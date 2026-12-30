'use strict';
// Independent of the compiler: enumerate the production selector, including
// Secret's actual methods, every pack, difficulty and built-in prompt form.
// New revisions cannot opt out by changing the build-time source enumerator.
const {createSimulation}=require('./game-simulation.cjs'),w=require('../quality01-words.js'),{validateText,loadInputs}=require('./quality01-build.cjs');
function scan(s=createSimulation(51),approved=loadInputs().approved){
 const result=JSON.parse(s.eval(`JSON.stringify((()=>{
  const sel=pinEditorialSelection(latestGeneralPackSelection()),opts={...options,taskDifficultyPolicy:QuipEditorialSelection.preferences({version:1,choices:Object.fromEntries(QuipEditorialSelection.MODES.map(m=>[m,m==='secret'?'method':'general']))}),promptTypes:['word','phrase','idiom'],songLanguagePolicyVersion:2,songLanguages:['ru','en']};
  const rows=new Map();let pools=0;
  const packs=Object.values(QUIP_CONTENT_PACKS).reduce((a,p)=>{if(p.enabled&&p.version>(a[p.id]||0))a[p.id]=p.version;return a},{});
  for(const [theme,version] of Object.entries(packs)){
   const selection=pinEditorialSelection({id:theme,version}),match={...opts,contentPack:selection};
   for(const [mode,method] of [...QuipEditorialSelection.STORED_MODES.map(m=>[m,null]),...QuipEditorialSelection.METHODS.map(m=>['secret',m])])for(const tier of QuipEditorialSelection.TIERS){
    pools++;for(const row of editorialPoolFor(selection,match,mode,tier,method)){
     // Classify independently by authoritative returned form and actual method.
     const record=editorialRecordForId(match,row.id),type=QuipEditorialSelection.FORMS[record[0]],actual=method||mode,expected={sing:'song',yesno:'person',approx:'number'}[actual];
     // Edition 10 admits a reviewed single word to Sing without retyping the
     // historical ID. Verify the exact explicit RID/text/tier and RU record;
     // all unlisted words and all earlier editions still fail this check.
     const reviewedV10Song=actual==='sing'&&type==='word'&&selection.edition.version===10&&record[4]==='ru'&&
       QUIP_EXPANSION_V10.sing.some(([id,text,level])=>id===row.id&&text===row.text&&level===tier);
     if(expected?type!==expected&&!reviewedV10Song:!['word','phrase','idiom'].includes(type))throw Error('Form/mode mismatch '+row.id+'/'+actual+'/'+type);
     const found=rows.get(row.id);if(found&&(found.text!==(row.text||row.question)||found.type!==type))throw Error('Conflicting identity: '+row.id);
     if(!found)rows.set(row.id,{id:row.id,text:row.text||row.question,type});
    }
   }
  }
  return {version:sel.edition.version,pools,rows:[...rows.values()]};
 })())`));
 const problems=result.rows.flatMap(r=>validateText(r,approved));
 return {version:result.version,pools:result.pools,reachable:result.rows.length,ordinary:result.rows.filter(r=>w.ordinary(r.type)).length,problems};
}
module.exports={scan};
if(require.main===module){
 const result=scan();console.log(JSON.stringify(result,null,2));if(result.problems.length)process.exitCode=1;
}
