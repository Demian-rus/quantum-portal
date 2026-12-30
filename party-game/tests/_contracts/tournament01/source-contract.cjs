'use strict';
// The owner's approval applies only to the exact reviewed tournament delta.
// Never infer historical equality by stripping arbitrary source hunks.
const crypto=require('node:crypto'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../../../..'),base='d225b82a219a13f985168b4b000c111baa27ad0c';
const reviewed=require('./reviewed-sources.json'),reviewedTests=require('./reviewed-tests.json');
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const rows=new Map([...reviewed,...reviewedTests].filter(r=>r.before!==null).map(r=>[r.after,r]));
function undo(s){
 s=require('../expansion04/source-contract.cjs').undo(s);
 const row=rows.get(sha(s));if(!row)return s;
 const previous=cp.execFileSync('git',['show',base+':'+row.path],{cwd:root,maxBuffer:40e6});
 if(sha(previous)!==row.before)throw Error('Historical source mismatch '+row.path);
 return Buffer.isBuffer(s)?previous:previous.toString('utf8');
}
module.exports={root,base,reviewed,reviewedTests,sha,undo};
