'use strict';
const hunks=require('./reviewed-hunks.json');
function normalizeCatalog(source){
 source=require('../silent-save/source-contract.cjs').normalizeSilentSave(source);
 for(const h of hunks)source=source.replace(h.after,()=>h.before);
 return source;
}
module.exports={hunks,normalizeCatalog};
