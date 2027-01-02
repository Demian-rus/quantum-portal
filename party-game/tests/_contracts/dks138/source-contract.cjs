'use strict';
const crypto=require('node:crypto'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../../../..'),base='7428d57b70b3b0bb66c439081583f1221b2d77b8',reviewed=require('./reviewed.json'),sha=s=>crypto.createHash('sha256').update(s).digest('hex'),rows=new Map(reviewed.filter(r=>r.before!==null).map(r=>[r.after,r]));
function undo(s){s=require("../recovery139/source-contract.cjs").undo(s);const row=rows.get(sha(s));if(!row)return s;const previous=cp.execFileSync('git',['show',base+':'+row.path],{cwd:root,maxBuffer:40e6});if(sha(previous)!==row.before)throw Error('Historical v137 mismatch '+row.path);return Buffer.isBuffer(s)?previous:previous.toString('utf8');}
const meta=['party-game/tests/_contracts/dks138/reviewed.json'];const runtime=reviewed.filter(r=>r.path.startsWith('party-game/')&&!/^party-game\/(?:tests|docs|scripts)\//.test(r.path));
const next=require("../recovery139/source-contract.cjs");
module.exports={root,base,historicalReviewed:reviewed,reviewed:[...reviewed,...next.reviewed,...next.meta.map(path=>({path}))],sha,undo,runtime:[...runtime,...next.runtime],meta};
