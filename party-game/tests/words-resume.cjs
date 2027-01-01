'use strict';
// Exercise the real unified menu in new releases, original separate slot in
// historical fixtures. The helper does not call internal resume methods.
async function resumeSlot(p,selector){
 if(!['#continue-game','#continue-teams'].includes(selector)||!await p.locator('#words-menu').count())return false;
 await p.evaluate(()=>QuipTeams.whenReady());await p.locator('#continue-game').click();
 const chooser=p.locator('#tournament-continue-dialog:visible');
 if(await chooser.count())await chooser.locator('[data-resume="'+(selector==='#continue-teams'?'teams':'duel')+'"]').click();
 return true;
}
module.exports={resumeSlot};
