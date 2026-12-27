'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
function hunks(){const hash=crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'../../../precache-v127.json'))).digest('hex');
 return require('./reviewed-shell.json').map(h=>({...h,after:h.after.replace('#INVENTORY_LINE#',"const INVENTORY_HASH='"+hash+"';\n")}));}
function undo(s){s=require("../neon/shell.cjs").undo(s);for(const h of hunks())s=s.replace(h.after,()=>h.before);return s;}
module.exports={hunks,undo};
