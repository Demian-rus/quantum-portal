'use strict';
const hunks=require('./reviewed-hunks.json');
function normalizeNewYear(source){
 source=require('../catalog/source-contract.cjs').normalizeCatalog(source);
 for(const h of hunks)source=source.replace(h.after,()=>h.before);
 return source;
}
module.exports={hunks,normalizeNewYear};
