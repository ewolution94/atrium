/**
 * The offline shell, the same pattern as Cantina's (cantina/public/sw.js).
 *
 * Installed to a home screen, Atrium should open like an app: instantly, and without a signal
 * still showing the last apps it saw instead of a browser error. The page keeps its own copy of
 * the data too (localStorage), so this worker only has to bring up the shell and its files.
 *
 * The rules:
 *
 *  - **Navigations go to the network first.** The shell is only served from cache when the
 *    network actually fails, so a deploy always reaches people who keep the app installed.
 *  - **Fingerprinted files go to the cache first.** Everything under /assets/ carries a
 *    content hash, so a hit is always correct.
 *  - **The dish photo (/api/cantina/photo?d=…) goes to the cache first**, in its own small
 *    cache trimmed as it grows: its URL names the dish, so a hit is always that dish.
 *  - **Sign-in is never touched.** /login goes through Cloudflare Access, a redirect to another
 *    origin that a worker's fetch can't follow; /logout and /cdn-cgi/ are Cloudflare's too.
 *  - **The apps' list (/api/apps) is never cached here.** The page keeps its own copy, the public part only; a
 *    signed-in owner's answer names their apps and email, and a draft's preview (?draft=) is
 *    for that moment alone.
 *  - **Everything else of ours is network-first, cache as a fallback**: boot.js, the icons and
 *    the manifest keep their names across deploys.
 *
 * To retire this worker, ship one whose `install` calls `self.registration.unregister()`.
 */

/** Bump to evict everything a previous version cached. */
const VERSION = 'v1';
const SHELL = `atrium-shell-${VERSION}`;
const ASSETS = `atrium-assets-${VERSION}`;
const PHOTOS = `atrium-photos-${VERSION}`;
const MINE = [SHELL, ASSETS, PHOTOS];
const MAX_PHOTOS = 8;

/** The document every route is served from; also the offline fallback. */
const SHELL_URL = '/';

/**
 * The shell, plus the files it names, plus the fonts its stylesheet names. Reading them back
 * out of the HTML is what lets the *first* visit survive going offline: the page's own
 * requests on that visit happen before this worker controls it.
 */
async function precacheShell() {
  const shell = await caches.open(SHELL);
  const response = await fetch(SHELL_URL, { cache: 'reload' });
  if (!storable(response)) return;
  await shell.put(SHELL_URL, response.clone());

  const html = await response.text();
  // Not the iOS launch images: iOS fetches the one it needs itself, and there are 22 of them.
  const named = [...html.matchAll(/["'(](\/[A-Za-z0-9._/-]+\.(?:js|css|svg|png|webmanifest))["')]/g)]
    .map((m) => m[1])
    .filter((href) => !href.startsWith('/splash/'));
  // The apps' icons, which only the list names: its public part, as the page keeps it.
  const list = await fetch('/api/apps', { cache: 'no-store', credentials: 'omit' })
    .then((r) => r.json())
    .catch(() => null);
  for (const app of list?.apps ?? []) named.push(`/apps/${app.slug}.svg`);
  const assets = await caches.open(ASSETS);
  await Promise.all(
    [...new Set(named)].map(async (href) => {
      try {
        const file = await fetch(href, { cache: 'reload' });
        if (!storable(file)) return;
        await (href.startsWith('/assets/') ? assets : shell).put(href, file.clone());
        if (href.endsWith('.css')) await precacheFonts(await file.text(), assets);
      } catch {
        // One missing file costs that file offline, nothing more.
      }
    }),
  );
}

async function precacheFonts(css, assets) {
  const fonts = [...css.matchAll(/url\((\/assets\/[A-Za-z0-9._-]+\.woff2)\)/g)].map((m) => m[1]);
  await Promise.all([...new Set(fonts)].map((href) => assets.add(new Request(href, { cache: 'reload' })).catch(() => undefined)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    precacheShell()
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !MINE.includes(k)).map((k) => caches.delete(k))))
      // Earlier workers kept /api/apps answers here; none is read any more.
      .then(() => caches.open(SHELL))
      .then((cache) => cache.keys().then((requests) => Promise.all(requests.filter((r) => new URL(r.url).pathname === '/api/apps').map((r) => cache.delete(r)))))
      .then(() => self.clients.claim()),
  );
});

/** Only a real, own-origin 200 is worth keeping. */
function storable(response) {
  return response && response.status === 200 && response.type === 'basic';
}

async function matchIn(cacheName, request) {
  const cache = await caches.open(cacheName);
  return cache.match(request);
}

async function fromCacheFirst(request, cacheName) {
  const hit = await matchIn(cacheName, request);
  if (hit) return hit;
  const response = await fetch(request);
  if (storable(response)) {
    const copy = response.clone();
    void caches.open(cacheName).then(async (cache) => {
      await cache.put(request, copy);
      if (cacheName === PHOTOS) await trim(cache, MAX_PHOTOS);
    });
  }
  return response;
}

/** Oldest first: Cache.keys() returns entries in insertion order. */
async function trim(cache, max) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((key) => cache.delete(key)));
}

async function fromNetworkFirst(request, cacheName) {
  try {
    // `no-store`, or "network first" quietly becomes "HTTP cache first".
    const response = await fetch(request, { cache: 'no-store' });
    if (storable(response)) {
      const copy = response.clone();
      void caches.open(cacheName).then((cache) => cache.put(request, copy));
    }
    return response;
  } catch (error) {
    const hit = await matchIn(cacheName, request);
    if (hit) return hit;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Census's beacon and page views go straight to the network; a cached copy would be stale.
  if (url.pathname === '/healthz' || url.pathname === '/_e.js' || url.pathname === '/_e') return;
  // The feedback button's script comes from Dashboard and changes with it: never from the cache.
  if (url.pathname === '/_f.js' || url.pathname === '/_f') return;
  // The iOS launch images: iOS keeps its own copy from when the app was added to the home screen.
  if (url.pathname.startsWith('/splash/')) return;
  if (url.pathname === '/login' || url.pathname === '/logout' || url.pathname.startsWith('/cdn-cgi/')) return;
  if (url.pathname === '/api/apps') return;

  if (request.mode === 'navigate') {
    // Every route (/, /clinch …) is served the same document, so one cached entry answers all.
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request.url, { cache: 'no-store', credentials: 'same-origin' });
          if (storable(response)) {
            const copy = response.clone();
            void caches.open(SHELL).then((cache) => cache.put(SHELL_URL, copy));
          }
          return response;
        } catch {
          return (await matchIn(SHELL, SHELL_URL)) ?? Response.error();
        }
      })(),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(fromCacheFirst(request, ASSETS));
    return;
  }
  if (url.pathname === '/api/cantina/photo') {
    event.respondWith(fromCacheFirst(request, PHOTOS));
    return;
  }

  event.respondWith(fromNetworkFirst(request, SHELL));
});
