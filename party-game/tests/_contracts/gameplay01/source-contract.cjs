'use strict';
// Only exact reviewed GAMEPLAY01 source changes are reversible. The preexisting
// stage contracts must still compare their own bytes and reject any unrelated
// mutation; not a dynamic diff, regex stripping, or wildcard exception.
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const base='f1a94af12b62ec299a9465ddf684f99840443508';
const root=path.resolve(__dirname,'../../../..');
const reviewed=require('./reviewed-sources.json'),reviewedTests=require('./reviewed-tests.json');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const byDigest=new Map([...reviewed,...reviewedTests].filter(x=>x.before).map(x=>[x.after,x]));
function undo(s){s=require('../modifier-cards/source-contract.cjs').undo(s);const row=byDigest.get(sha(s));if(!row)return s;const previous=cp.execFileSync('git',['show',base+':'+row.path],{cwd:root,encoding:'utf8',maxBuffer:30e6});if(sha(previous)!==row.before)throw Error('Historical source mismatch: '+row.path);return previous;}
module.exports={base,reviewed,reviewedTests,undo,sha,root};
