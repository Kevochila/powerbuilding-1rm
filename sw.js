'use strict';
const VERSION='2.0-rc7',CACHE='powerbuilding-app-v2-rc7';
const FILES=['./','./index.html','./storage.js?v=2.0-rc7','./storage-session.js?v=2.0-rc7','./app.js?v=2.0-rc7','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./logo.svg','./docs/schema/gymratz-program-v1.schema.json','./docs/examples/program-v1.example.json','./docs/examples/program-v1.cycle.example.json','./docs/gymratz-conversion-guide.txt','./docs/gymratz-conversion-prompt.txt'];
const urls=FILES.map(x=>new URL(x,self.registration.scope).href),core=urls.slice(0,5);
async function inspectCore(c){
 const missing=[];
 for(const u of core){
  const r=await c.match(u);
  if(!r||!r.ok){missing.push(u);continue}
  const mime=r.headers.get('content-type')||'';
  if((u===core[0]||u===core[1])&&!((await r.clone().text()).includes('src="app.js?v='+VERSION+'"')))missing.push(u);
  else if(new URL(u).pathname.endsWith('.js')&&/text\/html/i.test(mime))missing.push(u);
  else if(u===core[4]&&!(await r.clone().text()).includes("const OFFLINE_VERSION='"+VERSION+"'"))missing.push(u);
 }
 return missing;
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 await c.addAll(core.map(u=>new Request(u,{cache:'reload'})));
 if((await inspectCore(c)).length)throw Error('Caché esencial incompleta o de otra versión');
 // Optional files must not block an otherwise usable offline shell.
 for(const u of urls.slice(core.length)){try{await c.addAll([new Request(u,{cache:'reload'})])}catch(e){}}
})()));
// No forced activation, client takeover, cache removal or training data writes.
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url),scope=new URL(self.registration.scope);
 if(u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 const index=new URL('./index.html',scope).href;
 const target=e.request.mode==='navigate'&&u.pathname===scope.pathname?core[0]:e.request.mode==='navigate'&&u.pathname===new URL(index).pathname?index:urls.includes(u.href)?u.href:null;
 if(target)e.respondWith(caches.open(CACHE).then(async c=>{
  const cached=await c.match(target);
  if(cached)return cached;
  // Do not substitute an essential resource from another version.
  if(core.includes(target))return Response.error();
  try{return await fetch(e.request)}catch(e){return Response.error()}
 }));
});
self.addEventListener('message',e=>{
 if(e.data?.type!=='GYMRATZ_OFFLINE_CHECK'||!e.ports?.[0])return;
 const port=e.ports[0];
 e.waitUntil((async()=>{try{const c=await caches.open(CACHE),missing=await inspectCore(c);port.postMessage({version:VERSION,ready:missing.length===0,missing:missing.map(u=>new URL(u).pathname)})}catch(e){port.postMessage({version:VERSION,ready:false,error:'No se pudo leer la caché esencial'})}})());
});
