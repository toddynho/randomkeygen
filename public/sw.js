// RandomKeygen Offline PWA Service Worker
// Cache-first for static assets (/_astro/*, /og/*, icons) and network-first with
// cache fallback for same-origin HTML navigations. Never intercepts external origins.

const CACHE_NAME = 'rkg-static-v1'
const PRECACHE_URLS = [
  '/',
  '/manifest.webmanifest',
  '/randomkeygen-icon.svg',
  '/randomkeygen-icon-192.png',
  '/randomkeygen-icon-512.png',
]

const STATIC_EXT_RE = /\.(?:svg|png|ico|webp|woff2?|webmanifest)$/i

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            fetch(url, { cache: 'no-cache' })
              .then((res) => (res.ok ? cache.put(url, res) : undefined))
              .catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // Never intercept external origins, the service worker script itself, or API endpoints.
  if (url.origin !== self.location.origin) return
  if (url.pathname === '/sw.js') return
  if (url.pathname.startsWith('/api/')) return

  const isStaticAsset =
    url.pathname.startsWith('/_astro/') ||
    url.pathname.startsWith('/og/') ||
    STATIC_EXT_RE.test(url.pathname)

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached
        return fetch(request).then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {})
          }
          return response
        })
      })
    )
    return
  }

  const accept = request.headers.get('accept') || ''
  const isHtmlNavigation = request.mode === 'navigate' || accept.includes('text/html')

  if (isHtmlNavigation) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {})
          }
          return response
        })
        .catch(async () => {
          const direct = await caches.match(request)
          if (direct) return direct

          const normalizedPath = url.pathname.replace(/\/+$/, '') || '/'
          const byPath = await caches.match(normalizedPath)
          if (byPath) return byPath

          const home = await caches.match('/')
          if (home) return home

          return new Response('Offline — visit this page once while online to cache it.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        })
    )
  }
})
