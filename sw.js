// VERSION la escribe `npm run version` a partir del contenido de los archivos. No editar a mano.
const VERSION = 'e79a4a714b';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/calc.js', 'js/data.js', 'js/store.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-180.png',
  ...[500, 600, 700].map(w => `fonts/barlow-condensed-latin-${w}-normal.woff2`), ...[400, 500, 600].map(w => `fonts/ibm-plex-sans-latin-${w}-normal.woff2`)];
const PREFIX = 'diario-fuerza-', CACHE = PREFIX + VERSION;

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
