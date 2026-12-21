// Offline: guarda tudo do próprio site (app, sprites, Stockfish) no primeiro uso.
// Páginas: rede primeiro (pega versão nova); demais arquivos: cache primeiro.
// Incrementar a cada deploy que mude o stockfish.
const CACHE = 'xm-v2'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  const save = (res) => {
    // clona já: depois que o navegador lê o corpo, clone() lança 'body already used'
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)) }
    return res
  }
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(save).catch(() => caches.match(e.request).then((r) => r || caches.match('/')).then((r) => r || Response.error())))
  } else {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then(save)))
  }
})
