// 포포의 별섬 대모험 — Service Worker (offline-first, cache version popo-star-island-v1.1.0)
const CACHE = 'popo-star-island-v1.1.0';
const SCOPE = new URL('./', self.location.href);
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './levels.js',
  './audio.js',
  './game.js',
  './manifest.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((a) => new URL(a, SCOPE).href)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('popo-star-island-') && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cacheKey = url.origin + url.pathname + url.search;
    const hit = await cache.match(cacheKey, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && url.href.startsWith(SCOPE.href)) {
        cache.put(req, res.clone());
      }
      return res;
    } catch (err) {
      if (req.mode === 'navigate') {
        const fallback = await cache.match(new URL('./index.html', SCOPE).href);
        if (fallback) return fallback;
      }
      throw err;
    }
  })());
});
