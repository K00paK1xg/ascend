// Ascend service worker: makes the app work offline.
// When you change any file, bump the version below so phones pick up the update.
// Pages are always fetched fresh (no-store), so a new index.html shows up even if you forget.
// The test copy (ascend-dev) gets its own offline copy. The rule matches DEV in index.html.
const DEV = /^\/ascend-dev(\/|$)/i.test(self.location.pathname) || /^(([\w-]+\.)?ascend-dev[\w-]*|dev\.[\w-]+)\.pages\.dev$/i.test(self.location.hostname);
const NAME = DEV ? 'ascend-dev-v' : 'ascend-v';
const CACHE = NAME + '170';
// Must match APP_VERSION in index.html. The app reads this small file to check for updates instead of downloading the whole page.
const VERSION = '3.69.0';
const ASSETS = ['./', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  // cache:'reload' skips the browser's HTTP cache so a new version never installs stale files.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, {cache:'reload'})))
    .then(() => c.match('./')).then(page => c.put('./index.html', page))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(NAME) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.searchParams.has('check')) return;   // the app's update check always goes straight to the network

  // Pages: try the network first (to get updates), fall back to the cached copy offline.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req.url, {cache:'no-store', credentials:'same-origin'})
        .then(res => {
          // only a good page replaces the offline copy; an error page (site down, 404) falls back to the saved app
          if (!res.ok) return caches.match('./index.html').then(hit => hit || res);
          // some hosts redirect /index.html to /, and a redirected answer can't be used for a page, so rebuild it
          if (res.redirected) res = new Response(res.body, {status:res.status, headers:res.headers});
          const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Everything else: cached copy first.
  e.respondWith(
    caches.match(req, {ignoreSearch: true}).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});
