'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {createSimulation}=require('../scripts/game-simulation.cjs');
test('card difficulty is the exact quip@9 per-method level, independent of round difficulty and RNG',()=>{
 const h=createSimulation(10);
 const r=h.eval(`newGame();game.contentPack={...game.contentPack,edition:{id:'quip',version:9,digest:QUIP_EXPANSION_V9.digest}};(()=>{const levels=['easy','medium','hard'],modes=['talk','mime','draw','blitz'],bad=[],examples=[];let total=0;
 Math.random=()=>{throw Error('presentation RNG')};
 for(const [id,word,,codes,secret]of QUIP_EXPANSION_V9.rows)for(const mode of modes){const expected=levels[Number(codes[QuipEditorialSelection.STORED_MODES.indexOf(mode)])-1]??null;
 const c={cardId:id,word,modeId:mode,methodId:mode,difficulty:'hard'},actual=taskCardDifficulty(game,c);total++;if(expected!==actual)bad.push([id,mode,expected,actual]);
 if(secret&&mode!=='blitz'&&expected){const s=taskCardDifficulty(game,{...c,modeId:'secret'});if(s!==expected)bad.push([id,'secret',mode,expected,s]);}
 if(mode==='mime'&&expected&&expected!==taskCardDifficulty(game,{...c,modeId:'talk'})&&examples.length<3)examples.push([word,expected,taskCardDifficulty(game,{...c,modeId:'talk'})]);}
 return {total,bad,examples}})()`);
 assert.equal(r.total,2234*4);assert.deepEqual(JSON.parse(JSON.stringify(r.bad)),[]);assert(r.examples.length);console.log('Card-specific examples',JSON.stringify(r.examples));
});
test('pinned real pools agree with label, including old v8, singing, people, mixed and secret',()=>{
 const h=createSimulation(11);
 const r=h.eval(`newGame();(()=>{const old={...game.contentPack,edition:{id:'quip',version:8,digest:QUIP_EXPANSION_V8.digest}},curr=game.contentPack,levels=['easy','medium','hard'],modes=['talk','mime','draw','sing','yesno','blitz'],bad=[];let checks=0;
 const settings={...game,promptTypes:['word','phrase','idiom'],songLanguages:['ru','en'],taskDifficultyPolicy:QuipEditorialSelection.preferences({version:1,choices:Object.fromEntries(QuipEditorialSelection.MODES.map(m=>[m,m==='secret'?'method':'general']))})};
 for(const selection of [old,curr])for(const method of modes)for(const tier of levels)for(const mode of (method==='blitz'?[method]:[method,'secret'])){
 const list=editorialPoolFor(selection,settings,mode,tier,mode==='secret'?method:null);for(const row of list.slice(0,12)){
 const c={word:row.text,cardId:row.id,modeId:mode,methodId:method,difficulty:tier==='hard'?'easy':'hard'};const got=taskCardDifficulty({...game,contentPack:selection},c);checks++;if(got!==tier)bad.push([selection.edition.version,row.id,mode,method,tier,got]);}}
 return {checks,bad}})()`);
 assert(r.checks>300);assert.deepEqual(JSON.parse(JSON.stringify(r.bad)),[]);
});
test('hidden markup is byte-identical across levels and stale/unknown identities never fabricate a level',()=>{
 const h=createSimulation(17);const result=h.eval(`options.dice=false;newGame();roll();(()=>{const base=game.current,states=[],labels=[],before=JSON.stringify(game);const ids=['cx03-000023','cx03-000010','cx03-001277'];
 for(const id of ids){const row=QUIP_EXPANSION_V9.rows.find(x=>x[0]===id);game.current={...base,cardId:id,word:row[1],modeId:'talk',methodId:'talk',visible:true};states.push(taskMarkup(true));labels.push(taskMarkup(false));}
 game.current=base;const missing=taskCardDifficulty(game,{...base,cardId:'does-not-exist'}),unpinned=taskCardDifficulty({...game,contentPack:{id:'general',version:1}},base),bad=taskCardDifficulty({...game,contentPack:{...game.contentPack,edition:{...game.contentPack.edition,digest:'bad'}}},base);
 game.current.visible=true;coverCurrentTask();const covered=taskMarkup(false);game.current.visible=base.visible;return {states,labels,missing,unpinned,bad,covered}})()`);
 assert.equal(new Set(result.states).size,1);assert(!result.states[0].includes('challenge-difficulty'));assert.match(result.labels[0],/Легко/);assert.match(result.labels[1],/Средне/);assert.match(result.labels[2],/Сложно/);assert(!result.covered.includes('challenge-difficulty'));assert.equal(result.missing,null);assert.equal(result.unpinned,null);assert.equal(result.bad,null);
});
test('exact approved display-only delta: all other runtime bytes remain CE03.1; arbitrary mutations not normalized',()=>{
 const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
 const {root,base,reviewed,reviewedTests,sha,undo}=require('./_contracts/card-difficulty/source-contract.cjs'),git=(...a)=>cp.execFileSync('git',a,{cwd:root,encoding:'utf8',maxBuffer:40e6});
 const next=require('./_contracts/tournament01/source-contract.cjs');
 const paths=[...new Set([...git('diff','--name-only',base,'--','party-game').trim().split('\n'),...git('ls-files','--others','--exclude-standard','party-game').trim().split('\n')])].filter(p=>p&&!/^party-game\/(?:tests|docs|scripts)\//.test(p)).sort();
 assert.deepEqual(paths,[...new Set([...reviewed,...next.reviewed,...require('./_contracts/expansion04/source-contract.cjs').runtime].map(r=>r.path))].sort());
 for(const row of [...reviewed,...reviewedTests]){const data=next.undo(fs.readFileSync(path.join(root,row.path)));assert.equal(sha(data),row.after,row.path);assert.equal(sha(undo(data.toString('utf8'))),row.before,row.path);assert.notEqual(sha(undo(data.toString('utf8')+'/* extra */')),row.before,row.path);}
 const old=git('show',base+':party-game/content/expansion03/reviewed-source.json');assert.equal(fs.readFileSync(path.join(root,'party-game/content/expansion03/reviewed-source.json'),'utf8'),old);assert.equal(JSON.parse(old).rows.length,2234);
});
