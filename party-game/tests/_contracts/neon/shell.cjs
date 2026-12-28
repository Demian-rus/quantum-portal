'use strict';
const hunks=require('./reviewed-shell.json');
function undo(s){s=require('../gameplay01/source-contract.cjs').undo(s);for(const h of hunks)s=s.replace(h.after,()=>h.before);return s;}
module.exports={hunks,undo};
