'use strict';
// Reverse only the precise reviewed CQ01 shell/worker hunks. Never normalize unrelated changes.
const hunks=require('./reviewed-hunks.json');
function normalizeQuality(source){source=require("../expansion02/shell.cjs").normalizeExpansion(source);for(const h of hunks)source=source.replace(h.after,()=>h.before);return source;}
module.exports={normalizeQuality,hunks};
