'use strict';
// Registry migrations are tested with the same scripts the actual PWA loads.
// Real browser/IDB fault and race tests: diagnostics/tournament01/storage.cjs.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const T=require('../tournament-storage.js');
function profiles(){
 const disk=new Map();const c=vm.createContext({Date,console,TextEncoder,crypto:require('node:crypto').webcrypto,localStorage:{
  getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)}});
 for(const name of ['team-statistics','player-profiles','profile-backup'])vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../'+name+'.js'),'utf8'),c);
 return {c,disk,run:s=>vm.runInContext(s,c)};
}
test('tournament namesakes opt into a new schema; old validation and profile identity stay strict',async()=>{
 const h=profiles();
 h.run("createPlayerProfile('Ирина','coral')");
 assert.equal(h.run('profileStore.version'),1);
 assert.throws(()=>h.run("createPlayerProfile('ирина','green')"),/уже есть/);
 h.run("createPlayerProfile('Ирина','coral',{allowSameName:true})");
 assert.equal(h.run('profileStore.version'),3);assert.equal(h.run('new Set(profileStore.profiles.map(p=>p.id)).size'),2);
 for(const version of [1,2])assert.throws(()=>h.run('validateProfileStore({...profileStore,version:'+version+'})'));
 assert.throws(()=>h.run('validateProfileStore({...profileStore,profiles:[profileStore.profiles[0],profileStore.profiles[0]]})'));
 h.c.doc=await h.run('createProfileBackupText(profileStore)');
 assert.equal(JSON.parse(h.c.doc).version,3);
 const second=profiles();second.c.doc=h.c.doc;await second.run('restoreProfileBackupText(localStorage,doc)');
 assert.equal(second.disk.get('kvip-player-profiles:v1'),h.disk.get('kvip-player-profiles:v1'));
 assert.throws(()=>h.run("createPlayerProfile('ирина','violet')"),/уже есть/);
});
test('tournament lock guards identity by stable IDs and registry, not by names or colours',()=>{
 const t={storeId:'registry-a',players:['1','2','3','4'].map(id=>({id,name:'Лев'}))};
 assert.doesNotThrow(()=>T.assertProfiles(t,{storeId:t.storeId,profiles:t.players.map(p=>({...p,name:'Новое имя'}))}));
 for(const store of [null,{storeId:'registry-b',profiles:t.players},{storeId:t.storeId,profiles:t.players.slice(1)}])assert.throws(()=>T.assertProfiles(t,store),{code:'PROFILE_CONFLICT'});
 assert.doesNotThrow(()=>T.assertProfiles(null,null));
});
test('old single-team profile/ordinary backup stays schema 1 unchanged when no namesake is created',async()=>{
 const h=profiles();h.run("createPlayerProfile('Саша','blue',{allowSameName:true});createPlayerProfile('Ирина','green',{allowSameName:true})");
 assert.equal(h.run('profileStore.version'),1);const json=JSON.parse(await h.run('createProfileBackupText(profileStore)'));assert.equal(json.version,1);assert.equal(JSON.stringify(json.payload),h.disk.get('kvip-player-profiles:v1'));
});
test('replacing a registry checks an active tournament before any mutations, under the shared lock',async()=>{
 const h=profiles(),source=profiles();h.run("createPlayerProfile('Даша','blue')");source.run("createPlayerProfile('Вера','green')");
 h.c.doc=await source.run('createProfileBackupText(profileStore)');const before=JSON.stringify([...h.disk]);
 h.run(`let releaseTestLock=false;globalThis.QuipTournamentStorage={withProfileLock:async f=>{releaseTestLock=true;try{return await f()}finally{releaseTestLock=false}},create:()=>({assertProfileReplacement:async()=>{if(!releaseTestLock)throw Error('missing lock');throw Error('Участник незавершённого турнира')}})}`);
 await assert.rejects(h.run('restoreProfileBackupText(localStorage,doc,{allowReplace:true})'),/незавершённого турнира/);assert.equal(JSON.stringify([...h.disk]),before);
});
