'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict'),test=require('node:test');
const {normalizeIntegration}=require('./_contracts/ge01-integration/source-contract.cjs');
const {normalizeInfra}=require('./_contracts/ge01-infra/source-contract.cjs');
const {normalizeEngine}=require('./_contracts/ge01-engine/source-contract.cjs');
const {createSimulation}=require('../scripts/game-simulation.cjs');
const prior='d50fc928dfdf97049f20751c6426778224236da5';
const files=['index.html','sw.js','app.js','card-reports-view.js','responsive-layout.css','timer-view.js','timer-controller.js','session-restoration.js','task-history.js','round-selection.js'];
test('GE01 merged application: exact known changes preserve the v123 contract; extra edits are not normalized',()=>{
 for(const f of files){const s=fs.readFileSync('party-game/'+f,'utf8'),before=cp.execFileSync('git',['show',prior+':party-game/'+f],{encoding:'utf8'}),norm=s=>normalizeEngine(normalizeInfra(normalizeIntegration(s)));
  assert.equal(norm(s),before,f);assert.notEqual(norm(s+'/* unrelated */'),before,f);
 }
 const html=fs.readFileSync('party-game/index.html','utf8'),sw=fs.readFileSync('party-game/sw.js','utf8');
 for(const m of html.matchAll(/(?:src|href)="(\.\/[^"?# ]+\?v=\d+)"/g))assert(sw.includes("'"+m[1]+"'"),m[1]);
});
test('GE01 actual v4 records: all selected IDs are reachable and category/theme/language/difficulty match',()=>{
 const h=createSimulation(61,new Map(),require('./_contracts/quality01-historical.cjs').v5root()),read=s=>JSON.parse(h.eval('JSON.stringify('+s+')'));
 h.eval("options.modes=['talk'];newGame();game.taskDifficultyPolicy={version:1,choices:{talk:'general',mime:'general',draw:'general',sing:'general',yesno:'general',secret:'method',blitz:'general',approx:'general'}};game.promptTypes=['word','phrase','idiom'];game.songLanguagePolicyVersion=2;game.songLanguages=['ru','en'];");
 assert.equal(h.eval('game.contentPack.edition.version'),5);
 // Check the retained v4 edition against its exact historical contract.
 h.eval('game.contentPack.edition={id:"quip",version:4,digest:QUIP_CATALOG_DELTA_V4.digest}');
 assert.equal(h.eval('game.contentPack.edition.version'),4);
 const data=read('QUIP_CATALOG_DELTA_V4'),themes=read('QUIP_EDITORIAL_EDITION_V2.themes'),modes=read('QuipEditorialSelection.STORED_MODES');
 const reached=new Set(),newIDs=new Set(data.rows.map(r=>r[0]));
 for(const theme of ['general',...themes])for(const [i,mode] of modes.entries())for(const [j,tier]of ['easy','medium','hard'].entries()){
  const sel={selectionPolicyVersion:2,pack:{id:theme,version:h.eval('QUIP_EDITORIAL_PACK_VERSIONS_V2['+JSON.stringify(theme)+']')},excluded:[],edition:{id:'quip',version:4,digest:data.digest},promptRevisionVersion:1};
  const allowed=h.eval('QUIP_EDITORIAL_EDITION_V2.catalogs['+JSON.stringify(theme)+'].allowedModes.includes('+JSON.stringify(mode)+')');
  const expected=data.rows.filter(r=>allowed&&(theme==='general'||r[2]===theme)&&Number(r[3][i])===j+1).map(r=>r[0]);
  h.eval('globalThis.geSel=JSON.parse('+JSON.stringify(JSON.stringify(sel))+');globalThis.geMode='+JSON.stringify(mode)+';globalThis.geTier='+JSON.stringify(tier));
  const actual=read('editorialPoolFor(geSel,game,geMode,geTier).map(r=>r.id)').filter(id=>newIDs.has(id));
  assert.deepEqual(actual,expected,theme+' '+mode+' '+tier);if(theme==='general')actual.forEach(id=>reached.add(id));
 }
 assert.equal(reached.size,data.rows.length);assert.equal(h.eval('editorialCategoryCounts(game.contentPack).total'),12719+data.rows.length);
 h.eval('globalThis.geV3={...game,contentPack:{...game.contentPack,edition:{id:"quip",version:3,digest:QUIP_CATALOG_DELTA.digest}}};');
 for(const tier of ['easy','medium','hard'])for(const [mode,method] of [['yesno',null],['secret','yesno']]){
  const get=which=>read('editorialPool('+which+','+JSON.stringify(mode)+','+JSON.stringify(tier)+','+JSON.stringify(method)+').map(r=>r.id)');
  assert.deepEqual(get('game'),get('geV3'),'Данетки: '+mode+' '+tier);
 }
});
