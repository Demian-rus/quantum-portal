'use strict';
// Each explicitly reviewed delta must be present in full. Resolve the inventory
// hash only from the actual checked inventory, not from arbitrary worker text.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hash=crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'../../../precache-v126.json'))).digest('hex');
const hunks=require('./reviewed-shell.json').map(h=>({...h,after:h.after.replace('#VERIFIED_INVENTORY_HASH#',"const INVENTORY_HASH='"+hash+"';")}));
function normalizeExpansion(s){s=require("../expansion021/shell.cjs").undo(s);for(const h of hunks)s=s.replace(h.after,()=>h.before);return s;}
module.exports={hunks,normalizeExpansion};
