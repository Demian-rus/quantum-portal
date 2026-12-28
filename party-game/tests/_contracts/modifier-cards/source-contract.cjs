'use strict';
// Exact approved v130 byte delta against published v129, not a wildcard exception.
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../../../..'),base='c29fb97c70b7a842199e60563cf61a6290c452a6';
const reviewed=require('./reviewed-sources.json'),reviewedTests=require('./reviewed-tests.json');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const rows=new Map([...reviewed,...reviewedTests].filter(x=>x.before).map(x=>[x.after,x]));
function undo(s){s=require('../expansion03/source-contract.cjs').undo(s);const row=rows.get(sha(s));if(!row)return s;const previous=cp.execFileSync('git',['show',base+':'+row.path],{cwd:root,encoding:'utf8',maxBuffer:30e6});if(sha(previous)!==row.before)throw Error('Historical source mismatch: '+row.path);return previous;}
module.exports={root,base,reviewed,reviewedTests,sha,undo};
