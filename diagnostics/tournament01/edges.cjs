'use strict';
// Four real ID-based profile creations, including two visually equal names and a
// 24-codepoint name; route guards, menu/back, safe refusal of an occupied slot.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const t=require('./browser.cjs');
async function run(){
 const app=await t.server(),b=await t.browser(process.env.ENGINE||'chromium'),ctx=await b.newContext({hasTouch:true,viewport:{width:320,height:568},serviceWorkers:'block'}),p=await ctx.newPage(),out=process.env.QA_EVIDENCE,rep={browser:b.version(),frames:[],dialogs:[]};if(out)fs.mkdirSync(out,{recursive:true});
 p.setDefaultTimeout(7500);const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',async d=>{rep.dialogs.push({type:d.type(),text:d.message()});await d.dismiss();});
 try{
  await p.goto(app.url);await p.evaluate(()=>QuipTeams.whenReady());await t.click(p,'#new-game-menu');await t.click(p,'#standard-game');await t.click(p,'#wizard-format-tournament');
  await p.locator('[data-wizard-step="4"]').click();assert.equal(await p.locator('[data-wizard-step][aria-current=step]').getAttribute('data-wizard-step'),'2');assert(await p.locator('#wizard-next').isDisabled());
  const long='Евлалия Константиновна',items=[['Саша','blue'],['Саша','blue'],[long,'pink'],['Товарищ Путешественник','orange']];
  for(const [name,color] of items){await t.click(p,'[data-tournament-create]');await p.locator('#profile-name').fill(name);await t.click(p,'[data-profile-color="'+color+'"]');await t.click(p,'#profile-create-save');}
  const draft=await p.evaluate(()=>QuipTournamentSetup.selected());assert.equal(new Set(draft.map(o=>o.id)).size,4);assert.equal(draft.filter(o=>o.name==='Саша').length,2);
  assert.notEqual(await p.locator('[data-tournament-slot="0"]').getAttribute('aria-label'),await p.locator('[data-tournament-slot="1"]').getAttribute('aria-label'));await t.click(p,'[data-tournament-slot="2"]');await t.click(p,'#profile-team-clear');assert(await p.locator('#wizard-next').isDisabled());await t.click(p,'[data-tournament-slot="2"]');await t.click(p,'[data-profile-id="'+draft[2].id+'"]');assert(await p.locator('#wizard-next').isEnabled());
  const selected=await p.evaluate(()=>QuipTournamentSetup.selected().map(v=>v.id));assert.deepEqual(selected,draft.map(v=>v.id));await t.click(p,'[data-wizard-step="4"]');await t.click(p,'#start-game');await p.locator(t.qt('start')).waitFor();const before=await t.tour(p);assert.equal(before.players.filter(p=>p.name==='Саша').length,2);rep.namesAndIds=before.players;
  await require('./geometry.cjs').scan(p,'long-namesakes-draw',rep);
  if(out)await p.screenshot({path:path.join(out,'long-draw.png'),animations:'disabled'});await t.click(p,t.qt('menu'));assert.equal(await p.evaluate(()=>activeScene),'home');await t.click(p,'#new-game-menu');await t.click(p,'#standard-game');await t.click(p,'#wizard-format-tournament');
  for(const i of [0,1,2,3]){if(await p.evaluate(i=>!!QuipTournamentSetup.selectedId({format:'tournament',slot:i}),i))continue;await t.click(p,'[data-tournament-slot="'+i+'"]');await t.click(p,'[data-profile-id="'+draft[i].id+'"]');}
  await t.click(p,'[data-wizard-step="4"]');await t.click(p,'#start-game');await p.waitForFunction(()=>!QuipTournamentController.busy);const after=await t.tour(p);assert.equal(after.id,before.id);assert.deepEqual(after.plan,before.plan);assert.equal(after.revision,before.revision);assert(rep.dialogs.some(d=>/прекратить/i.test(d.text)));rep.noUnapprovedReplacement=true;
  const old=await p.evaluate(()=>createProfileBackupText(readProfileStore()));assert.equal(JSON.parse(old).payload.version,3);rep.backupEnvelopeVersion=JSON.parse(old).version;
  assert.deepEqual(errors,[]);rep.ok=true;console.log(JSON.stringify({ok:true,guards:true,namesakes:true,rawRevisionUnchanged:true,matrix:rep.geometry.length}));
 }finally{if(out)fs.writeFileSync(path.join(out,'edges.json'),JSON.stringify(rep,null,2));await ctx.close();await b.close();await app.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
