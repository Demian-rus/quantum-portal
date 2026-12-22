'use strict';
const hunks=require('./reviewed-hunks.json');
function normalizeTask044(source){source=require('../../party-game/tests/_contracts/new-year/source-contract.cjs').normalizeNewYear(source);for(const h of hunks.slice().reverse())source=source.replace(h.after,h.before);return source;}
module.exports={hunks,normalizeTask044};
