'use strict';
// Append-only, individually reviewed CQ01 paths. Old content locks and manifest
// are still verified by the historical guard; no arbitrary directory wildcard.
module.exports=Object.freeze([
 'README.md','archive.json','balance-evidence.json','disputed.json',
 'ordinary-decisions.json','replacements-balance.json','replacements-disputed.json',
 'replacements-ordinary.json','replacements-root.json','replacements-special.json',
 'replacements-thematic.json','reviewed-compounds.json','thematic-decisions.json'
].map(name=>'party-game/content/quality01/'+name));
