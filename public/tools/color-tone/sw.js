// Service worker for the Color Tone editor.
//
// Old behavior: cache-first for *everything* (including index.html) with a fixed
// cache name and a precache list of Vite dev paths that do not exist in the
// production build. That could serve a stale shell after a deploy.
//
// New behavior: a tiny app shell, network-first for navigations, cache-first
// for hashed build assets. Bump CACHE_NAME when the shell changes.

const CACHE_NAME = 'memejpg-color-tone-v2';
const APP_SHELL = ['./', './index.html', './manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => Promise.allSettled(APP_SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      // Never delete caches belonging to other tools. The previous code deleted
      // every cache on the origin, which removed the main site collage cache as
      // soon as this embedded worker activated.
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith('memejpg-color-tone-') && name !== CACHE_NAME)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(async () => (await caches.match('./index.html')) || caches.match('./') || Response.error())
    );
    return;
  }

  // Only immutable, hashed build assets are cached at runtime. Dev paths under
  // /src/ are skipped so HMR is unaffected.
  if (!url.pathname.includes('/assets/') && !url.pathname.endsWith('.wasm')) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
