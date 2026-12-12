// Service worker de Monterroso Control: deja instalar la app y recibe los recordatorios.
// Los datos siempre vienen de Supabase (no se guardan aquí). Solo se guarda la página para abrir sin red.
const CACHE = 'mc-v1'
const BASE = ['/', '/manifest.webmanifest', '/marca/studio-icono-192.png', '/marca/studio-icono-512.png', '/marca/studio-icono.svg']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).catch(() => undefined).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (e) => {
  const r = e.request
  if (r.method !== 'GET') return
  const url = new URL(r.url)
  if (url.origin !== self.location.origin) return
  if (r.mode === 'navigate') {
    // Primero la red, para tener siempre la versión nueva; sin red, la última guardada.
    e.respondWith(fetch(r).then((res) => {
      if (res.ok && !url.pathname.startsWith('/d/')) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put('/', copia)) }
      return res
    }).catch(() => caches.match('/').then((x) => x || Response.error())))
    return
  }
  if (url.pathname.startsWith('/assets/')) {
    // Los archivos de /assets/ llevan su huella en el nombre: no cambian nunca.
    e.respondWith(caches.match(r).then((x) => x || fetch(r).then((res) => {
      if (res.ok) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(r, copia)) }
      return res
    })))
  }
})

self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { cuerpo: e.data ? e.data.text() : '' } }
  const titulo = d.titulo || 'Monterroso Control'
  const tareas = [self.registration.showNotification(titulo, {
    body: d.cuerpo || '',
    tag: d.etiqueta || 'mc',
    icon: '/marca/studio-icono-192.png',
    badge: '/marca/studio-icono-192.png',
    lang: 'es',
    data: { url: d.url || '/cobros' },
  })]
  if (typeof d.cuenta === 'number' && self.navigator.setAppBadge) {
    tareas.push((d.cuenta > 0 ? self.navigator.setAppBadge(d.cuenta) : self.navigator.clearAppBadge()).catch(() => undefined))
  }
  e.waitUntil(Promise.all(tareas))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const destino = new URL((e.notification.data && e.notification.data.url) || '/cobros', self.location.origin).href
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (ls) => {
    for (const c of ls) {
      if (new URL(c.url).origin !== self.location.origin) continue
      await c.focus()
      if ('navigate' in c) return c.navigate(destino).catch(() => undefined)
      return undefined
    }
    return self.clients.openWindow(destino)
  }))
})
