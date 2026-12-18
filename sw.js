// Offline-Speicher für den Pensionsrechner (nur wenn als eigene Web-App gehostet, z. B. GitHub Pages)
const C="pension-v48";
const FILES=["./","index.html","app.js","calc.js","werte.json","jspdf.umd.min.js","pdfcrypt.js","pdfzoom.js","anleitung.js","aussehen.js","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET") return;
  const same=new URL(e.request.url).origin===self.location.origin;
  const key=same?new URL(e.request.url).pathname.replace(/^.*\//,"./").replace(/^\.\/$/,"./")||"./":e.request;
  e.respondWith((same?fetch(e.request.url,{cache:"no-cache"}):fetch(e.request)).then(r=>{if(same&&r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(key,cp));}return r;}).catch(()=>caches.match(key,{ignoreSearch:true}).then(m=>m||caches.match(e.request,{ignoreSearch:true}))));
});
