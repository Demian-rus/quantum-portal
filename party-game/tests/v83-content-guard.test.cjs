'use strict';
const {normalizeTask032}=require('./task032-contract.cjs');
const {withoutRiskDispatch}=require('./selection-source.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'../..'),base='fd644e77cb66c74c17aa90842eda76a2894466d6';
const git=a=>cp.execFileSync('git',a,{cwd:root,encoding:'utf8',maxBuffer:12000000});
test('original v85 runtime untouched; content-only additions are explicitly versioned',()=>{
 const changed=git(['diff','--name-only',base,'HEAD','--','party-game/content','party-game/cards.js','party-game/content-packs.js','party-game/approx-questions.js','party-game/curated-words.js','party-game/curated-songs.js','party-game/curated-people.js','party-game/words.js','party-game/extra-words.js']).trim().split('\n').filter(Boolean);
 const manifest=require('../content/manifest.json');
 const editorial=['geography-expansion-v1-review.md','geography-expansion-v2-review.md','science-expansion-v1-review.md','science-expansion-v2-review.md','science-expansion-v3-review.md','idiom-expansion-v1-review.md','idiom-expansion-v2-review.md','science-expansion-v4-review.md','general-expansion-v2-review.md','general-diversity-v1-review.md','general-diversity-v2-review.md','general-diversity-v3-review.md','general-diversity-v4-review.md','general-diversity-v5-review.md','general-diversity-v6-review.md','general-diversity-v7-review.md','general-diversity-v8-review.md','general-diversity-v9-review.md','general-diversity-v10-review.md','general-diversity-v11-review.md','general-diversity-v12-review.md','general-diversity-v13-review.md','general-diversity-v14-review.md','general-diversity-v15-review.md','general-diversity-v16-review.md','general-diversity-v17-review.md','general-diversity-v18-review.md','general-diversity-v19-review.md','general-diversity-v20-review.md','general-diversity-v21-review.md','general-diversity-v22-review.md','general-diversity-v23-review.md','general-diversity-v24-review.md','general-diversity-v25-review.md','general-diversity-v26-review.md','general-diversity-v27-review.md','general-diversity-v28-review.md','general-diversity-v29-review.md','general-diversity-v30-review.md','general-diversity-v31-review.md','general-editorial-v1-review.md','general-editorial-v2-review.md','modifiers-v3-review-proposals.md','content400-independent-audit-v1.md','content400-independent-audit-v1.json','CONTENTS-ROADMAP-2026.md','general-memes-v1-review.md','general-games-v1-review.md','general-games-v2-review.md','general-games-v3-review.md','general-games-v4-review.md','general-games-v5-review.md','general-games-audience-v1-review.md','general-games-audience-v1-decisions.json','general-games-audience-v1-ci-repair.md','general-games-v7-review.md','general-games-v8-review.md','general-games-v9-review.md','general-games-v10-review.md','general-games-v11-review.md','approx-games-v1-review.md','approx-games-v1-sources.json','approx-games-v2-review.md','approx-games-v2-sources.json','approx-games-v3-review.md','approx-games-v3-sources.json','approx-games-v4-review.md','approx-games-v4-sources.json','approx-games-v5-review.md','approx-games-v5-sources.json','approx-games-v6-review.md','approx-games-v6-sources.json'];
 const valid=path=>/^(?:cards|packs)\/(?:geography-expansion-v[12]|science-expansion-v[1-4]|idiom-expansion-v[12]|general-expansion-v2|general-diversity-v(?:[1-9]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31)|general-editorial-v1|general-editorial-v2|general-memes-v1|general-games-v(?:[1-5]|7|8|9|10|11)|general-games-audience-v1|general-release-v89(?:-revisions)?)\.json$/.test(path);
 const allowed=new Set(['party-game/content/cards/task043-quality-v1.json','party-game/content/packs/task043-catalogs-v1.json','party-game/content/baseline-lock.json','party-game/content/packs/general-category-review-v1.json','party-game/content/templates/content-packs.before.js','party-game/cards.js','party-game/content-packs.js','party-game/approx-questions.js','party-game/content/questions/approx-games-v1.json','party-game/content/packs/approx-games-v1.json','party-game/content/questions/approx-games-v2.json','party-game/content/packs/approx-games-v2.json','party-game/content/questions/approx-games-v3.json','party-game/content/packs/approx-games-v3.json','party-game/content/questions/approx-games-v4.json','party-game/content/packs/approx-games-v4.json','party-game/content/questions/approx-games-v5.json','party-game/content/packs/approx-games-v5.json','party-game/content/questions/approx-games-v6.json','party-game/content/packs/approx-games-v6.json','party-game/content/manifest.json','party-game/content/templates/content-packs.after.js',...manifest.cards.filter(e=>valid(e.path)).map(e=>'party-game/content/'+e.path),...manifest.packs.filter(e=>valid(e.path)).map(e=>'party-game/content/'+e.path),...editorial.map(e=>'party-game/content/editorial/'+e)]);
 // Edition 4 uses only these individually approved append-only source files.
 for(const f of [
  'party-game/content/expansion02/reviewed-source.json',
  'party-game/content/expansion021/reviewed-source.json',
  'party-game/content/expansion03/reviewed-source.json',
  'party-game/content/expansion03/baseline-runtime.json',
  'party-game/content/expansion03/reviewed-cards.tsv',
  'party-game/content/expansion03/rejected-candidates.tsv',
  'party-game/content/expansion03/existing-theme-links.tsv',
  'party-game/content/expansion03/CONTINUATION.md',
  'party-game/content/expansion02/editorial-wip-01.zip',
  'party-game/content/ge01/core-SOURCES.md',
  'party-game/content/ge01/core-origins.json',
  'party-game/content/ge01/core-person-reserve.json',
  'party-game/content/ge01/person-v5-decisions.json',
  'party-game/content/ge01/core-rows.json',
  'party-game/content/ge01/engine-extra-rows.json',
  'party-game/content/ge01/special/numbers-evidence.json',
  'party-game/content/ge01/special/numbers.json',
  'party-game/content/ge01/special/songs-evidence.json',
  'party-game/content/ge01/special/songs.json',
  'party-game/content/ge01/special/sources.json',
  'party-game/content/ge01/theme-rows.json',
  'party-game/content/ge01/theme-sources.md',
  'party-game/content/ge01/ux-extra-rows.json',
 ])allowed.add(f);
 for(const f of require('./_contracts/quality01/approved-content.cjs'))allowed.add(f);
 // CE04 is append-only. Authorize the exact eight reviewed source/evidence
 // files and check their bytes; do not broaden the historical source whitelist.
 const ce04=require('./_contracts/expansion04/reviewed.json').filter(r=>r.path.startsWith('party-game/content/expansion04/'));
 assert.equal(ce04.length,8);for(const r of ce04){assert.equal(r.before,null,r.path);assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,r.path))).digest('hex'),r.after,r.path);allowed.add(r.path);}

 for(const file of changed)assert.ok(allowed.has(file),'Unapproved content change: '+file);
 // Authorize only the reviewed new v8 source bytes, not arbitrary future edits.
 assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,'party-game/content/expansion021/reviewed-source.json'))).digest('hex'),'9a14ad914c2db1dc5d5b71702dfc6516a7ffb6552d5841a326ae356db9e1e076','Exact reviewed CE02.1 source bytes');
 assert.equal(fs.readFileSync(path.join(root,'party-game/content/expansion02/reviewed-source.json'),'utf8'),git(['show','8d583808dc5601b326a13478006db14ef52ab4a8:party-game/content/expansion02/reviewed-source.json']),'Prior v7 source bytes');
 const known=git(['ls-tree','-r','--name-only',base,'--','party-game/content']).trim().split('\n').filter(Boolean);
 for(const file of known.filter(f=>!['party-game/content/baseline-lock.json','party-game/content/manifest.json','party-game/content/templates/content-packs.after.js'].includes(f)))assert.equal(require('../../diagnostics/task039/source-contract.cjs').normalizeTask039(fs.readFileSync(path.join(root,file),'utf8')),git(['show',base+':'+file]),file+' preexisting source preserved');
 const api=require('../scripts/content.cjs'),data=require('./content-integration-guard.cjs').verifyApprovedCatalogEvolution(root),built=api.render(data);
 for(const file of ['cards.js','content-packs.js','approx-questions.js'])assert.equal(fs.readFileSync(path.join(root,'party-game',file),'utf8'),built[file],file+' matches generator');
 for(const name of ['rules.js','penalties.js','round-planner.js','round-selection.js','profile-backup.js']){
  const file='party-game/'+name;assert.equal((name==='round-selection.js'?withoutRiskDispatch(fs.readFileSync(path.join(root,file),'utf8')):normalizeTask032(fs.readFileSync(path.join(root,file),'utf8'))),git(['show',base+':'+file]));
 }
});
test('98 scripts match service-worker precache and inherited content URLs',()=>{
 const html=fs.readFileSync(path.join(root,'party-game/index.html'),'utf8'),sw=fs.readFileSync(path.join(root,'party-game/sw.js'),'utf8');
 const scripts=[...html.matchAll(/<script src="\.\/([^?"/]+\.js)\?v=(\d+)"/g)].map(x=>'./'+x[1]+'?v='+x[2]);
 assert.equal(scripts.length,98);for(const s of scripts)assert.ok(sw.includes("'"+s+"'"),s);
 assert.match(sw,/const CACHE=\x27kvip-pwa-v135-20261230-content-expansion-04\x27;/);
 for(const x of ['cards.js?v=12','content-packs.js?v=23']){assert.ok(html.includes(x));assert.ok(sw.includes(x));}
});
