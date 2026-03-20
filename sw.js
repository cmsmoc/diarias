// ═══════════════════════════════════════════════════
// SERVICE WORKER — CMS Diárias PWA
// Cache offline da interface + assets
// ═══════════════════════════════════════════════════

const CACHE_NAME = 'cms-diarias-v1';
const ASSETS = [
  '/',
  '/index.html',
  '/modo-facil.html',
  '/css/style.css',
  '/css/modo-facil.css',
  '/js/app.js',
  '/js/mascaras.js',
  '/js/tooltips.js',
  '/manifest.json',
  'https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:wght@300;400;500;600&display=swap'
];

// Instala e faz cache dos assets
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

// Ativa e limpa caches antigos
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Estratégia: Cache First para assets, Network First para API
self.addEventListener('fetch', e => {
  // Não intercepta chamadas ao GAS (API externa)
  if (e.request.url.includes('script.google.com')) return;

  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(response => {
        if (!response || response.status !== 200) return response;
        const clone = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(e.request, clone));
        return response;
      }).catch(() => {
        // Fallback offline: retorna index.html
        if (e.request.mode === 'navigate') return caches.match('/index.html');
      });
    })
  );
});
