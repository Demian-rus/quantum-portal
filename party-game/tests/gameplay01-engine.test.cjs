'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createSimulation}=require('../scripts/game-simulation.cjs');
const plain=value=>JSON.parse(JSON.stringify(value));
test('G01 OFF and []: 10,080 round constructions; zero rule selection calls, zero history changes, zero rewards (8 modes × 2 formats × 3 levels)',()=>{
 const h=createSimulation(713);h.context.verify=(b,label)=>assert.ok(b,label);
 // Instrument the production round assembler; unrelated card pulls are inexpensive
 // fixed witnesses and planners/risk are covered by separate end-to-end games.
 const stats=h.eval(`(() => {
  options.modifierChance=100;options.modes=['secret'];newGame();
  const base=game;
  QuipTeamsEngine.install();
  const teamBase=QuipTeamsEngine.createRecord({...options,complications:false},[['Аня','Саша'],['Глеб','Ира']],{id:'gate-fixture-10080',random:()=>0}).game;
  let calls=0,total=0,totalAssigned=0,totalBonuses=0;
  choosePartyModifier=(...args)=>{calls++;throw Error('disabled selector was called')};
  selectRoundRisk=()=>false;
  let mode,level;
  chooseDifficulty=()=>level;pickMode=()=>getMode(mode);
  pullApproxQuestion=()=>({id:'number-test',question:'Число?',answer:1});
  let serial=0;pullWord=(kind,l,ex,id,identity)=>{identity.cardId='card-'+(++serial);return 'Карточка '+serial;};
  for(const teams of [false,true])for(const disabled of ['off','empty'])for(mode of DEFAULT_MODES)for(level of PARTY_CARD_LEVELS){
    game={...(teams?teamBase:base),awardTo:!teams&&mode==='yesno'?'guesser':'setter',
     modeHistory:[],taskHistory:{partyId:1,seen:['modifier:v3:id:g01-advert','modifier:v2:id:v2-no-r']},
     modifierSettings:sanitizeModifierSettings({groups:disabled==='empty'?[]:QUIP_G01_GROUPS,doubleEnabled:true,doubleChance:100,opponentChoice:true}),complications:disabled==='empty',
     modifierRecent:[{id:'g01-advert',key:'объявление',family:'pitch'}]};
    const before=JSON.stringify([game.modifierRecent,game.taskHistory]);
    for(let i=0;i<105;i++){
      const c=rollOutcome();total++;
      totalAssigned+=c.conditions.length;totalBonuses+=c.modifierPoints;
      verify(!c.complication&&!c.complicationId&&c.points===c.basePoints&&c.modifierVersion===3,mode);
    }
    verify(before===JSON.stringify([game.modifierRecent,game.taskHistory]),'history changed');
  }
  return {total,calls,totalAssigned,totalBonuses}
 })()`);
 assert.deepEqual(plain(stats),{total:10080,calls:0,totalAssigned:0,totalBonuses:0});
});
test('G01 V2 compatibility boundary and immutable V3 decisions; corruption never rewrites the save',()=>{
 const storage=new Map(),h=createSimulation(294,storage);
 h.eval("options.dice=false;options.complications=false;options.modes=['secret'];newGame();roll();game.dice=true;options.dice=true;persist()");
 const raw=storage.get('iskra-party:v1');assert.equal(h.eval('game.current.complication'), '');assert.equal(h.eval('game.current.modifierPoints'),0);
 assert.equal(createSimulation(199,storage).eval('JSON.stringify(game)'),h.eval('JSON.stringify(game)'));
 const spoof=JSON.parse(raw);spoof.game.current.modifierPoints=1;spoof.game.current.points++;storage.set('iskra-party:v1',JSON.stringify(spoof));
 const blocked=createSimulation(11,storage);assert.equal(blocked.eval('storageBlocked'),true);blocked.eval('persist()');assert.equal(storage.get('iskra-party:v1'),JSON.stringify(spoof));
 h.eval("options.complications=true;options.modifierChance=100;options.modes=['talk'];options.dice=false;newGame();roll();game.dice=true;persist()");
 const a=h.eval('JSON.stringify(game.current.conditions)');assert.notEqual(a,'[]');assert.equal(createSimulation(31,storage).eval('JSON.stringify(game.current.conditions)'),a);
 const tainted=JSON.parse(storage.get('iskra-party:v1'));tainted.game.current.conditions[0].criterion='tampered';storage.set('iskra-party:v1',JSON.stringify(tainted));
 assert.equal(createSimulation(21,storage).eval('storageBlocked'),true);
 // Historical V2 Secret is mandatory even when a V2 user selected OFF, with no V3 fields.
 const legacy=new Map(),old=createSimulation(52,legacy);old.eval("options.dice=false;options.complications=false;options.modes=['secret'];newGame();game.modifierCatalogVersion=2;game.modifierSelectionVersion=2;delete game.modifierSettings;roll();game.dice=true;persist()");
 assert.equal(old.eval('game.current.modifierPoints'),1);const restored=createSimulation(53,legacy);assert.equal(restored.eval('JSON.stringify(game)'),old.eval('JSON.stringify(game)'));
 restored.eval("options.dice=false;options.complications=false;options.modes=['secret'];newGame();roll()");
 assert.equal(restored.eval('game.modifierCatalogVersion'),3);assert.equal(restored.eval('game.current.modifierPoints'),0);
});
test('G01 chance boundaries, hard settings, disabled groups and archive release never relax compatibility',()=>{
 const h=createSimulation(2);h.context.verify=(b,label)=>assert.ok(b,label);
 h.eval(`(() => {
  options.modes=['talk'];newGame();const cfg=game.modifierSettings,request={methodId:'talk',modeId:'talk',difficulty:'easy',memory:taskMemory,card:{text:'КАРАНДАШ',type:'word',difficulty:'easy'}};
  for(const chance of [10,20,100]){game.modifierChance=chance;let selected=0;
   for(let i=0;i<100;i++){let c=0;const r=choosePartyModifier(game,request,()=>c++===0?(i+.25)/100:0);selected+=Number(!!r.modifier);}verify(selected===chance,'percentage '+chance);
  }
  const throwRng=()=>{throw Error('disabled RNG')};
  for(const key of ['complications','groups']){game.complications=key!=='complications';game.modifierSettings={...cfg,groups:key==='groups'?[]:cfg.groups};
   verify(choosePartyModifier(game,{...request,modeId:'secret'},throwRng).conditions.length===0,key);}
  game.complications=true;game.modifierSettings={...cfg,groups:['sing']};
  verify(!choosePartyModifier(game,{...request,modeId:'secret'},throwRng).modifier,'incompatible Secret does not roll fallback');
  game.modifierSettings={...cfg,groups:['letters'],difficulty:'easy'};
  const one=choosePartyModifier(game,{...request,modeId:'secret'},()=>0);verify(one.conditions.length&&one.conditions.every(x=>x.groups.join()==='letters'&&x.severity==='easy'),'one category only');
  game.taskHistory=one.taskHistory;game.modifierRecent=one.recent;
  for(let i=0;i<30;i++){const j=choosePartyModifier(game,{...request,modeId:'secret'},Math.random);verify(j.conditions.length===1&&j.conditions[0].groups.join()==='letters','finite Secret over exhaustion');game.taskHistory=j.taskHistory;game.modifierRecent=j.recent;}
  game.modifierSettings={...cfg,difficulty:'mixed'};const pm=QuipGameplayModifiers.pool(game,request);
  for(const g of QUIP_G01_GROUPS){game.modifierSettings={...cfg,groups:cfg.groups.filter(s=>s!==g),difficulty:'mixed'};
   for(const methodId of ['talk','mime','draw','blitz','sing','yesno']){const r={...request,modeId:methodId,methodId};verify(QuipGameplayModifiers.pool(game,r).every(x=>!x.groups.includes(g)),g);}}
  verify(pm.some(x=>x.id==='g01-advert'),'real combined catalog');
 })()`);
});
test('G01 50,040 seeded production draws; real pinned v8 witness for every rule and each permitted pair',()=>{
 const result=require('../scripts/gameplay01-balance.cjs').audit();
 assert.equal(result.choices,50040);assert.equal(result.single+result.double+result.none,result.choices);
 assert.equal(result.reachable,result.activeRules);assert.equal(result.pairs.length,5);
 assert.ok(result.double>0&&result.byRole.performer>0&&result.byRole.guesser>0);
});
