'use strict';
const crypto=require('node:crypto'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../../../..'),base='1a40e86fd98aa11a76c8ffbbbff2dc74ca4ca545';
const reviewed=require('./reviewed.json'),sha=s=>crypto.createHash('sha256').update(s).digest('hex'),rows=new Map(reviewed.filter(r=>r.before!==null).map(r=>[r.after,r]));
function undo(s){s=require("../settings01/source-contract.cjs").undo(s);const row=rows.get(sha(s));if(!row)return s;const previous=cp.execFileSync('git',['show',base+':'+row.path],{cwd:root,maxBuffer:40e6});if(sha(previous)!==row.before)throw Error('Historical v135 mismatch '+row.path);return Buffer.isBuffer(s)?previous:previous.toString('utf8');}
const meta=['party-game/tests/_contracts/words01/reviewed.json','party-game/tests/_contracts/words01/generate-review.cjs'];
const runtime=reviewed.filter(r=>r.path.startsWith('party-game/')&&!/^party-game\/(?:tests|docs|scripts)\//.test(r.path));
const next=require("../settings01/source-contract.cjs");
module.exports={root,base,historicalReviewed:reviewed,reviewed:[...reviewed,...next.reviewed,...next.meta.map(path=>({path}))],sha,undo,runtime:[...runtime,...next.runtime],meta};
