// G46 2026-10-28: refresh the installed PWA catalog after the versioned editorial release.
const CACHE='kvip-pwa-v137-20270101-settings-games-01';
const CORE=['./achievement-engine.js?v=1','./profile-achievements-icons.js?v=1','./profile-achievements-view.js?v=1','./achievement-celebration.js?v=1','./profile-achievements.css?v=1','./achievement-celebration.css?v=1','./tournament.css?v=2','./tournament-review.css?v=1','./tournament-engine.js?v=2','./tournament-math.js?v=1','./tournament-storage.js?v=3','./tournament-view.js?v=2','./tournament-controller.js?v=2','./tournament-setup.js?v=3','./assets/legacy-fonts/unbounded-Yq6W-LOTXCb04q32xlpwu8Zf.woff2','./assets/legacy-fonts/unbounded-Yq6W-LOTXCb04q32xlpwtcZfrxE.woff2','./assets/legacy-fonts/unbounded-Yq6W-LOTXCb04q32xlpwtMZfrxE.woff2','./assets/legacy-fonts/unbounded-Yq6W-LOTXCb04q32xlpwv8ZfrxE.woff2','./assets/legacy-fonts/unbounded-Yq6W-LOTXCb04q32xlpwtsZfrxE.woff2','./assets/legacy-fonts/manrope-xn7gYHE41ni1AdIRggexSg.woff2','./assets/legacy-fonts/manrope-xn7gYHE41ni1AdIRggmxSuXd.woff2','./assets/legacy-fonts/manrope-xn7gYHE41ni1AdIRggixSuXd.woff2','./assets/legacy-fonts/manrope-xn7gYHE41ni1AdIRggSxSuXd.woff2','./assets/legacy-fonts/manrope-xn7gYHE41ni1AdIRggOxSuXd.woff2','./assets/legacy-fonts/manrope-xn7gYHE41ni1AdIRggqxSuXd.woff2','./legacy-fonts.css?v=1','./gameplay-modifiers.css?v=2','./gameplay-art.css?v=3','./assets/neon/home-deck.svg','./neon-font.css?v=1','./assets/neon/fonts/manrope-regular.woff?v=1','./assets/neon/fonts/manrope-bold.woff?v=1','./neon-wizard.css?v=3','./neon-sheets.css?v=1','./neon-layout.css?v=1','./assets/neon/icons.svg?v=1','./neon-wizard.js?v=6','./collections-v8.css?v=1','./collections-v8-ui.js?v=6','./catalog-expansion-v8.js?v=1','./legacy-word-members-v8.js?v=1','./editorial-release-v8.js?v=1','./catalog-expansion-v9.js?v=1','./editorial-release-v9.js?v=1','./catalog-expansion-v10.js?v=1','./editorial-release-v10.js?v=2','./words-catalog-v10.js?v=1','./words-model.js?v=2','./words-runtime.js?v=2','./words-view.css?v=3','./settings-games-neon.css?v=1','./collections.css?v=1','./collections-ui.js?v=1','./catalog-expansion-v7.js?v=1','./editorial-release-v7.js?v=1','./','./index.html','./style.css?v=47','./setup-wizard.css?v=11','./setup-wizard.js?v=19','./team-game.css?v=5','./responsive-layout.css?v=3','./task042-round.css?v=9','./device-dictionary.css?v=1','./team-format.js?v=3','./team-storage.js?v=10','./team-engine.js?v=22','./team-controller.js?v=28','./cards.js?v=12','./approx-questions.js?v=7','./mode-config.js?v=4','./mode-compatibility.js?v=1','./rules.js?v=7','./penalties.js?v=3','./risk-planner.js?v=1','./modifiers.js?v=4','./round-planner.js?v=4','./task-history.js?v=2','./modifiers-v2.js?v=3','./gameplay01-words.js?v=1','./gameplay01-modes.js?v=1','./gameplay-modifiers.js?v=1','./content-packs.js?v=23','./editorial-edition.js?v=1','./editorial-edition-v2.js?v=1','./catalog-delta.js?v=1','./editorial-release-v2.js?v=3','./catalog-delta-v4.js?v=1','./editorial-release-v4.js?v=1','./catalog-persons-v5.js?v=1','./editorial-release-v5.js?v=1','./quality01-words.js?v=1','./catalog-quality-v6.js?v=1','./editorial-release-v6.js?v=1','./editorial-runtime.js?v=5','./prompt-revisions.js?v=1','./device-dictionary.js?v=2','./device-dictionary-runtime.js?v=2','./device-dictionary-sync.js?v=1','./words-view.js?v=2','./settings-games-neon.js?v=1','./presets.js?v=5','./immersive-viewport.js?v=1','./rules-guide.js?v=2','./menu-navigation.js?v=20','./setup-view.js?v=11','./setup-controls.js?v=9','./audio.js?v=1','./round-views.js?v=5','./match-views.js?v=7','./timer-view.js?v=11','./round-selection.js?v=11','./tiebreak.js?v=7','./round-settlement.js?v=7','./timer-controller.js?v=4','./round-presentation.js?v=15','./modifier-cards-data.js?v=1','./modifier-cards.js?v=1','./modifier-cards-dialog.js?v=1','./modifier-cards.css?v=1','./round-actions.js?v=4','./storage-controller.js?v=7','./session-restoration.js?v=17','./team-statistics.js?v=3',
  './player-profiles.js?v=10','./profile-views.js?v=8','./profile-backup.js?v=4','./profile-backup-view.js?v=4','./card-reports.js?v=3','./card-reports-view.js?v=5','./card-feedback.js?v=1','./feedback-clock.js?v=2','./card-feedback-view.js?v=4','./result-review.js?v=5','./result-review-view.js?v=8','./app.js?v=74','./words.js?v=2','./extra-words.js?v=1','./curated-words.js?v=1','./curated-songs.js?v=1','./curated-people.js?v=1','./mode-images.js?v=6','./manifest.webmanifest?v=3','./assets/bg-home.webp?v=4','./assets/bg-setup.webp?v=3','./assets/bg-game.webp?v=3','./assets/icon-192.png?v=2','./assets/icon-512.png?v=2','./assets/icon-maskable-192.png?v=2','./assets/icon-maskable-512.png?v=2',...['talk','mime','draw','sing','yesno','secret','blitz','approx'].map(id=>'./assets/modes/'+id+'.webp?v=3')];
// Only this release's verified bytes may run, including during recovery.
const INVENTORY_HASH='ed44b18386e641d6285eb62f90c6dfb22c9a8f458d46141b68e5b7c438d0b1bf';
const shellURL=new URL('./index.html',self.location.href).href,startURL=new URL('./',self.location.href);
const inventoryURL=new URL('./precache-v137.json',self.location.href).href;
const assetURLs=new Set(CORE.map(url=>new URL(url,self.location.href).href));
const marker='X-Quip-Verified-SHA256';
let knownInventory;
const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
const network=url=>fetch(new Request(url,{cache:'reload',mode:'same-origin',redirect:'error'}));
async function verifiedInventory(cache){
  if(knownInventory)return knownInventory;
  for(const [remote,get] of [[false,()=>cache.match(inventoryURL)],[true,()=>network(inventoryURL)]]){
    try{
      const response=await get();if(!response||!response.ok)continue;
      const bytes=await response.arrayBuffer();if(await digest(bytes)!==INVENTORY_HASH)continue;
      const byPath=JSON.parse(new TextDecoder().decode(bytes)),table=new Map();
      for(const path of CORE){const value=byPath[path];if(!/^[a-f0-9]{64}$/.test(value))throw Error('Missing release checksum');table.set(new URL(path,self.location.href).href,value);}
      if(Object.keys(byPath).length!==table.size)throw Error('Unexpected release entry');
      if(remote)await cache.put(inventoryURL,new Response(bytes,{headers:{'Content-Type':'application/json'}}));
      return knownInventory=table;
    }catch{}
  }
  throw Error('Release inventory unavailable');
}
async function verifiedAsset(cache,url,table,install=false){
  const expected=table.get(url);if(!expected)throw Error('Not in release');
  const stored=install?null:await cache.match(url);
  if(stored?.ok&&stored.headers.get(marker)===expected)return stored;
  for(const get of [()=>stored,()=>network(url)]){
    try{
      const response=await get();if(!response||!response.ok)continue;
      const bytes=await response.arrayBuffer();if(await digest(bytes)!==expected)continue;
      const headers=new Headers(response.headers);headers.delete('Content-Encoding');headers.delete('Content-Length');headers.set(marker,expected);
      const safe=new Response(bytes,{headers});await cache.put(url,safe.clone());return safe;
    }catch{}
  }
  throw Error('This asset is not available in the installed edition');
}
async function completeRelease(cache,table,install=false){
  // Limit peak memory on phones. Navigation checks the release marks, not the
  // large bodies, unless an entry was actually evicted/replaced.
  for(let i=0;i<CORE.length;i+=4)await Promise.all(CORE.slice(i,i+4).map(path=>verifiedAsset(cache,new URL(path,self.location.href).href,table,install)));
}
function unavailable(navigation=false){
  const text=navigation?'<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Восстановление КВИП</title><main><h1>Не удалось открыть установленную версию КВИП</h1><p>Часть файлов недоступна. Сохранения не изменены. Подключитесь к интернету и попробуйте ещё раз.</p><a href="./">Повторить</a></main></html>':'Installed release asset unavailable';
  return new Response(text,{status:503,headers:{'Content-Type':navigation?'text/html; charset=utf-8':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
self.addEventListener('install',event=>{
  // The worker is not promoted if a missing OR successful but mixed response
  // fails the frozen inventory. A future release must use a new CACHE name.
  event.waitUntil((async()=>{const cache=await caches.open(CACHE),table=await verifiedInventory(cache);await completeRelease(cache,table,true);await self.skipWaiting();})());
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>(key.startsWith('iskra-pwa-')||key.startsWith('kvip-pwa-'))&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==startURL.origin)return;
  if(request.mode==='navigate'){
    if(url.pathname!==startURL.pathname&&url.pathname!==new URL(shellURL).pathname)return;
    if(request.cache==='no-store')return;
    event.waitUntil(self.registration.update().catch(()=>{}));
    event.respondWith((async()=>{
      const cache=await caches.open(CACHE),table=await verifiedInventory(cache);
      await completeRelease(cache,table);
      const shell=await verifiedAsset(cache,shellURL,table);
      const page=(await shell.text()).replace('<html lang="ru">','<html lang="ru" data-quip-bundle="137">');
      return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8'}});
    })().catch(()=>unavailable(true)));return;
  }
  if(!assetURLs.has(url.href))return;
  event.respondWith((async()=>{const cache=await caches.open(CACHE);return verifiedAsset(cache,url.href,await verifiedInventory(cache));})().catch(()=>unavailable()));
});
