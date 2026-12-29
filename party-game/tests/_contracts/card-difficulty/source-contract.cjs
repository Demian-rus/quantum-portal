'use strict';
const crypto=require('node:crypto'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../../../..'),base='6800d08f111dfce94e2f521033769d2361954b22';
const reviewed=require('./reviewed-sources.json'),reviewedTests=require('./reviewed-tests.json');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const rows=new Map([...reviewed,...reviewedTests].filter(r=>r.before).map(r=>[r.after,r]));
function undo(s){s=require('../tournament01/source-contract.cjs').undo(s);const row=rows.get(sha(s));if(!row)return s;const previous=cp.execFileSync('git',['show',base+':'+row.path],{cwd:root,encoding:'utf8',maxBuffer:40e6});if(sha(previous)!==row.before)throw Error('Historical source mismatch '+row.path);return previous;}
module.exports={root,base,reviewed,reviewedTests,sha,undo};
