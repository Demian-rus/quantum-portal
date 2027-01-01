'use strict';
// Exercise the real unified menu in new releases, original separate slot in
// historical fixtures. The helper does not call internal resume methods.
async function resumeSlot(p,selector,gesture="click"){
 if(!['#continue-game','#continue-teams'].includes(selector)||!await p.locator('#words-menu').count())return false;
 await p.evaluate(()=>QuipTeams.whenReady());await p.locator('#continue-game')[gesture]();
 const chooser=p.locator('#tournament-continue-dialog:visible');
 if(await chooser.count())await chooser.locator('[data-resume="'+(selector==='#continue-teams'?'teams':'duel')+'"]')[gesture]();
 return true;
}
module.exports={resumeSlot};
