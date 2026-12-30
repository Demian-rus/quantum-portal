'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path');
const {createSimulation}=require('../scripts/game-simulation.cjs');
const clean=/(физически недоступ|альтернатив[ауы]|вместо этого|если неудоб|если это неудоб|если удобно|если такой возможности|удобн(?:ое|ую) положение)/iu;
test('148 active stable IDs and every finite parameter are covered by separate clean presentation; immutable snapshots',()=>{
 const h=createSimulation(10);
 const result=h.eval(`(()=>{const failures=[],rows=QuipGameplayModifiers.rows();let count=0;const letters=s=>s.toLocaleUpperCase('ru').match(/[А-ЯЁ]+/gu)||[];
 for(const r of rows){let ps=r.parameter?QuipGameplayWords.parameterSets[r.parameter].flatMap(a=>r.parameter==='opponent'?[{choices:a,selected:null},...a.map(selected=>({choices:a,selected}))]:[{letters:a}]):r.mechanic==='blitz-initial-pair'?QuipGameplayWords.parameterSets.two.map(letters=>({letters})):r.mechanic==='blitz-success-methods'?[{methods:['talk','draw','talk']},{methods:['draw','talk','draw']}]:[{}];for(const params of ps){const row={...r,params};const before=JSON.stringify(row),v=QuipModifierCards.describe(row,{});count++;if(!v?.title||!v.rule||!v.example||JSON.stringify(row)!==before)failures.push([r.id,params,v]);if(params.letters&&r.parameter!=='opponent'){const text=v.example.split(': ').at(-1);const w=letters(text),a=params.letters;let correct=true;
 if(['one','two','three'].includes(r.parameter)||r.mechanic==='blitz-initial-pair')correct=w.every(x=>!a.includes(x[0]));
 if(['contains','vowel','either'].includes(r.parameter))correct=w.every(x=>a.every(l=>!x.includes(l)));
 if(r.parameter==='end')correct=w.every(x=>!a.includes(x.at(-1)));
 if(r.parameter==='start')correct=w[0]?.[0]===a[0];
 if(r.parameter==='alternate')correct=text.split(' → ').every((x,i)=>letters(x)[0]?.[0]===a[i%2]);
 if(!correct)failures.push([r.id,params,v.example]);}
 }}return {count,active:rows.length,failures,all:rows.map(r=>QuipModifierCards.describe({...r,params:{letters:['К'],methods:['talk','draw','talk']}},{}))}})()`);
 assert.equal(result.active,148);assert.equal(result.count,299);assert.deepEqual(JSON.parse(JSON.stringify(result.failures)),[]);
 for(const card of result.all)assert.doesNotMatch([card.title,card.rule,card.example].join(' '),clean);
});
test('all static cards have reviewed secondary examples; forced answer collisions never display the blocked teaching word',()=>{
 const h=createSimulation(7),missing=h.eval(`(()=>{const miss=[];const normal=QuipModifierCards.normalize;const all=new Set(PARTY_CARDS.map(x=>normal(x.text)));for(const [id,e] of Object.entries(QUIP_MODIFIER_CARD_DATA)){if(e[2].length<2)miss.push([id,'no alternate']);for(const w of new Set(normal(e[2][0]).split(' '))){if(!all.has(w))continue;const v=QuipModifierCards.describe({id},{word:w});if(!v.example||(' '+normal(v.example)+' ').includes(' '+w+' '))miss.push([id,w]);}}return miss})()`);
 assert.deepEqual(JSON.parse(JSON.stringify(missing)),[]);
});
test('all five permitted pairs expose two independent cards and examples without altering snapshots',()=>{
 const h=createSimulation(10);
 const pairs=h.eval(`(()=>QuipGameplayModifiers.pairs.map(ids=>{const rows=QuipGameplayModifiers.rows();const conditions=ids.map(id=>({...rows.find(r=>r.id===id),params:id==='g01-initial-one'?{letters:['К']}:id==='v2-no-r'?{letters:['Р']}:{}}));const c={modifierVersion:3,conditions,word:'СНЕГ',complication:conditions.map(r=>r.text).join(' · ')};const raw=JSON.stringify(c),cards=conditions.map(r=>QuipModifierCards.describe(r,c));return {ids,cards,unchanged:raw===JSON.stringify(c)};}))()`);
 assert.equal(pairs.length,5);for(const p of pairs){assert(p.unchanged);assert.equal(p.cards.length,2);assert(p.cards.every(c=>c.title&&c.rule&&c.example));assert.notEqual(p.cards[0].title,p.cards[1].title);}
});
test('exact v130 runtime manifest; original v129 engine, content, and saved data formats unchanged',()=>{
 const e=require('./_contracts/expansion03/source-contract.cjs'),c=require('./_contracts/modifier-cards/source-contract.cjs'),{root,base,reviewed,reviewedTests,sha,undo}=c,git=(...a)=>cp.execFileSync('git',a,{cwd:root,encoding:'utf8',maxBuffer:30e6});
 const paths=[...new Set([...git('diff','--name-only',base,'--','party-game').trim().split('\n'),...git('ls-files','--others','--exclude-standard','party-game').trim().split('\n')])].filter(s=>s.startsWith('party-game/')&&!/^party-game\/(?:tests|docs|scripts)\//.test(s)&&/\.(?:js|css|html|json|webmanifest|svg|woff2?|png|webp)$/.test(s)).sort();
 assert.deepEqual(paths,[...new Set([...reviewed,...e.reviewed,...require('./_contracts/card-difficulty/source-contract.cjs').reviewed,...require('./_contracts/tournament01/source-contract.cjs').reviewed,...require('./_contracts/expansion04/source-contract.cjs').runtime.filter(x=>/\.(?:js|css|html|json|webmanifest|svg|woff2?|png|webp)$/.test(x.path))].map(r=>r.path))].sort());
 for(const row of [...reviewed,...reviewedTests]){const original=fs.readFileSync(path.join(root,row.path)),data=Buffer.from(e.undo(original.toString('utf8')));assert.equal(sha(data),row.after,row.path);if(row.before){assert.equal(sha(undo(data.toString('utf8'))),row.before,row.path);assert.notEqual(sha(undo(data.toString('utf8')+'/* extra */')),row.before,row.path);}}
 for(const name of ['gameplay-modifiers.js','gameplay01-words.js','gameplay01-modes.js','modifiers.js','modifiers-v2.js','round-selection.js','round-settlement.js','timer-controller.js','team-engine.js','storage-controller.js','precache-v129.json','manifest.webmanifest','catalog-expansion-v8.js','editorial-release-v8.js'])assert.equal(sha(require('./_contracts/tournament01/source-contract.cjs').undo(fs.readFileSync(path.join(root,'party-game',name)))),sha(cp.execFileSync('git',['show',base+':party-game/'+name],{cwd:root,maxBuffer:40e6})),name);
});
