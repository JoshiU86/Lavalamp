const C='wl-v1';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['./','index.html','icon.svg','manifest.webmanifest'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET')return;
 if(u.hostname==='service.pdok.nl'){
  e.respondWith(caches.open('wl-tiles').then(async c=>{
   const h=await c.match(r);
   return h||fetch(r).then(x=>{c.put(r,x.clone());return x});
  }));
  return;
 }
 if(u.origin===location.origin){
  e.respondWith(caches.match(r).then(h=>{
   const n=fetch(r).then(x=>{caches.open(C).then(c=>c.put(r,x.clone()));return x}).catch(()=>h);
   return h||n;
  }));
 }
});
