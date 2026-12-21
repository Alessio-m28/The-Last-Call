/* THE LAST CALL — service worker v6.3.
   The complete game (HTML, JS, CSS, images, icons, manifest) is pre-cached at
   install time by the Vite build plugin. Navigation and assets are served
   cache-first, so a launched offline game never waits for the network.

   Updates are clean: a new worker installs, waits, and only activates when
   the page posts SKIP_WAITING (the menu's « Appliquer » button). The old cache
   keeps the current game alive until that explicit reload. */
const CACHE = 'tlc-shell-v6-3-0';
const PRECACHE = /* __TLC_PRECACHE__ */ ['./', './index.html', './manifest.json', './icons/icon.svg'];
const UPDATE_MESSAGE = 'SKIP_WAITING';

const CACHE_PREFIX = 'tlc-shell-';
const escaped = (prefix) => prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// v5.4 — purge tous les caches du jeu (versions précédentes comprises), pas seulement le cache courant.
const scopeMatcher = new RegExp('^' + escaped(CACHE_PREFIX));

function scopeUrl(path) {
  return new URL(path, self.registration.scope).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // addAll is atomic: if one game file is missing, the install fails
      // instead of publishing half an offline game.
      await cache.addAll(PRECACHE.map((path) => new Request(scopeUrl(path), { cache: 'reload' })));
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      // Remove older game caches only after the new worker takes control.
      await Promise.all(keys.filter((key) => scopeMatcher.test(key) && key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === UPDATE_MESSAGE) {
    // Explicit user action only: never called from install.
    self.skipWaiting();
  } else if (data.type === 'GET_VERSION' && event.ports && event.ports[0]) {
    event.ports[0].postMessage({ cache: CACHE, precache: PRECACHE.length });
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        // Offline-first navigation: the cached shell starts the game at once.
        const cache = await caches.open(CACHE);
        const cached = (await cache.match(scopeUrl('./index.html'))) || (await cache.match(scopeUrl('./')));
        if (cached) return cached;
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) await cache.put(scopeUrl('./index.html'), fresh.clone());
          return fresh;
        } catch (err) {
          return new Response('<!doctype html><meta charset="utf-8"><title>THE LAST CALL</title><p>Hors ligne : ouvrez le jeu une première fois avec le réseau pour installer le cache complet.</p>', {
            status: 503,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          });
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
      if (hit) return hit;
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) {
          const copy = fresh.clone();
          cache.put(request, copy).catch(() => undefined);
        }
        return fresh;
      } catch (err) {
        return new Response('', { status: 503, statusText: 'Offline' });
      }
    })(),
  );
});
