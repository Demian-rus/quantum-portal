'use strict';
const hunks=require('./reviewed-hunks.json');
function normalizeSilentSave(source){
 source=require('../quality01/source-contract.cjs').normalizeQuality(source);
 source=require('../ge01-integration/source-contract.cjs').normalizeIntegration(source);
 source=require('../ge01-infra/source-contract.cjs').normalizeInfra(source);
 source=require('../ge01-engine/source-contract.cjs').normalizeEngine(source);
 for(const h of hunks)source=source.replace(h.after,()=>h.before);
 return source;
}
module.exports={hunks,normalizeSilentSave};
