const CACHE_NAME = 'bugger-bridge-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

// Install: cache shell assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch fresh pages on refresh. Only static assets use cache-first loading.
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Always go to network for API calls
  if (request.url.includes('/api/')) {
    event.respondWith(fetch(request));
    return;
  }

  // Both / and /stats serve the same app shell, including on a direct visit.
  if (request.mode === 'navigate' && ['/', '/stats', '/stats/', '/index.html'].includes(new URL(request.url).pathname)) {
    const page = fetch(request, { cache: 'no-cache' });
    event.waitUntil(page.then(response => {
      if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return;
      const copy = response.clone();
      return caches.open(CACHE_NAME).then(cache => cache.put('/index.html', copy));
    }).catch(() => {}));
    event.respondWith(page.catch(async () => (await caches.match('/index.html')) || Response.error()));
    return;
  }

  // Cache-first for static assets
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request).then((response) => {
        // Update cache with fresh version
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      }).catch(() => cached); // Fallback to cache if offline

      return cached || networkFetch;
    })
  );
});
