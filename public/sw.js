// Guilda DC service worker: makes the app installable, keeps static files at hand and shows a friendly page offline.
// Pages are never cached: each one is private to the member and changes on every visit (and logout must stick).
const VERSION = 'guilda-v1';
const CACHE = `${VERSION}-static`;
const OFFLINE = '/app/offline.html';
const PRECACHE = [OFFLINE, '/app/icon-192.png', '/site/tiamat-chibi.webp'];
const MAX_ENTRIES = 150;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (!key.startsWith(VERSION)) await caches.delete(key);
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

async function remember(request, response) {
  if (!response || !(response.ok || response.type === 'opaque')) return;
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES))) if (!key.url.endsWith(OFFLINE)) await cache.delete(key);
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return (await event.preloadResponse) || await fetch(request); }
      catch { return (await caches.match(OFFLINE)) || Response.error(); }
    })());
    return;
  }

  const own = url.origin === self.location.origin;
  // Fingerprinted build files and font files never change under the same name: cache first.
  if ((own && url.pathname.startsWith('/_astro/')) || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(caches.match(request).then(hit => hit || fetch(request).then(response => { event.waitUntil(remember(request, response.clone())); return response; })));
    return;
  }
  // Art and the fonts stylesheet may change under the same name: answer from cache, refresh behind the scenes.
  if ((own && /^\/(guild|site|app)\//.test(url.pathname)) || url.origin === 'https://fonts.googleapis.com') {
    event.respondWith(caches.match(request).then(hit => {
      const fresh = fetch(request).then(response => { event.waitUntil(remember(request, response.clone())); return response; });
      if (hit) { event.waitUntil(fresh.catch(() => {})); return hit; }
      return fresh;
    }));
  }
  // Everything else (pages fetched by the router, APIs, auth, member photos) goes straight to the network.
});


// Restrict destinations to Guild pages; never navigate to a URL supplied by an arbitrary payload.
const destination = value => ['/quests','/aniversarios','/taverna'].includes(value)?value:'/quests';
const guildPath = path => `${new URL(self.registration.scope).pathname.replace(/\/$/,'')}${path}`;
self.addEventListener('push',event=>{
 let data;try{data=event.data.json();}catch{return;}
 event.waitUntil(self.registration.showNotification(data.title||'Guilda do Dragão Careca',{
  body:data.body||'Uma aventura espera por você.',icon:'/app/icon-192.png',badge:'/app/favicon-32.png',
  tag:data.tag||'guilda-aviso',data:{path:destination(data.path)}
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();const path=destination(event.notification.data?.path);
 event.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const w of windows){const current=new URL(w.url);if(current.origin===self.location.origin){
   await w.navigate(guildPath(path));await w.focus();return;
  }}await self.clients.openWindow(guildPath(path));
 })());
});
