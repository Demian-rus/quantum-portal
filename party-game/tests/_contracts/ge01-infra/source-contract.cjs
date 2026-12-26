'use strict';
const hunks=require('./reviewed-hunks.json');
function normalizeInfra(source){
 source=require("../quality01/source-contract.cjs").normalizeQuality(source);
 for(const h of hunks)source=source.replace(h.after,()=>h.before);
 return source;
}
module.exports={hunks,normalizeInfra};
