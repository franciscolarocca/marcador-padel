const CACHE = 'marcador-v33';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'NoSleep.min.js', 'fonts.css', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'vivo.js', 'vivo.html', 'qrcode.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Red primero para la página (así llegan las actualizaciones); caché si no hay señal.
// Caché primero para el resto (íconos, fuentes, librería).
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const isPage = req.mode === 'navigate';
  // La página del espectador (vivo.html) no debe pisar la copia sin conexión del marcador.
  if (isPage && new URL(req.url).pathname.endsWith('/vivo.html')) {
    e.respondWith(fetch(req.url, { cache: 'no-store' }).catch(() => caches.match('vivo.html')));
    return;
  }
  if (isPage) {
    e.respondWith(fetch(req.url, { cache: 'no-store' }).then(r => {
      // Solo se guarda como copia sin conexión si es la página (no, por ejemplo, el APK).
      if (r.ok && (r.headers.get('content-type') || '').includes('text/html')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('index.html', copy)); }
      return r;
    }).catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return r;
  })));
});
