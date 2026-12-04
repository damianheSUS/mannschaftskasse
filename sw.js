// Offline-Cache. Bei jeder Änderung an den Dateien VERSION erhöhen.
const VERSION='mk-v30';
const FILES=['./','index.html','style.css','app.js','store.js','theme.js','sync.js','push.js','manifest.webmanifest','icons/logo.png','icons/favicon.png','icons/apple-touch-icon.png','icons/icon-maskable.png','icons/icon-192.png','icons/icon-512.png','vendor/jspdf.umd.min.js','vendor/jspdf.plugin.autotable.min.js','vendor/sql-wasm.js','vendor/sql-wasm.wasm','vendor/uicons/uicons-mk.css','vendor/uicons/uicons-mk.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  // Netzwerk zuerst (damit Updates ankommen), sonst Cache.
  e.respondWith(fetch(e.request).then(r=>{if(r.ok&&new URL(e.request.url).origin===location.origin){const c=r.clone();caches.open(VERSION).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./'):Response.error()))))});
// Push-Benachrichtigungen (Erinnerungen für den Kassenwart)
self.addEventListener('push',e=>{let d={};try{d=e.data?e.data.json():{}}catch{d={body:e.data?e.data.text():''}}
  e.waitUntil(self.registration.showNotification(d.title||'Mannschaftskasse',{body:d.body||'',icon:'icons/icon-192.png',badge:'icons/favicon.png',tag:d.tag||undefined,data:{url:d.url||'./'}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=new URL(e.notification.data?.url||'./',self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if(c.url.startsWith(self.registration.scope)){c.postMessage({go:new URL(url).hash});return c.focus()}}return self.clients.openWindow(url)}))});
