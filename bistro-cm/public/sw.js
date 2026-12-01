// Service worker minimal: aplicația se deschide instant și fotografiile rămân în cache.
// Comenzile și datele din /api nu sunt niciodată servite din cache.
const V = 'cm-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return;
  if (url.pathname.startsWith('/menu/') || url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    e.respondWith(caches.open(V).then(async (c) => (await c.match(req)) || fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; })));
    return;
  }
  if (req.mode === 'navigate') e.respondWith(fetch(req).then((r) => { if (r.ok && url.pathname === '/') caches.open(V).then((c) => c.put('/', r.clone())); return r; }).catch(() => caches.match('/').then((r) => r || new Response('<h1>Fără conexiune</h1><p>Verifică internetul și reîncearcă.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))));
});
