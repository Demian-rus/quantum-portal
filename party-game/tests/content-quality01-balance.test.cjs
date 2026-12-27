'use strict';
// Quantitative regressions over the actual selector and rules; no hand-authored
// pool, new game rule, shared device, elapsed-time assumption or external URL.
const test=require('node:test'),assert=require('node:assert/strict');
const {matrix,games}=require('../scripts/content-quality-balance.cjs');
const {v5root,v6root}=require('./_contracts/quality01-historical.cjs');
const archive=require('../content/quality01/archive.json');
let baseline,current;
test('all 96 mode/catalog/tier cells compared with shipped v5; protected pools retain ordered IDs and historical theme constraints',()=>{
 baseline=matrix(5,v5root());current=matrix(6,v6root());assert.equal(baseline.edition.version,5);assert.equal(current.edition.version,6);
 assert.deepEqual(Object.keys(current.catalogs),['general','animals','geography','science']);
 for(const [name,after] of Object.entries(current.catalogs)){
  const before=baseline.catalogs[name];assert.equal(Object.keys(after.cells).length,8);
  for(const mode of ['sing','yesno','approx'])assert.deepEqual(after.cells[mode],before.cells[mode],name+'/'+mode);
  for(const mode of Object.keys(after.cells))for(const [i,pool] of after.cells[mode].entries()){
   assert.equal(typeof pool.available,'boolean');assert.equal(pool.minimum,before.cells[mode][i].minimum);
   assert(!before.cells[mode][i].available||pool.available,'Previously viable pool became inaccessible: '+[name,mode,i]);
   if(pool.available)assert(pool.labels>=pool.minimum);
  }
  // Separately preserve each previously viable form-only selector: choosing
  // just idioms instead of the default combined pool is a supported option.
  for(const [form,modes] of Object.entries(before.ordinaryByRequestedForm))for(const [mode,levels] of Object.entries(modes))for(const [i,n] of levels.entries()){
   const minimum=before.cells[mode][i].minimum;
   if(n>=minimum)assert(after.ordinaryByRequestedForm[form][mode][i]>=minimum,'Previously viable form-only pool lost: '+[name,form,mode,i]);
  }
  assert(after.defaultBlitz>=3);assert.equal(after.exhaustionProbe.stillUnusedEligible,false);
 }
 assert.equal(beforeComparisonCount(),96);
 function beforeComparisonCount(){return Object.values(baseline.catalogs).flatMap(x=>Object.values(x.cells)).flat().length;}
});
test('two 100-turn mixed-difficulty matches select only nonarchived IDs, cover all eight modes, survive a round-47 restoration and do not repeat texts or IDs',()=>{
 const s=games({sourceRoot:v6root(),rejectedIds:archive.map(r=>r.id)});assert.deepEqual(s.map(g=>g.format),['1x1','2x2']);
 for(const game of s){assert.equal(game.edition,6);assert.equal(game.turns,100);assert(Object.keys(game.modes).length===8&&game.modes.blitz>0);assert(game.draws>100);assert.equal(game.uniqueIDs,game.draws);assert.equal(game.repeatTexts,0);assert.equal(game.round47Restored,true);}
});
