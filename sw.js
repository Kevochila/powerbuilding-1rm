'use strict';
const CACHE='powerbuilding-app-v2-rc2';
const FILES=['./index.html','./storage.js?v=2.0-rc2','./storage-session.js?v=2.0-rc2','./app.js?v=2.0-rc2','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./logo.svg','./docs/schema/gymratz-program-v1.schema.json','./docs/examples/program-v1.example.json'];
const urls=FILES.map(x=>new URL(x,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  await c.addAll(urls.map(u=>new Request(u,{cache:'reload'})));
  for(const u of urls){const r=await c.match(u);if(!r||!r.ok)throw Error('Recurso offline ausente');if(new URL(u).pathname.endsWith('.js')&&/text\/html/i.test(r.headers.get('content-type')||''))throw Error('Respuesta HTML en lugar de script')}
})()));
// Do not skipWaiting or claim: existing clients finish with the old worker.
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url),scope=new URL(self.registration.scope);
  if(u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
  const index=new URL('./index.html',scope).href;
  const target=e.request.mode==='navigate'&&(u.pathname===scope.pathname||u.pathname===new URL(index).pathname)?index:urls.includes(u.href)?u.href:null;
  if(target)e.respondWith(caches.open(CACHE).then(async c=>await c.match(target)||Response.error()));
});
