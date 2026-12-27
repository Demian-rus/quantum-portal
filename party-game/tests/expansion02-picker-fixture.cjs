'use strict';
// Independently derive every expected ID, including original placeholders whose
// display name has not been superseded by a real collection. No UI source here.
const assert=require('node:assert/strict');
const edition6=require('./_contracts/quality01/catalog-counts.cjs');
const v7=require('../content/expansion02/reviewed-source.json').collections;
const v8=require('../content/expansion021/reviewed-source.json').collections;
const placeholders={biology:'Биология',history:'История',culture:'Культура'};
function expected(collections,holidayInMix){const available=[...Object.keys(edition6).filter(id=>id!=='general'),...collections.filter(c=>holidayInMix||c.id!=='cx-new-year').map(c=>c.id)].sort();
const unavailable=Object.entries(placeholders).filter(([,n])=>!collections.some(c=>c.name===n)).map(([id])=>id).sort();
return {available,unavailable};}
async function assertThemePicker(page){
  const mix=await page.locator('#mix-manage').count()>0,{available,unavailable}=expected(mix?v8:v7,mix);
  const actual=await page.locator('#theme-list button').evaluateAll(nodes=>nodes.map(b=>({id:b.dataset.theme,name:b.querySelector('strong')?.textContent?.trim().toLocaleLowerCase('ru'),disabled:b.disabled,visible:b.getClientRects().length>0})));
  assert(actual.every(row=>row.visible),'all catalog entries visible in the unfiltered picker');
  assert.deepEqual(actual.filter(row=>!row.disabled).map(row=>row.id).sort(),available,'complete playable collections, including New Year only where mix supports it');
  assert.equal(new Set(actual.map(row=>row.name)).size,actual.length,'No duplicate visible theme labels');
  assert.deepEqual(actual.filter(row=>row.disabled).map(row=>row.id).sort(),unavailable,'only intentionally unavailable placeholders');
}
// The old single-theme picker advanced immediately. v8 is intentionally a
// sticky draft, so a test choosing exactly one theme must explicitly commit it.
async function chooseSingleTheme(page,id){
  const confirm=page.locator('#mix-manage'),tile=page.locator('[data-theme="'+id+'"]:enabled');
  if(await confirm.isVisible()){
    if(await confirm.isEnabled()){await confirm.click();await page.locator('#mix-clear').click();await page.locator('#mix-manager .qux-done').click();}
    await tile.click();assert.equal(await tile.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#theme-list [aria-pressed="true"]').count(),1);
    await page.locator('#wizard-next').click();
    assert.equal(await page.evaluate(()=>options.contentPack.id),id,'Applied single source, no stale draft');
  }else await tile.click();
}
module.exports={assertThemePicker,chooseSingleTheme};
