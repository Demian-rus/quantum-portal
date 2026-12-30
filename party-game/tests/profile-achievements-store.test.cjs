'use strict';
// v134 profile receipts, preferences and backup envelope. The native
// tournament service remains responsible for the IDB transaction; the
// injected read provider here exercises the profile/backup boundary.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),T=require('../tournament-storage.js'),M=require('../tournament-math.js');
const KEY='kvip-player-profiles:v1',RESTORE='kvip-player-profiles:import-recovery:v1',PENDING='kvip-player-profiles:import-pending:v1';
const clone=v=>JSON.parse(JSON.stringify(v));
function harness(storage=new Map()){
  const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
  const c=vm.createContext({crypto:require('node:crypto').webcrypto,Date,console,TextEncoder,localStorage});
  let queue=Promise.resolve(),history=[],hook=null;
  c.QuipTournamentStorage={
    validateCompletedHistory:T.validateCompletedHistory,mergeCompletedHistory:T.mergeCompletedHistory,
    withProfileLock:fn=>{const job=queue.then(fn);queue=job.catch(()=>{});return job;},
    create:({readProfiles}={})=>({
      assertProfileReplacement:async()=>{},
      completedHistory:async()=>{if(hook)await hook(readProfiles?.());return clone(history);}
    })
  };
  const load=f=>vm.runInContext(fs.readFileSync(path.join(root,f+'.js'),'utf8'),c);
  for(const name of ['team-format','team-statistics','tournament-math','achievement-engine','player-profiles','profile-backup'])load(name);
  return {c,storage,load,run:expr=>vm.runInContext(expr,c),setHistory:value=>{history=clone(value)},setHook:value=>{hook=value}};
}
function players(h,count=4){h.run(`for(const [name,color] of [['ДС','cyan'],['ПА','green'],['ИК','coral'],['ВМ','violet']].slice(0,${count}))createPlayerProfile(name,color);selectedProfileIds=profileStore.profiles.slice(0,2).map(p=>p.id)`);}
function finish(h,{score=[10,0],turns=20,reviewConfirmed=true,announce=false,commit=true}={}){
 h.c.fixture={score,turns,reviewConfirmed};
 h.run(`var identity=reserveProfileMatch();var match={matchId:identity.storeId+':'+identity.sequence,profileMatch:identity,teams:identity.participants.map(p=>p.name),
  scores:fixture.score.slice(),history:Array.from({length:fixture.turns},(_,i)=>({mode:'talk',setterIndex:i%2,recipientIndex:i%2,awarded:Number(Math.floor(i/2)<fixture.score[i%2]),taskSuccess:Math.floor(i/2)<fixture.score[i%2]})),
  roundIndex:fixture.turns,finishType:'rounds',rounds:fixture.turns,phase:'results',resultReviewVersion:1,reviewConfirmed:fixture.reviewConfirmed,awardPolicyVersion:1,awardTo:'setter'};`);
 if(commit)h.run(`commitProfileResult(match,{announce:${announce}})`);
}
function id(h,index=0){return h.run(`profileStore.profiles[${index}].id`);}
function rowOf(h,ordinal=1){
 const store=clone(h.run('profileStore')),people=store.profiles.slice(0,4).map(({id,name,color})=>({id,name,color}));
 const plan=M.createPlan(people,{random:()=>0.5,idFactory:i=>'native-match-'+ordinal+'-'+i+'-0000000000'});
 const results=plan.map((m,i)=>{
  const side=m.teams[0].includes(people[0].id)?0:1;
  return {matchIndex:i,scores:side===0?[6,1]:[1,6],winnerSide:side};
 });
 return {id:'native-tournament-'+ordinal+'-0000000000',storeId:store.storeId,players:people,plan:clone(plan),results,completedAt:1761300000000+ordinal,ordinal};
}
const projection=(h,index=0)=>h.run(`QuipProfileAchievements.getProfileData(profileStore.profiles[${index}].id)`);

test('v1/v2/v3 profiles stay byte-identical on read and no-fact export, no fabricated old achievements',async()=>{
 for(const version of [1,2,3]){
  const h=harness();players(h);
  if(version===2)h.run('writeProfileStore({...profileStore,version:2,teamStatistics:{version:1,results:[]}})');
  if(version===3)h.run("createPlayerProfile('ДС','pink',{allowSameName:true})");
  const raw=h.storage.get(KEY),d=await projection(h);
  assert.equal(d.opened,0);assert.deepEqual(clone(d.preferences),{pins:[],title:null});
  assert.equal(h.storage.get(KEY),raw,'opening old archive must not upgrade it');
  const doc=JSON.parse(await h.run('createProfileBackupText(profileStore)'));
  assert.equal(doc.version,version);assert.equal(JSON.stringify(doc.payload),raw);
 }
});

test('one v4 receipt shares the atomic aggregate and watermark; only actual new confirmation announces',async()=>{
 const h=harness();players(h);
 h.run('var announces=0;globalThis.QuipAchievementCelebration={duelCommitted:(before,after,ids)=>{announces++;if(after.achievements.duels.length!==1)throw Error("not durable")}}');
 finish(h,{announce:true});
 const raw=h.storage.get(KEY),store=JSON.parse(raw);
 assert.equal(store.version,4);assert.equal(store.achievements.duels.length,1);assert.equal(store.settledThrough,1);
 assert.deepEqual(store.achievements.duels[0].assigned,[10,10]);
 assert.deepEqual(store.achievements.duels[0].success,[10,0]);
 assert.equal(store.totals[id(h)].matches,1);assert.equal(h.run('announces'),1);
 h.run('commitProfileResult(match,{announce:true});commitProfileResult(match,{announce:true})');
 assert.equal(h.storage.get(KEY),raw);assert.equal(h.run('announces'),1);
 const restored=harness(h.storage);restored.run('restoreProfiles()');restored.c.match=clone(h.run('match'));
 restored.run('commitProfileResult(match,{announce:true})');assert.equal(h.storage.get(KEY),raw);
 const d=await projection(restored);assert.equal(d.achievements['first-duel'].unlocked,true);assert.equal(d.achievements['clean-sheet'].unlocked,true);
});

test('unconfirmed and failed receipt writes retain the prior profile bytes; verified retry counts exactly once',()=>{
 const h=harness();players(h);finish(h,{reviewConfirmed:false,commit:false});
 const before=h.storage.get(KEY);assert.throws(()=>h.run('commitProfileResult(match,{announce:true})'));
 assert.equal(h.storage.get(KEY),before);
 h.run('match.reviewConfirmed=true');
 const set=h.c.localStorage.setItem;h.c.localStorage.setItem=()=>{throw Error('quota')};
 assert.throws(()=>h.run('commitProfileResult(match)'));assert.equal(h.storage.get(KEY),before);
 h.c.localStorage.setItem=set;h.run('commitProfileResult(match);commitProfileResult(match)');
 assert.equal(h.run('profileStore.achievements.duels.length'),1);assert.equal(h.run('profileStore.totals[profileStore.profiles[0].id].matches'),1);
});

test('a stale tab with a conflicting final cannot acknowledge an already committed v4 sequence',()=>{
 const h=harness();players(h);finish(h);
 const before=h.storage.get(KEY),stale=harness(h.storage);stale.run('restoreProfiles()');stale.c.match=clone(h.run('match'));
 stale.run('match.history[0].awarded=0;match.history[0].taskSuccess=false;match.history[1].awarded=1;match.history[1].taskSuccess=true;match.scores=[9,1]');
 assert.throws(()=>stale.run('commitProfileResult(match)'),/другим результатом/);
 assert.equal(h.storage.get(KEY),before);
});

test('first upgrade preserves bounded legacy rows before subsequent recent pruning, without inventing their event facts',async()=>{
 const h=harness();players(h);h.run('delete globalThis.QuipAchievements');
 // Old short wins prove their scores/order only.
 finish(h,{score:[1,0],turns:2});finish(h,{score:[1,0],turns:2});
 const legacy=clone(h.run('profileStore.recent'));assert.equal(h.run('profileStore.version'),1);
 h.load('achievement-engine');finish(h,{score:[1,0],turns:2});
 const initial=clone(h.run('profileStore.achievements'));assert.equal(initial.duels.length,1);assert.deepEqual(initial.legacyDuels,legacy);
 for(let i=0;i<101;i++)finish(h,{score:[0,1],turns:2});
 assert.equal(h.run('profileStore.recent.length'),100);assert.ok(h.run('profileStore.recent[0].sequence')>2);
 assert.deepEqual(clone(h.run('profileStore.achievements.legacyDuels')),legacy);
 const d=await projection(h);assert.equal(d.achievements['three-straight'].unlocked,true);
 assert.equal(d.achievements['clean-sheet'].unlocked,false);assert.equal(d.achievements['comeback'].unlocked,false);
});

test('strict v4 receipts reject duplicate/malformed IDs, impossible facts and stale legacy contradictions',()=>{
 const h=harness();players(h);finish(h);
 const source=clone(h.run('profileStore'));
 const variants=[
  data=>data.achievements.duels.push(clone(data.achievements.duels[0])),
  data=>{data.achievements.duels[0].profileIds[0]='0'.repeat(32);},
  data=>{data.achievements.duels[0].scores=[0,10];},
  data=>{data.achievements.duels[0].success[1]=1;},
  data=>{data.achievements.duels[0].assigned[0]=11;},
  data=>{data.achievements.legacyDuels=[clone(data.recent[0])];},
  data=>{data.achievements.preferences[data.profiles[0].id]={pins:['not-an-award'],title:null};},
  data=>{data.unknown='unexpected';},
  data=>{data.version=3;},
  data=>{delete data.achievements.legacyDuels;},
 ];
 for(const mutate of variants){const copy=clone(source);mutate(copy);h.c.bad=copy;assert.throws(()=>h.run('validateProfileStore(bad)'));}
 assert.doesNotThrow(()=>h.run('validateProfileStore(profileStore)'));
});

test('preferences accept only unlocked stable keys, reject stale editors and keep title independent of pins',async()=>{
 const h=harness();players(h);finish(h);const d=await projection(h);
 assert.equal(d.achievements['clean-sheet'].unlocked,true);
 h.c.profileId=id(h);
 const set=(pins,title,expected)=>h.c.QuipProfileAchievements.setPreferences(h.c.profileId,pins,title,expected);
 const raw=h.storage.get(KEY);
 await assert.rejects(set(['clean-sheet','clean-sheet'],null),/только полученные/);
 await assert.rejects(set(['comeback'],null),/только полученные/);
 await assert.rejects(set([], 'solo-cup'),/только полученные/);
 assert.equal(h.storage.get(KEY),raw);
 const first=await set(['first-duel'],'clean-sheet',{pins:[],title:null});
 assert.deepEqual(clone(first.preferences),{pins:['first-duel'],title:'clean-sheet'});
 const after=h.storage.get(KEY);
 await assert.rejects(set([],null,{pins:[],title:null}),/уже изменена/);
 assert.equal(h.storage.get(KEY),after);
 const removed=await set([],'clean-sheet',clone(first.preferences));
 assert.deepEqual(clone(removed.preferences),{pins:[],title:'clean-sheet'});
 const restored=harness(h.storage);restored.run('restoreProfiles()');assert.deepEqual(clone((await projection(restored)).preferences),{pins:[],title:'clean-sheet'});
});

test('concurrent edits are serialized and a stale editor cannot erase selected title or newer pins',async()=>{
 const h=harness();players(h);finish(h);const who=id(h),old={pins:[],title:null};
 const [one,two]=await Promise.allSettled([
  h.c.QuipProfileAchievements.setPreferences(who,['first-duel'],'clean-sheet',old),
  h.c.QuipProfileAchievements.setPreferences(who,['clean-sheet'],null,old)
 ]);
 assert.equal(one.status,'fulfilled');assert.equal(two.status,'rejected');
 assert.deepEqual(clone((await projection(h)).preferences),{pins:['first-duel'],title:'clean-sheet'});
});

test('verified native tournament and v3 team facts promote only the exported clone to v4; exact recovery exports exclude live facts',async()=>{
 const h=harness();players(h);const before=h.storage.get(KEY),tour=rowOf(h);
 h.setHistory([tour]);
 const personIds=clone(h.run('profileStore.profiles.map(p=>p.id)'));
 const team={version:3,id:'team-match-000000001',storeId:h.run('profileStore.storeId'),profileIds:personIds,teamNames:['Команда 1','Команда 2'],scores:[2,0],turns:4,sharedTurns:0,tiebreak:false,
  roles:personIds.map(()=>({setter:1,guesser:1,shared:0})),
  modes:personIds.map((_,i)=>({talk:{setter:1,guesser:1,setterSuccess:+(i<2),guesserSuccess:+(i<2),shared:0}})),
  achievementFacts:{extra:false,maxDeficit:[0,2]}};
 h.c.QuipTeams={whenReady:async()=>{},results:()=>[team],validateProfileImport:()=>{}};
 const d=await projection(h);assert.equal(d.achievements['solo-cup'].unlocked,true);assert.equal(d.achievements['team-start'].unlocked,true);
 const doc=JSON.parse(await h.run('createProfileBackupText(profileStore)'));assert.equal(doc.version,4);
 assert.deepEqual(doc.payload.achievements.tournaments,[tour]);assert.equal(doc.payload.teamStatistics.results[0].version,3);
 assert.equal(h.storage.get(KEY),before,'export must never rewrite the live user profile bytes');
 const recovery=JSON.parse(await h.run('createProfileBackupText(profileStore,1761300000000,{includeTeams:false})'));
 assert.equal(recovery.version,1);assert.equal(JSON.stringify(recovery.payload),before);
 const target=harness();target.c.archive=JSON.stringify(doc);
 const preview=await target.run('inspectProfileBackupText(archive)');assert.equal(preview.summary.profiles[0].tournaments,1);
 const restored=await target.run('restoreProfileBackupText(localStorage,archive)');
 assert.equal(restored.status,'restored');assert.equal(target.storage.get(KEY),JSON.stringify(doc.payload));
 target.run('restoreProfiles()');assert.equal((await projection(target)).achievements['solo-cup'].unlocked,true);
 assert.equal((await projection(target)).achievements['team-start'].unlocked,true);
});

test('complete v4 archive roundtrip includes receipt, chosen title and showcase preferences with checksum',async()=>{
 const source=harness();players(source);finish(source);
 await source.c.QuipProfileAchievements.setPreferences(id(source),['first-duel'],'clean-sheet');
 const doc=await source.run('createProfileBackupText(profileStore,1761300000000)');
 const target=harness();target.c.doc=doc;
 await target.run('restoreProfileBackupText(localStorage,doc)');
 assert.equal(target.storage.get(KEY),source.storage.get(KEY));
 target.run('restoreProfiles()');assert.deepEqual(clone((await projection(target)).preferences),{pins:['first-duel'],title:'clean-sheet'});
 const tampered=JSON.parse(doc);tampered.payload.achievements.preferences[id(source)].title=null;target.c.tampered=JSON.stringify(tampered);
 await assert.rejects(target.run('inspectProfileBackupText(tampered)'),/контрольная сумма/);
});

test('incoming conflicting native tournament identity aborts before recovery or pending markers and leaves profile bytes',async()=>{
 const source=harness();players(source);const native=rowOf(source);source.setHistory([native]);
 const original=source.storage.get(KEY),text=await source.run('createProfileBackupText(profileStore)');
 const target=harness(new Map([[KEY,original]]));target.run('restoreProfiles()');
 const conflict=clone(native);conflict.results[0].scores[conflict.results[0].winnerSide]+=1;
 target.setHistory([conflict]);target.c.archive=text;
 await assert.rejects(target.run('restoreProfileBackupText(localStorage,archive,{allowReplace:true})'),/одинаковый ID турнира/);
 assert.equal(target.storage.get(KEY),original);assert.equal(target.storage.has(RESTORE),false);assert.equal(target.storage.has(PENDING),false);
 // Same immutable row is safe and appears exactly once after export/import.
 target.setHistory([native]);await target.run('restoreProfileBackupText(localStorage,archive,{allowReplace:true})');target.run('restoreProfiles()');
 assert.equal((await projection(target)).stats.tournament.games,1);
});

test('an asynchronous history read cannot overwrite a registry modified by another tab',async()=>{
 const h=harness();players(h);finish(h);const who=id(h);
 h.setHook(()=>{h.setHook(null);h.run("createPlayerProfile('Новый','orange')");});
 await assert.rejects(h.c.QuipProfileAchievements.setPreferences(who,['first-duel'],null),/Профили обновились/);
 assert.equal(h.run('profileStore.profiles.length'),5);assert.deepEqual(clone((await projection(h)).preferences),{pins:[],title:null});
});
