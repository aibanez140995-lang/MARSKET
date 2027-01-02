// sw.js — MARS-KET 2.0 Service Worker (Caché estática versionada v2.1.96, excluyendo /api/*)
const CACHE_NAME = 'marsket-cache-v2.1.96';
const STATIC_ASSETS = [
  './',
  './index.html',
  './logo.png',
  './logo.jpg?v=2.1.96',
  './manifest.json?v=2.1.96',
  './css/tailwind.css?v=2.1.96',
  './css/theme-day.css?v=2.1.96',
  './css/fonts/newsreader-latin-400-normal.woff2',
  './css/fonts/newsreader-latin-700-normal.woff2',
  './css/fonts/newsreader-latin-400-italic.woff2',
  './css/fonts/orbitron.woff2',
  './js/lexicon-data.js?v=2.1.96',
  './js/icons.js?v=2.1.96',
  './js/config.js?v=2.1.96',
  './js/state.js?v=2.1.96',
  './js/gamification.js?v=2.1.96',
  './js/auth.js?v=2.1.96',
  './js/ui-core.js?v=2.1.96',
  './js/ui-empresa-core.js?v=2.1.96',
  './js/ui-orbita.js?v=2.1.96',
  './js/ui-print-newspaper.js?v=2.1.96',
  './js/ui-empresa-market.js?v=2.1.96',
  './js/ui-empresa-tech.js?v=2.1.96',
  './js/ui-empresa-finance.js?v=2.1.96',
  './js/ui-empresa-ops.js?v=2.1.96',
  './js/ui-empresa-gov-brand.js?v=2.1.96',
  './js/ui-stock-market.js?v=2.1.96',
  './js/ui-docente-core.js?v=2.1.96',
  './js/ui-docente-eval.js?v=2.1.96',
  './js/ui-docente-management.js?v=2.1.96',
  './js/ui-docente-contest.js?v=2.1.96'
].map((path) => new URL(path, self.registration.scope).toString());

self.addEventListener('install', (event) => {
  const rootUrl = new URL('./', self.registration.scope).toString();
  const indexUrl = new URL('./index.html', self.registration.scope).toString();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        STATIC_ASSETS.map((assetUrl) => {
          const isHtmlEntry = assetUrl === rootUrl || assetUrl === indexUrl;
          const req = isHtmlEntry ? new Request(assetUrl, { cache: 'reload' }) : assetUrl;
          return cache.add(req);
        })
      )
    ).then(() => self.skipWaiting())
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

self.addEventListener('message', (event) => {
  if (event && event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // PROHIBIDO cachear /api/* o peticiones que no sean GET
  if (url.pathname.startsWith('/api/') || event.request.method !== 'GET') {
    return;
  }

  const isSameOrigin = url.origin === self.location.origin;
  const isNavigationRequest = event.request.mode === 'navigate'
    || event.request.destination === 'document'
    || url.pathname === '/'
    || url.pathname.endsWith('/index.html');
  const isVersionedAsset = isSameOrigin && !isNavigationRequest && (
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
        }).catch(() => new Response('', { status: 503, statusText: 'Offline' }));
      })
    );
    return;
  }

  // HTML / navegación: Network-First con cache no-store y escudo anti-HTML vacío/truncado
  const indexUrl = new URL('./index.html', self.registration.scope).toString();
  const getCachedHtmlFallback = () =>
    caches.match(indexUrl).then((res) => res || caches.match('/index.html'));

  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then(async (networkResponse) => {
        if (isNavigationRequest) {
          const contentType = String(networkResponse && networkResponse.headers ? networkResponse.headers.get('content-type') || '' : '').toLowerCase();
          const isOkHtml = Boolean(networkResponse && networkResponse.ok && networkResponse.status === 200 && contentType.includes('text/html'));
          if (isOkHtml) {
            const htmlText = await networkResponse.clone().text();
            if (htmlText.trim().length > 0 && /<\/html>/i.test(htmlText)) {
              const cache = await caches.open(CACHE_NAME);
              await cache.put(indexUrl, networkResponse.clone());
              if (isSameOrigin) {
                await cache.put(event.request, networkResponse.clone());
              }
              return networkResponse;
            }
          }
          const fallback = await getCachedHtmlFallback();
          if (fallback) return fallback;
          if (networkResponse && networkResponse.ok) return networkResponse;
          return new Response('', { status: 503, statusText: 'Unavailable' });
        }
        if (networkResponse && networkResponse.status === 200 && isSameOrigin) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
        }
        return networkResponse;
      })
      .catch(() =>
        caches.match(event.request).then((res) => {
          if (res) return res;
          if (isNavigationRequest) {
            return getCachedHtmlFallback().then((fallback) => fallback || new Response('', { status: 503, statusText: 'Offline' }));
          }
          return new Response('', { status: 503, statusText: 'Offline' });
        })
      )
  );
});
