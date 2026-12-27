/* eslint-env serviceworker */
/* eslint-disable no-restricted-globals */
const manifest = self.__WB_MANIFEST
const prefix = 'farmconnect-shell-'
const cacheName = prefix + manifest.find(entry => entry.url.endsWith('index.html')).revision
const assets = new Set(['/farmconnect.svg', '/farmConnect192.png', '/farmConnect512.png', '/manifest.json'])
for (const { url } of manifest) {
  const { pathname } = new URL(url, self.location.origin)
  // Route chunks are online-only. The offline library stays in the entry bundle.
  if (pathname.startsWith('/static/') && !pathname.includes('.chunk.')) assets.add(pathname)
}

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(
    ['/index.html', ...assets].map(path => new Request(path, { cache: 'reload' }))
  )))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  const { origin, pathname } = new URL(request.url)
  if (request.method !== 'GET' || origin !== self.location.origin) return
  if (assets.has(pathname)) {
    event.respondWith(caches.match(pathname, { cacheName }).then(hit => hit || fetch(request)))
  } else if (request.mode === 'navigate' && !pathname.startsWith('/api/') && pathname !== '/api') {
    event.respondWith(fetch(request).catch(() => pathname === '/offline'
      ? caches.match('/index.html', { cacheName })
      : Response.redirect(new URL('/offline', origin))))
  }
})
