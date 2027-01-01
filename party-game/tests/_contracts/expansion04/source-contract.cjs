'use strict';
const crypto=require('node:crypto'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../../../..'),base='34c3306554dccb751d3cb0880fd3cf386bdd6457';
const reviewed=require('./reviewed.json'),sha=s=>crypto.createHash('sha256').update(s).digest('hex'),rows=new Map(reviewed.filter(r=>r.before!==null).map(r=>[r.after,r]));
function undo(s){s=require('../words01/source-contract.cjs').undo(s);const row=rows.get(sha(s));if(!row)return s;const previous=cp.execFileSync('git',['show',base+':'+row.path],{cwd:root,maxBuffer:40e6});if(sha(previous)!==row.before)throw Error('Historical v134 mismatch '+row.path);return Buffer.isBuffer(s)?previous:previous.toString('utf8');}
const runtime=reviewed.filter(r=>r.path.startsWith('party-game/')&&!/^party-game\/(?:tests|docs|scripts)\//.test(r.path)),tests=reviewed.filter(r=>r.path.startsWith('party-game/tests/'));
const words=require('../words01/source-contract.cjs');
module.exports={root,base,historicalReviewed:reviewed,reviewed:[...reviewed,...words.reviewed,...words.meta.map(path=>({path}))],sha,undo,runtime:[...runtime,...words.runtime],tests};
