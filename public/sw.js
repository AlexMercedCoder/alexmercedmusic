// Lightweight offline-capable Service Worker for AlexMercedMusic.com PWA & Groovebox.
const CACHE_NAME = 'amm-pwa-v1';
const PRECACHE_URLS = [
  '/groovebox/',
  '/tools/',
  '/manifest.webmanifest',
  '/scripts/groovebox-audio.js',
  '/scripts/chord-audio.js',
  '/scripts/fx-audio.js',
  '/scripts/sample-audio.js',
  '/scripts/theory-audio.js',
  '/scripts/midi-input.js',
  '/scripts/webmcp-helper.js',
  '/scripts/vendor/lamejs-1.2.7.js',
  '/scripts/vendor/tone-15.1.22.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok && (url.pathname.startsWith('/scripts/') || url.pathname === '/groovebox/' || url.pathname === '/tools/' || url.pathname.startsWith('/_astro/'))) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(event.request)),
  );
});
