'use strict';
// Exact v131 reviewed delta against the accepted public v130 commit.
const crypto=require('node:crypto'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../../../..'),base='c8a8dad6b02e34df7174971cbe18dc34dc1fa453';
const reviewed=require('./reviewed-sources.json'),reviewedTests=require('./reviewed-tests.json');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const rows=new Map([...reviewed,...reviewedTests].filter(x=>x.before).map(x=>[x.after,x]));
function undo(s){s=require('../card-difficulty/source-contract.cjs').undo(s);const row=rows.get(sha(s));if(!row)return s;const previous=cp.execFileSync('git',['show',base+':'+row.path],{cwd:root,encoding:'utf8',maxBuffer:40e6});if(sha(previous)!==row.before)throw Error('Historical source mismatch: '+row.path);return previous;}
module.exports={root,base,reviewed,reviewedTests,sha,undo};
