'use strict';
// Reverse only the exact, tested UX edits and the six corresponding cache-busting resource URLs.
const versionPairs=require('./resource-versions.json'),hunks=require('./reviewed-ux-hunks.json');
function normalizeIntegration(source){
 source=require('../quality01/source-contract.cjs').normalizeQuality(source);
 for(const [prior,current] of Object.entries(versionPairs))source=source.replace(current,()=>prior);
 for(const h of hunks)source=source.replace(h.after,()=>h.before);
 return source;
}
module.exports={normalizeIntegration,versionPairs,hunks};
