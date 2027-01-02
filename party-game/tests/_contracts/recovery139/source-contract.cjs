'use strict';
const crypto=require('node:crypto'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../../../..'),base='33c75df4f1ab30e6d976918b8361f14a5ac042b6',reviewed=require('./reviewed.json'),sha=s=>crypto.createHash('sha256').update(s).digest('hex'),rows=new Map(reviewed.filter(r=>r.before!==null).map(r=>[r.after,r]));
function undo(s){const row=rows.get(sha(s));if(!row)return s;const previous=cp.execFileSync('git',['show',base+':'+row.path],{cwd:root,maxBuffer:40e6});if(sha(previous)!==row.before)throw Error('Historical v138 mismatch '+row.path);return Buffer.isBuffer(s)?previous:previous.toString('utf8');}
const meta=['party-game/tests/_contracts/recovery139/reviewed.json'];const runtime=reviewed.filter(r=>r.path.startsWith('party-game/')&&!/^party-game\/(?:tests|docs|scripts)\//.test(r.path));
module.exports={root,base,reviewed,sha,undo,runtime,meta};
