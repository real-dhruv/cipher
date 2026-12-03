// Offline support: cache the app shell on install, serve cache-first. Never sees user files (they are never fetched).
const CACHE = 'cipher-v0.3.0';
const FILES = ['./', 'index.html', 'panel.css', 'panel.js', 'sample.js', 'core/gate.js', 'core/plan.js', 'core/engine.js',
  'vendor/xlsx.mjs', 'icons/icon32.png', 'icons/icon192.png', 'icons/icon512.png', 'manifest.webmanifest'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? fetch(e.request))));
