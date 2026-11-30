/* Service worker «Колонії»: робота офлайн.
   Стратегія «спершу мережа»: свіжі файли, коли є інтернет; кеш — коли немає. */
const CACHE = 'koloniya-v13';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './ui.css', './game.css', './style.css', './expedition.css', './city.css', './auction.css', './manager.css', './admin.css', './cloud.css', './newyear.css',
  './config.js', './core.js', './cloud.js', './ui.js', './art.js', './art-prizes.js', './game.js', './expedition.js', './city.js', './auction.js', './manager.js', './admin.js', './app.js',
  '../shared/common.css', '../shared/common.js', './assets/manifest.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-64.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !isFont) return;          // API на Render — завжди напряму, без кешу
  if (sameOrigin && url.pathname.indexOf('/api/') >= 0) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html')))
  );
});
