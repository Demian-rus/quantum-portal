'use strict';
// Independently derive every expected ID, including original placeholders whose
// display name has not been superseded by a real collection. No UI source here.
const assert=require('node:assert/strict');
const edition6=require('./_contracts/quality01/catalog-counts.cjs');
const {collections}=require('../content/expansion02/reviewed-source.json');
const placeholders={biology:'Биология',history:'История',culture:'Культура'};
const available=[...Object.keys(edition6).filter(id=>id!=='general'),...collections.filter(c=>c.id!=='cx-new-year').map(c=>c.id)].sort();
const unavailable=Object.entries(placeholders).filter(([,n])=>!collections.some(c=>c.name===n)).map(([id])=>id).sort();
async function assertThemePicker(page){
  const actual=await page.locator('#theme-list button').evaluateAll(nodes=>nodes.map(b=>({id:b.dataset.theme,disabled:b.disabled,visible:b.getClientRects().length>0})));
  assert(actual.every(row=>row.visible),'all catalog entries visible in the unfiltered picker');
  assert.deepEqual(actual.filter(row=>!row.disabled).map(row=>row.id).sort(),available,'complete playable collections, no duplicate labels or holiday shortcut');
  assert.deepEqual(actual.filter(row=>row.disabled).map(row=>row.id).sort(),unavailable,'only intentionally unavailable placeholders');
}
module.exports={assertThemePicker};
