'use strict';
const hunks=require('./reviewed-hunks.json');
// Historical byte contracts must ignore only the exact independently tested changes.
function normalizeEngine(source){source=require('../gameplay01/source-contract.cjs').undo(source);for(const h of hunks)source=source.replace(h.after,()=>h.before);return source;}
module.exports={hunks,normalizeEngine};
