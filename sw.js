// Service Worker ligero para habilitar instalación nativa PWA (Android/Desktop) con actualización inmediata
const FM_CACHE_NAME = 'finance-manager-shell-v2';
const FM_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(FM_CACHE_NAME)
      .then((cache) =>
        Promise.all(
          FM_SHELL_ASSETS.map((asset) =>
            fetch(asset, { cache: 'reload' })
              .then((res) => (res && res.ok ? cache.put(asset, res) : null))
              .catch(() => null)
          )
        )
      )
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== FM_CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // No interceptar peticiones externas (Google Drive API, Google OAuth, BCE, Coinbase, Tailwind)
  if (url.origin !== self.location.origin) return;

  const isHtmlOrNav =
    req.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('manifest.webmanifest');

  // Para HTML/navegación usar cache:'no-store' para saltarse la caché HTTP de 10 min de GitHub Pages
  const netReq = isHtmlOrNav ? new Request(req.url, { cache: 'no-store' }) : req;

  event.respondWith(
    fetch(netReq)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const clone = res.clone();
          caches.open(FM_CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((cached) => cached || caches.match('./index.html')))
  );
});
