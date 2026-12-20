const SHELL_CACHE = 'qalbi-os-shell-v2';
const PRESERVED_CACHES = new Set([SHELL_CACHE, 'hikmora-quran-audio-v1']);

const APP_SHELL_URLS = [
  '/',
  '/manifest.json',
  '/favicon.ico',
  '/icon.svg',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
];

const STATIC_EXT_RE = /\.(?:js|css|png|jpg|jpeg|webp|svg|ico|woff|woff2|json)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL_URLS.map((url) =>
            fetch(url, { cache: 'no-store' }).then((res) => {
              if (res.ok) return cache.put(url, res);
              return undefined;
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !PRESERVED_CACHES.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Only handle GET requests; let POST/PUT/DELETE and Firebase writes pass through
  if (request.method !== 'GET') return;
  if (request.headers.has('range')) return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Only intercept HTTP(S) same-origin requests so Firebase, Firestore,
  // Google Auth, Maps, Gemini, and audio CDNs pass straight to the network.
  if (url.origin !== self.location.origin) return;

  // Never intercept backend APIs, Firebase Auth handlers, large videos, or Vite dev modules
  const pathname = url.pathname;
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/__/') ||
    pathname.startsWith('/@') ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/node_modules/') ||
    pathname === '/sw.js' ||
    pathname === '/tutorial.mp4' ||
    pathname.startsWith('/.well-known/')
  ) {
    return;
  }

  // App navigations: always bypass HTTP cache (network-first) so new deploys show immediately
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (response.ok && pathname === '/' && !url.search) {
            const copy = response.clone();
            void caches.open(SHELL_CACHE).then((cache) => cache.put('/', copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match('/');
          return cached || Response.error();
        })
    );
    return;
  }

  // Manifest and HTML files: network-first so updates to icons, name, or descriptions show immediately
  if (pathname === '/manifest.json' || pathname.endsWith('.html')) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone();
            void caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || Response.error();
        })
    );
    return;
  }

  // Content-hashed Vite /assets/* bundles: cache-first with offline fallback (filenames change on every deploy)
  if (pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response.ok && response.type === 'basic') {
              void cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => Response.error());
      })
    );
    return;
  }

  // Other static files (icons/images): network-first with cache fallback
  if (STATIC_EXT_RE.test(pathname)) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        try {
          const response = await fetch(request);
          if (response.ok && response.type === 'basic') {
            void cache.put(request, response.clone());
          }
          return response;
        } catch {
          const cached = await cache.match(request);
          return cached || Response.error();
        }
      })
    );
  }
});
