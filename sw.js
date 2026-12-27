// Ascend service worker: makes the app work offline.
// When you change any file, bump the version below so phones pick up the update.
// Pages are always fetched fresh (no-store), so a new index.html shows up even if you forget.
const CACHE = 'ascend-v117';
const VERSION = '3.57.0';   // must match APP_VERSION in index.html
const SLOW = 4000;   // on a weak signal, open the saved copy after this many ms
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  // cache:'reload' skips the browser's HTTP cache so a new version never installs stale files.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, {cache:'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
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
    const saved = () => caches.match('./index.html');
    const net = fetch(req.url, {cache:'no-store', credentials:'same-origin'}).then(async res => {
      // Only a real copy of the page may replace the saved one, never an error page.
      if (!res.ok || !(res.headers.get('content-type') || '').includes('text/html')) return res.ok ? res : (await saved()) || res;
      const copy = res.clone(); await caches.open(CACHE).then(c => c.put('./index.html', copy)).catch(() => {});
      return res;
    });
    e.waitUntil(net.catch(() => {}));
    e.respondWith(Promise.race([net, new Promise(ok => setTimeout(ok, SLOW))]).then(async res => res || (await saved()) || net).catch(async err => { const c = await saved(); if (c) return c; throw err; }));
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
