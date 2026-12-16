// Offline-Cache. Bei jeder Änderung an den Dateien VERSION erhöhen.
const VERSION='mk-v109';
const FILES=['./','index.html','style.css','motion.js','app.js','store.js','theme.js','sync.js','report.js','matchcard.js','melden.html','m/','melden.js','import.js','manifest.webmanifest','icons/logo.png','icons/welcome-1.webp','icons/welcome-2.webp','icons/welcome-3.webp','icons/welcome-pc.webp','icons/logo-weiss.png','icons/favicon.png','favicon.ico','icons/apple-touch-icon.png','icons/icon-maskable.png','icons/icon-192.png','icons/icon-512.png','vendor/jspdf.umd.min.js','vendor/jspdf.plugin.autotable.min.js','vendor/sql-wasm.js','vendor/sql-wasm.wasm','vendor/uicons/uicons-mk.css','vendor/uicons/uicons-mk.woff2','vendor/inter/Inter.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  // Anleitungs-Videos direkt vom Netz (Safari braucht dafür Teil-Anfragen)
  if(new URL(e.request.url).pathname.includes('/help/'))return;
  // Netzwerk zuerst und am HTTP-Cache vorbei prüfen (damit Updates sofort ankommen), sonst Cache.
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok&&new URL(e.request.url).origin===location.origin){const c=r.clone();caches.open(VERSION).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./'):Response.error()))))});
