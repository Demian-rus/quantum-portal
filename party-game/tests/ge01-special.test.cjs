'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../content/ge01/special');
const read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
const norm=s=>s.normalize('NFKC').toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,'');
test('GE01 special: each song theme has two distinct credited title examples and language-source links',()=>{
 const rows=read('songs.json'),evidence=read('songs-evidence.json'),byId=new Map(evidence.map(x=>[x.id,x]));
 assert.equal(rows.length,byId.size);assert.equal(evidence.length,byId.size);
 for(const [id,title,category,levels,language] of rows){const e=byId.get(id);assert(e,id);assert.equal(e.theme,title);assert.equal(e.language,language);assert(['ru','en'].includes(language));assert.equal(category,'music');assert.match(levels,/^000[123]000$/);assert.equal(e.examples.length,2);
  assert.equal(new Set(e.examples.map(x=>norm(x.artist))).size,2,id);assert.equal(new Set(e.examples.map(x=>norm(x.title))).size,2,id);
  for(const x of e.examples){assert(x.artist&&x.title&&x.form,id);assert.match(x.source,/^https:\/\//);assert.match(x.languageSource,/^https:\/\//);}
 }
});
test('GE01 special: all numeric questions have finite explicit keys, units and independent evidence IDs',()=>{
 const rows=read('numbers.json'),evidence=read('numbers-evidence.json'),byId=new Map(evidence.map(x=>[x.id,x]));assert.equal(rows.length,byId.size);assert.equal(evidence.length,byId.size);
 for(const [id,question,category,levels,language,answer,note,unit] of rows){const e=byId.get(id);assert(e,id);assert(question&&category&&note&&unit,id);assert.equal(language,'');assert.match(levels,/^000000[123]$/);assert.equal(typeof answer,'string');assert(answer.trim()&&Number.isFinite(Number(answer)),id);assert(e.check,id);assert(e.source==='author-calculation'||/^https:\/\//.test(e.source),id);}
});
