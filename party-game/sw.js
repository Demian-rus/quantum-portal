// G46 2026-10-28: refresh the installed PWA catalog after the versioned editorial release.
const CACHE='kvip-pwa-v123-20261222-silent';
const CORE=['./','./index.html','./style.css?v=46','./setup-wizard.css?v=11','./setup-wizard.js?v=16','./team-game.css?v=5','./responsive-layout.css?v=2','./task042-round.css?v=9','./device-dictionary.css?v=1','./team-format.js?v=3','./team-storage.js?v=10','./team-engine.js?v=18','./team-controller.js?v=21','./cards.js?v=12','./approx-questions.js?v=7','./mode-config.js?v=4','./mode-compatibility.js?v=1','./rules.js?v=6','./penalties.js?v=3','./risk-planner.js?v=1','./modifiers.js?v=3','./round-planner.js?v=3','./task-history.js?v=1','./modifiers-v2.js?v=3','./content-packs.js?v=23','./editorial-edition.js?v=1','./editorial-edition-v2.js?v=1','./catalog-delta.js?v=1','./editorial-release-v2.js?v=3','./editorial-runtime.js?v=4','./prompt-revisions.js?v=1','./device-dictionary.js?v=2','./device-dictionary-runtime.js?v=2','./device-dictionary-sync.js?v=1','./device-dictionary-view.js?v=1','./presets.js?v=4','./immersive-viewport.js?v=1','./rules-guide.js?v=1','./menu-navigation.js?v=14','./setup-view.js?v=9','./setup-controls.js?v=5','./audio.js?v=1','./round-views.js?v=4','./match-views.js?v=7','./timer-view.js?v=9','./round-selection.js?v=9','./tiebreak.js?v=6','./round-settlement.js?v=7','./timer-controller.js?v=2','./round-presentation.js?v=12','./round-actions.js?v=3','./storage-controller.js?v=6','./session-restoration.js?v=15','./team-statistics.js?v=2',
  './player-profiles.js?v=8','./profile-views.js?v=5','./profile-backup.js?v=2','./profile-backup-view.js?v=2','./card-reports.js?v=3','./card-reports-view.js?v=4','./card-feedback.js?v=1','./feedback-clock.js?v=2','./card-feedback-view.js?v=4','./result-review.js?v=3','./result-review-view.js?v=6','./app.js?v=71','./words.js?v=2','./extra-words.js?v=1','./curated-words.js?v=1','./curated-songs.js?v=1','./curated-people.js?v=1','./mode-images.js?v=6','./manifest.webmanifest?v=3','./assets/bg-home.webp?v=4','./assets/bg-setup.webp?v=3','./assets/bg-game.webp?v=3','./assets/icon-192.png?v=2','./assets/icon-512.png?v=2','./assets/icon-maskable-192.png?v=2','./assets/icon-maskable-512.png?v=2',...['talk','mime','draw','sing','yesno','secret','blitz','approx'].map(id=>'./assets/modes/'+id+'.webp?v=3')];
self.addEventListener('install',event=>{
  // A new worker must cache the deployed bundle, even while older HTTP responses
  // are still fresh. Otherwise an offline reload can reopen the previous UI.
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>(key.startsWith('iskra-pwa-')||key.startsWith('kvip-pwa-'))&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  // Protected API sessions/receipts explicitly bypass the static PWA cache.
  if(request.cache==='no-store')return;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  // Network-first for page navigation: users of the installed PWA receive UI updates.
  if(request.mode==='navigate'){
    event.respondWith(fetch(request).then(response=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put('./index.html',copy));}
      return response;
    }).catch(()=>caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(request).then(cached=>
    cached||fetch(request).then(response=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(request,copy));}
      return response;
    })
  ));
});
