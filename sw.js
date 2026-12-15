// sw.js — MARS-KET 2.0 Service Worker (Caché estática versionada v2.1.21, excluyendo /api/*)
const CACHE_NAME = 'marsket-cache-v2.1.21';
const STATIC_ASSETS = [
  './',
  './index.html',
  './logo.png',
  './logo.jpg?v=2.1.21',
  './manifest.json?v=2.1.21',
  './css/tailwind.css?v=2.1.21',
  './css/fonts/newsreader-latin-400-normal.woff2',
  './css/fonts/newsreader-latin-700-normal.woff2',
  './css/fonts/newsreader-latin-400-italic.woff2',
  './css/fonts/orbitron.woff2',
  './js/lexicon-data.js?v=2.1.21',
  './js/config.js?v=2.1.21',
  './js/state.js?v=2.1.21',
  './js/gamification.js?v=2.1.21',
  './js/auth.js?v=2.1.21',
  './js/ui-core.js?v=2.1.21',
  './js/ui-empresa-core.js?v=2.1.21',
  './js/ui-orbita.js?v=2.1.21',
  './js/ui-print-newspaper.js?v=2.1.21',
  './js/ui-empresa-market.js?v=2.1.21',
  './js/ui-empresa-tech.js?v=2.1.21',
  './js/ui-empresa-finance.js?v=2.1.21',
  './js/ui-empresa-ops.js?v=2.1.21',
  './js/ui-empresa-gov-brand.js?v=2.1.21',
  './js/ui-docente-core.js?v=2.1.21',
  './js/ui-docente-eval.js?v=2.1.21',
  './js/ui-docente-management.js?v=2.1.21',
  './js/ui-docente-contest.js?v=2.1.21'
].map((path) => new URL(path, self.registration.scope).toString());

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // PROHIBIDO cachear /api/* o peticiones que no sean GET
  if (url.pathname.startsWith('/api/') || event.request.method !== 'GET') {
    return;
  }

  const isSameOrigin = url.origin === self.location.origin;
  const isVersionedAsset = isSameOrigin && (
    url.searchParams.has('v') ||
    url.pathname.endsWith('.woff2') ||
    url.pathname.endsWith('/logo.png') ||
    url.pathname.includes('/assets/cards/') ||
    url.pathname.includes('/assets/medals/')
  );

  // Assets estáticos versionados (?v=..., fuentes, logo): Cache-First para no saturar la Wi-Fi del aula
  if (isVersionedAsset) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // HTML / navegación: Network-First con cache no-store para garantizar que siempre se sirva la última versión
  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && isSameOrigin) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
        }
        return networkResponse;
      })
      .catch(() =>
        caches.match(event.request).then((res) => {
          if (res) return res;
          if (event.request.mode === 'navigate') {
            return caches.match(new URL('./index.html', self.registration.scope).toString()) || caches.match('/index.html');
          }
          return new Response('', { status: 503, statusText: 'Offline' });
        })
      )
  );
});
