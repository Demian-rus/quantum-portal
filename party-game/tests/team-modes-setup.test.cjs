'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSimulation}=require('../scripts/game-simulation.cjs');
const plain=v=>JSON.parse(JSON.stringify(v));
const make=()=>{const h=createSimulation(37);h.eval('QuipTeamsEngine.install()');return h;};
const all=['talk','mime','draw','sing','yesno','secret','blitz','approx'];
test('format setup guard uses the same engine policy for direct insertion and empty lists',()=>{
 const h=make();
 assert.deepEqual(plain(h.eval("filterSetupFormatModes({...options,modes:DEFAULT_MODES.slice()}).modes")),all);
 assert.deepEqual(plain(h.eval("filterSetupFormatModes({...options,modes:['approx'],playFormat:'teams-2x2'}).modes")),[]);
 assert.deepEqual(plain(h.eval("filterSetupFormatModes({...options,modes:DEFAULT_MODES.slice(),playFormat:'teams-2x2'}).modes")),all.slice(0,-1));
 h.eval("options=QuipTeamsEngine.optionsFor({...options,modes:['approx']});");
 assert.deepEqual(plain(h.eval('options.modes')),[]);
 assert.equal(h.eval("selectSetupMode('approx',true)"),false);
 assert.deepEqual(plain(h.eval('options.modes')),[]);
 assert.equal(h.eval("selectSetupMode('talk',true)"),true);
 assert.deepEqual(plain(h.eval('options.modes')),['talk']);
 assert.equal(h.eval("selectSetupMode('approx',true)"),false);
});
test('explicit team presets cannot restore numerical tasks, and duel presets remain unchanged',()=>{
 const h=make();
 assert.deepEqual(plain(h.eval("optionsForPartyPreset('classic-duel',3,{modes:['approx']}).modes")),['approx']);
 assert.deepEqual(plain(h.eval("optionsForPartyPreset('classic-duel',3,{modes:['approx'],playFormat:'teams-2x2'}).modes")),[]);
 assert.deepEqual(plain(h.eval("optionsForPartyPreset('classic-duel',3,{modes:DEFAULT_MODES.slice(),playFormat:'tournament'}).modes")),all.slice(0,-1));
 assert.equal(h.eval("optionsForPartyPreset('classic-duel',3,{awardTo:'guesser'}).modes.includes('approx')"),true);
});
test('theme preferences applied during a team draft still cannot reintroduce approx',()=>{
 const h=make();
 const result=h.eval(`const draft=QuipTeamsEngine.optionsFor({...options,modes:DEFAULT_MODES.slice()});
 const destination=latestGeneralPackSelection(),key=destination.id+'@'+destination.version;
 const raw={...draft,contentPack:{id:'geography',version:1},packPreferences:{[key]:{modes:['approx'],promptTypes:['word']}}};
 filterSetupFormatModes(packSetupSettings(destination,raw)).modes`);
 assert.deepEqual(plain(result),[]);
});
