'use strict';
const hunks=require('./reviewed-hunks.json');
function normalizeInfra(source){
 for(const h of hunks)source=source.replace(h.after,()=>h.before);
 return source;
}
module.exports={hunks,normalizeInfra};
