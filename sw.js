const VERSION = '__BUILD_VERSION__';
const SCOPE = new URL(self.registration.scope);
const CACHE_PREFIX = `study-lab-hub:${SCOPE.pathname}:`;
const CACHE = `${CACHE_PREFIX}${VERSION}`;
const SHELL = ['./', './index.html', './styles.css', './favicon.svg', './manifest.webmanifest', './src/app.js', './src/posters.js', './src/storage.js', './src/data.js', './src/review-session.js', './src/assets/fonts/Tajawal-Regular.ttf', './src/assets/fonts/Tajawal-Bold.ttf'];
const SHELL_URLS = new Set(SHELL.map((path) => new URL(path, SCOPE).href));

self.addEventListener('install', (event) => event.waitUntil(
  caches.open(CACHE)
    .then((cache) => cache.addAll([...SHELL_URLS].map((url) => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting())
));
self.addEventListener('activate', (event) => event.waitUntil(
  caches.keys()
    .then((keys) => Promise.all(keys
      .filter((key) => key !== CACHE && (key.startsWith(CACHE_PREFIX) || /^study-lab-hub-v[12]$/.test(key)))
      .map((key) => caches.delete(key))))
    .then(() => self.clients.claim())
));

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  const assetUrl = new URL(url.pathname, SCOPE.origin).href;
  if (request.method !== 'GET' || url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  if (request.mode !== 'navigate' && !SHELL_URLS.has(assetUrl)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok && SHELL_URLS.has(assetUrl)) {
        const update = cache.put(assetUrl, response.clone()).catch(() => {});
        event.waitUntil(update);
      }
      return response;
    } catch {
      const cached = await cache.match(assetUrl);
      if (cached) return cached;
      return request.mode === 'navigate'
        ? (await cache.match(new URL('./index.html', SCOPE).href)) ?? Response.error()
        : Response.error();
    }
  })());
});
