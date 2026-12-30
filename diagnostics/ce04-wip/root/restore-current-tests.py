from pathlib import Path
r=Path('quip-ce04/party-game/tests');old='kvip-pwa-v134-20261230-player-cards-02';new='kvip-pwa-v135-20261230-content-expansion-04'
for name in ['v83-upgrade-browser.cjs','v83-content-guard.test.cjs','v78-upgrade-browser.cjs','task027-upgrade-browser.cjs','task038.test.cjs','expansion021-pwa-browser.cjs','task024.test.cjs','v84-upgrade-browser.cjs','v87-upgrade-browser.cjs','v85-upgrade-browser.cjs','v86-upgrade-browser.cjs','task032.test.cjs','v88-upgrade-browser.cjs','team-upgrade-browser.cjs','ge01-infra.test.cjs']:
 p=r/name;s=p.read_text();s=s.replace(old,new).replace('precache-v134.json','precache-v135.json').replace('data-quip-bundle="134"','data-quip-bundle="135"').replace("dataset.quipBundle),'134'","dataset.quipBundle),'135'")
 if name=='expansion021-pwa-browser.cjs':s=s.replace('pinEditorialSelection(options.contentPack).edition.version),9','pinEditorialSelection(options.contentPack).edition.version),10').replace('newEdition:9','newEdition:10').replace('game.contentPack.edition.version===9','game.contentPack.edition.version===10').replace('QuipExpansion09.selectionInfo(game.contentPack)','QuipExpansion10.selectionInfo(game.contentPack)')
 if name=='ge01-infra.test.cjs':s=s.replace('catalog-expansion-v9|editorial-release-v9|collections-v8-ui|neon-wizard','catalog-expansion-v9|editorial-release-v9|catalog-expansion-v10|editorial-release-v10|collections-v8-ui|neon-wizard').replace('\\?v=[1234]','\\?v=[123456]')
 if name=='task032.test.cjs':s=s.replace("'catalog-expansion-v9.js','editorial-release-v9.js'","'catalog-expansion-v9.js','editorial-release-v9.js','catalog-expansion-v10.js','editorial-release-v10.js'")
 p.write_text(s)
for name in ['ge01-pwa-browser.cjs','neon-contract.test.cjs','profile-upgrade.cjs','gameplay01-pwa-browser.cjs']:
 p=r/name;s=p.read_text();s=s.replace(old,new).replace('precache-v134.json','precache-v135.json').replace('neon-wizard.js?v=5','neon-wizard.js?v=6').replace('collections-v8-ui.js?v=4','collections-v8-ui.js?v=5').replace("dataset.quipBundle),'134'","dataset.quipBundle),'135'")
 if name=='ge01-pwa-browser.cjs':s=s.replace('assert.equal(pin,9)','assert.equal(pin,10)').replace('newEdition:9','newEdition:10')
 if name=='profile-upgrade.cjs':s=s.replace('coverage.length,96','coverage.length,98').replace('Current v134 runtime','Current v135 runtime and v10')
 if name=='gameplay01-pwa-browser.cjs':
  s=s.replace('v128/v129/v130/v131/v132/v133 -> candidate v134','v128/v129/v130/v131/v132/v133/v134 -> candidate v135')
  s=s.replace("base=process.argv.includes('--from-v133')", "base=process.argv.includes('--from-v134')?'34c3306554dccb751d3cb0880fd3cf386bdd6457':process.argv.includes('--from-v133')")
  s=s.replace("oldBundle=process.argv.includes('--from-v133')", "oldBundle=process.argv.includes('--from-v134')?'134':process.argv.includes('--from-v133')")
  s=s.replace("['131','132','133'].includes", "['131','132','133','134'].includes").replace("const oldCache=oldBundle==='133'?", "const oldCache=oldBundle==='134'?'kvip-pwa-v134-20261230-player-cards-02':oldBundle==='133'?")
  s=s.replace("unavailable=oldBundle==='133'?", "unavailable=oldBundle==='134'?'catalog-expansion-v10.js':oldBundle==='133'?").replace('pinEditorialSelection(options.contentPack).edition.version),9','pinEditorialSelection(options.contentPack).edition.version),10').replace('newEdition:9','newEdition:10').replace('game.contentPack.edition.version===9','game.contentPack.edition.version===10').replace('QuipExpansion09.selectionInfo(game.contentPack)','QuipExpansion10.selectionInfo(game.contentPack)').replace("['catalog-expansion-v9.js','editorial-release-v9.js'", "['catalog-expansion-v10.js','editorial-release-v10.js','catalog-expansion-v9.js','editorial-release-v9.js'")
 p.write_text(s)
p=r/'expansion03.test.cjs';s=p.read_text();s=s.replace('candidate=game.contentPack,settings=',"candidate={...game.contentPack,edition:{id:'quip',version:9,digest:QUIP_EXPANSION_V9.digest}},settings=");p.write_text(s)
p=r/'card-difficulty.test.cjs';s=p.read_text().replace("newGame();(()=>{const levels=['easy'", "newGame();game.contentPack={...game.contentPack,edition:{id:'quip',version:9,digest:QUIP_EXPANSION_V9.digest}};(()=>{const levels=['easy'",1);p.write_text(s)
p=r/'expansion021.test.cjs';s=p.read_text().replace('assert.equal(g.edition,9)','assert.equal(g.edition,10)');p.write_text(s)
p=r/'task042a.test.cjs';s=p.read_text().replace("assert.equal(h.eval('game.contentPack.edition.version'),9)","assert.equal(h.eval('game.contentPack.edition.version'),10)");p.write_text(s)
for name in ['catalog-counts.test.cjs','task038.test.cjs']:
 p=r/name;s=p.read_text().replace('...QUIP_EXPANSION_V9.rows]','...QUIP_EXPANSION_V9.rows,...QUIP_EXPANSION_V10.rows]').replace("game.contentPack.edition.version===9&&tag!=='everyday'","game.contentPack.edition.version===(legacyRecord?9:10)&&tag!=='everyday'")
 if name=='task038.test.cjs':s=s.replace('assert(row.valid);',"assert(row.valid,JSON.stringify({format,mode,difficulty,row}));")
 p.write_text(s)
p=r/'catalog-counts-browser.cjs';s=p.read_text().replace('QUIP_EXPANSION_V9.rows.length-32','QUIP_EXPANSION_V9.rows.length+QUIP_EXPANSION_V10.rows.length-32').replace('QUIP_EXPANSION_V9.rows.filter(r=>r[2]===e.pack.id).length-','QUIP_EXPANSION_V9.rows.filter(r=>r[2]===e.pack.id).length+QUIP_EXPANSION_V10.rows.filter(r=>r[2]===e.pack.id).length-');p.write_text(s)
for name in ['expansion021-browser.cjs','mobile-layout.cjs']:
 p=r/name;s=p.read_text().replace('QuipExpansion09.selectionInfo(QuipExpansion09.compose','QuipExpansion10.selectionInfo(QuipExpansion10.compose');p.write_text(s)
p=Path('quip-ce04/diagnostics/tournament01/pwa.cjs');s=p.read_text().replace("dataset.quipBundle),'134'","dataset.quipBundle),'135'").replace('precache-v134.json','precache-v135.json').replace('kvip-pwa-v134-','kvip-pwa-v135-');p.write_text(s)
for name in ['quip-game.yml','quip-mobile034.yml']:
 p=Path('quip-ce04/.github/workflows')/name;s=p.read_text().replace("      - 'codex/quip-player-cards-02-implementation'", "      - 'codex/quip-player-cards-02-implementation'\n      - 'codex/quip-content-expansion-04-30000'").replace("'codex/quip-player-cards-02-implementation']","'codex/quip-player-cards-02-implementation', 'codex/quip-content-expansion-04-30000']")
 if name=='quip-game.yml':s=s.replace('      - run: node party-game/scripts/expansion021-build.cjs --check', '      - run: node party-game/scripts/expansion021-build.cjs --check\n      - run: node party-game/scripts/expansion04-build.cjs --check\n      - run: node --test party-game/tests/expansion04.test.cjs party-game/tests/expansion04-source.test.cjs').replace('node party-game/tests/gameplay01-pwa-browser.cjs --from-v133','node party-game/tests/gameplay01-pwa-browser.cjs --from-v133\n          node party-game/tests/gameplay01-pwa-browser.cjs --from-v134\n          CHROME_BIN=/usr/bin/google-chrome node party-game/tests/expansion04-tournament-pwa.cjs')
 p.write_text(s)
