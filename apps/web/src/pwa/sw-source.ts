// Builds the service worker script. The Vite plugin in vite.config.ts calls this at build time
// with every file of the bundle, so the whole app works offline after the first visit.
//
// Strategy:
// - install: precache the app shell (all listed files) under a cache named after the build version;
// - activate: delete caches from older builds;
// - page navigations: network first (so a new deploy is seen), falling back to the cached index.html;
// - other same-origin GETs: cache first, then network (and cache the answer);
// - the new worker waits until the page asks it to take over ("skipWaiting" message), so a host
//   in the middle of a game is never reloaded without asking.

/** Files that are not worth precaching (they are cached the first time they are used). */
const LARGE_FILE = /\.(mp3|ogg|wav|m4a)$/i;

/** Fonts: browsers only download the subsets they need, so precache just the Latin .woff2 ones. */
function usefulFont(file: string): boolean {
  if (!/\.woff2?$/i.test(file)) return true;
  return file.endsWith('.woff2') && /-latin(-ext)?-\d/.test(file);
}

export function precacheList(files: readonly string[]): string[] {
  const list = files.filter((file) => !LARGE_FILE.test(file) && !file.endsWith('.map') && file !== 'sw.js' && usefulFont(file));
  return [...new Set(list)].sort();
}

/** A short version string that changes whenever the list of hashed files changes. */
export function buildVersion(files: readonly string[]): string {
  let hash = 0x811c9dc5;
  for (const char of files.join('\n')) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

export function serviceWorkerSource(files: readonly string[]): string {
  const precache = precacheList(files);
  const cacheName = `dono-da-rua-${buildVersion(precache)}`;
  return `// Generated at build time by src/pwa/sw-source.ts. Do not edit.
const CACHE = ${JSON.stringify(cacheName)};
const PRECACHE = ${JSON.stringify(precache)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('dono-da-rua-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('index.html', { ignoreSearch: true, ignoreVary: true }).then((cached) => cached || Response.error())),
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true, ignoreVary: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
`;
}
