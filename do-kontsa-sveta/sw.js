/* Build embeds a generation hash and the frozen response byte digests. Nothing outside our scope is cached. */
'use strict';
const ROOT=new URL('./',self.registration.scope),PREFIX='dks-pwa-'+encodeURIComponent(ROOT.pathname)+'::',
      NAME=PREFIX+'9f55287de95c761f24db',FILES={"index.html":"d8f841cd7162c393db7c53ef089195efb1837c63a828065aaac47ea08c56198a","manifest.webmanifest":"1271be006f6340e4cea3ca7bed6ec7159c0131f5a027d3deec1dba7a26d53c8a","icon.svg":"9fa62582cc72d81d11afa584166c1df01c31e4a5e719d84cc39ac740e50244c1","icon-192.png":"fdde6710b26bbe3bbcc444a2c5343f5b1293fd963b14a32c3f056c16e04a274e","icon-512.png":"d521395c8cc8cb97bf18c60d6835509e97c683c31eecc3d186c18c5a1009d6c9","icon-maskable-512.png":"db1467eb4cd897a3889907636f8cca6710f2771a4fe60e93b35e2b2baab9068d"},SHELL=new URL('index.html',ROOT).href;
const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(NAME);
  try{
    // Do not activate a half-updated release. Verify bytes before writing.
    for(const [rel,expected] of Object.entries(FILES)){
      const url=new URL(rel,ROOT).href,response=await fetch(new Request(url,{cache:'reload',mode:'same-origin',redirect:'error'}));
      if(!response.ok||response.type==='opaque'||await sha(await response.clone().arrayBuffer())!==expected)throw new Error('incomplete edition: '+rel);
      await cache.put(url,response);
    }
    await self.skipWaiting();
  }catch(error){await caches.delete(NAME);throw error;}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const names=await caches.keys();
  await Promise.all(names.filter(k=>k.startsWith(PREFIX)&&k!==NAME).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const r=event.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
  const rel=u.pathname.slice(ROOT.pathname.length),nav=r.mode==='navigate'&&(rel===''||rel==='index.html');
  if(!nav&&!Object.hasOwn(FILES,rel))return;
  event.respondWith((async()=>{
    const cache=await caches.open(NAME),url=nav?SHELL:new URL(rel,ROOT).href,hit=await cache.match(url);
    if(hit)return hit;
    // Storage eviction: never combine two releases or return another app's shell.
    try{
      const data=await fetch(new Request(url,{cache:'reload',mode:'same-origin',redirect:'error'}));
      if(!data.ok||await sha(await data.clone().arrayBuffer())!==FILES[nav?'index.html':rel])throw Error();
      await cache.put(url,data.clone());return data;
    }catch{
      return new Response(nav?'<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>До конца света</title><h1>Станция пока не загружена</h1><p>Подключитесь к интернету и снова откройте игру. Сохранение не изменено.</p></html>':'Нет сохранённого ресурса.',{status:503,headers:{'Content-Type':nav?'text/html; charset=utf-8':'text/plain; charset=utf-8'}});
    }
  })());
});
