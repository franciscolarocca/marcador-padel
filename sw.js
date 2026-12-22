const CACHE = 'marcador-0.2.7.20';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'NoSleep.min.js', 'fonts.css', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'jugadores.js', 'inicio.js', 'qr.js', 'planilla.js'];

self.addEventListener('install', e => {
  // cache: 'reload' = bajar de nuevo, sin usar la copia del navegador (si no, podía guardar un archivo viejo con la versión nueva).
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Red primero para la página (así llegan las actualizaciones); caché si no hay señal.
// Los .js y .css propios también van red primero, para que siempre coincidan con la página.
// Caché primero para el resto (íconos, fuentes).
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  // version.json (lleva ?t= distinto cada vez) y el APK: siempre de la red y sin guardar copia.
  // Antes se guardaba una copia de cada consulta de versión (la caché crecía sola) y el APK podía bajar viejo.
  if (u.origin === location.origin && /\.(json|apk)$/.test(u.pathname)) return;
  if (u.origin === location.origin && /\.(js|css)$/.test(u.pathname) && !u.pathname.endsWith('/sw.js')) {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return r;
    }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  const isPage = req.mode === 'navigate';
  if (isPage) {
    // Si GitHub contesta con error (por ejemplo mientras publica), se usa la copia guardada:
    // antes el error llegaba a la app de Android y la mandaba a la versión vieja que trae adentro.
    const guardada = r => caches.match('index.html').then(c => c || r || Response.error());
    e.respondWith(fetch(req.url, { cache: 'no-store' }).then(r => {
      if (!r.ok) return guardada(r);
      // Solo se guarda como copia sin conexión si es la página (no, por ejemplo, el APK).
      if ((r.headers.get('content-type') || '').includes('text/html')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('index.html', copy)); }
      return r;
    }).catch(() => guardada()));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return r;
  })));
});
