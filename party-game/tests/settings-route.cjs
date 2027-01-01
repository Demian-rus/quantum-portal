'use strict';
// Old fixtures retain old route. Candidate exercises the real A settings entry.
const backup=/^#?backup-(?:export|import|file|recovery)/,ratings=/^#?(?:reports-view|reports-export|feedback-share|feedback-download|approvals-clear)/;
async function ensureSettingsAction(p,selector,gesture='click'){
 const route=backup.test(selector)?'backup':ratings.test(selector)?'ratings':null;if(!route||!await p.locator('#preferences-backup-open').count())return;
 const target=p.locator('#preferences-'+route+'-open');if(await target.isVisible()){await target[gesture]();return;}
 // If the other detail page is open, return through the actual header.
 if(await p.locator('#scene-preferences').isVisible()&&await p.evaluate(()=>QuipSettingsGamesNeon.detail())!==route){await p.locator('#preferences-back')[gesture]();await target[gesture]();}
}
async function leaveSettings(p,gesture='click'){await p.locator('#preferences-back')[gesture]();if(await p.locator('#scene-preferences').isVisible())await p.locator('#preferences-back')[gesture]();}
module.exports={ensureSettingsAction,leaveSettings};
