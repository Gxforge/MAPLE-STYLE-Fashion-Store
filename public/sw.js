/* Public storefront shell and public images only. API, auth, admin and orders are never cached. */
const VERSION = '__BUILD_ID__';
const SHELL = `maple-shell-${VERSION}`;
const IMAGES = `maple-images-v1`;
const ASSETS = __PRECACHE_ASSETS__;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL).then(cache => cache.addAll(['/', '/logo-square.webp', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', ...ASSETS])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('maple-shell-') && key !== SHELL).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && /^\/admin(?:\/|$)/i.test(url.pathname)) return;
  if (req.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(fetch(req).then(res => {
      if (res.ok && url.pathname === '/' && !url.search) { const copy = res.clone(); event.waitUntil(caches.open(SHELL).then(cache => cache.put('/', copy)).catch(() => {})); }
      return res;
    }).catch(() => caches.match('/')));
    return;
  }
  if (url.origin === self.location.origin) {
    event.respondWith(caches.match(req, { ignoreVary: true }).then(hit => hit || fetch(req)));
    return;
  }
  // Only images from the public product bucket; never cache REST, auth, RPC or order data.
  if (req.destination === 'image' && url.origin === 'https://qnbtcoygumfibkdfxhdl.supabase.co' && url.pathname.startsWith('/storage/v1/object/public/maple-products/')) {
    event.respondWith(caches.open(IMAGES).then(async cache => {
      const cached = await cache.match(req);
      if (cached) return cached;
      const response = await fetch(req);
      if (response.ok || response.type === 'opaque') {
        try { await cache.put(req, response.clone()); const keys = await cache.keys(); if (keys.length > 220) await cache.delete(keys[0]); } catch (_) {}
      }
      return response;
    }));
  }
});
