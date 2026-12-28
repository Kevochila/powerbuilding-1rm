'use strict';
const CACHE='powerbuilding-app-v2-dev11b';
const FILES=['./index.html','./storage.js','./storage-session.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./logo.svg','./docs/schema/gymratz-program-v1.schema.json','./docs/examples/program-v1.example.json'];
const urls=FILES.map(x=>new URL(x,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(urls.map(u=>new Request(u,{cache:'reload'}))))));
// Do not skipWaiting or claim: existing clients finish with the old worker.
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url),scope=new URL(self.registration.scope);
  if(u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
  const index=new URL('./index.html',scope).href;
  const target=e.request.mode==='navigate'&&(u.pathname===scope.pathname||u.pathname===new URL(index).pathname)?index:urls.includes(u.href)?u.href:null;
  if(target)e.respondWith(caches.open(CACHE).then(async c=>await c.match(target)||Response.error()));
});
