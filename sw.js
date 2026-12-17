// Service Worker ligero para habilitar instalación nativa PWA (Android/Desktop) con actualización inmediata
const FM_BUILD_VERSION = '2026.12.17.1';
const FM_CACHE_NAME = 'finance-manager-shell-v11';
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
            fetch(asset, { cache: 'no-store' })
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
    Promise.all([
      caches.keys().then((keys) =>
        Promise.all(keys.filter((k) => k !== FM_CACHE_NAME).map((k) => caches.delete(k)))
      ),
      self.clients.claim()
    ]).then(async () => {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      clients.forEach((client) => {
        try {
          client.postMessage({ type: 'SW_ACTIVATED', version: FM_BUILD_VERSION });
        } catch {
          // Ignorar cliente no accesible
        }
      });
    })
  );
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
        if (res && res.ok && (res.type === 'basic' || res.type === 'default')) {
          const clone = res.clone();
          caches.open(FM_CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((cached) => cached || caches.match('./index.html')))
  );
});
