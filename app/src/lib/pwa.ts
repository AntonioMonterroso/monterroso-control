import { deB64u } from '../../../supabase/functions/_shared/webpush.ts'
import { configurado, supabase } from './supabase'

const FUNCION = 'recordar-mensualidades'

export function registrarServiceWorker() {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return
  // Los documentos públicos (/d/…) los abren los clientes: no necesitan la app instalada.
  if (location.pathname.startsWith('/d/')) return
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => undefined) })
}

export type Plataforma = 'iphone' | 'mac' | 'otro'

export function plataforma(): Plataforma {
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone'
  if (/Macintosh/.test(ua)) return 'mac'
  return 'otro'
}

export function esSafari(): boolean {
  const ua = navigator.userAgent
  return /Safari/.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg\//.test(ua)
}

export function instalada(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export function soportaPush(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export function nombreEquipo(): string {
  const p = plataforma()
  const ua = navigator.userAgent
  const nav = /Edg\//.test(ua) ? 'Edge' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : esSafari() ? 'Safari' : 'Navegador'
  const donde = p === 'iphone' ? (/iPad/.test(ua) || navigator.maxTouchPoints > 1 && /Macintosh/.test(ua) ? 'iPad' : 'iPhone') : p === 'mac' ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : 'Equipo'
  return `${donde} · ${instalada() ? 'app' : nav}`
}

async function registro(): Promise<ServiceWorkerRegistration> {
  const r = await navigator.serviceWorker.getRegistration()
  if (r) return r
  await navigator.serviceWorker.register('/sw.js')
  return navigator.serviceWorker.ready
}

export async function suscripcionActual(): Promise<PushSubscription | null> {
  if (!soportaPush()) return null
  const r = await navigator.serviceWorker.getRegistration()
  return r ? r.pushManager.getSubscription() : null
}

async function llavePublica(): Promise<string> {
  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${FUNCION}?llave`
  const r = await fetch(url, { headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string } })
  const j = await r.json().catch(() => ({})) as { llave?: string; error?: string }
  if (!r.ok || !j.llave) throw new Error(j.error ?? 'Falta subir la función de recordatorios a Supabase.')
  return j.llave
}

function igualesBytes(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return false
  const x = new Uint8Array(a)
  return x.length === b.length && x.every((v, i) => v === b[i])
}

/** Pide permiso y guarda este equipo. Llamar directo desde un toque: Safari lo exige para el permiso. */
export async function activarRecordatorios(): Promise<PushSubscription> {
  if (!configurado) throw new Error('En modo de prueba no hay recordatorios.')
  if (!soportaPush()) throw new Error('Este navegador no puede recibir notificaciones.')
  const permiso = await Notification.requestPermission()
  if (permiso !== 'granted') throw new Error(permiso === 'denied' ? 'Las notificaciones están bloqueadas para Control en este equipo.' : 'No diste permiso para las notificaciones.')
  const [reg, llave] = await Promise.all([registro(), llavePublica()])
  const llaveBytes = deB64u(llave)
  let sub = await reg.pushManager.getSubscription()
  if (sub && !igualesBytes(sub.options.applicationServerKey, llaveBytes)) { await sub.unsubscribe().catch(() => undefined); sub = null }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: llaveBytes as BufferSource })
  const j = sub.toJSON()
  const { error } = await supabase.from('ctl_push_suscripciones').upsert({ endpoint: sub.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, equipo: nombreEquipo(), fallos: 0 }, { onConflict: 'owner,endpoint' })
  if (error) throw new Error(error.code === '42P01' || error.code === 'PGRST205' ? 'Falta correr el SQL de los recordatorios en Supabase.' : error.message)
  return sub
}

export async function desactivarRecordatorios(): Promise<void> {
  const sub = await suscripcionActual()
  if (!sub) return
  await supabase.from('ctl_push_suscripciones').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe().catch(() => undefined)
}

export async function probarRecordatorio(): Promise<{ equipos: number; pendientes: number }> {
  const sub = await suscripcionActual()
  const { data, error } = await supabase.functions.invoke(FUNCION, { body: { accion: 'probar', endpoint: sub?.endpoint } })
  if (error) {
    const ctx = (error as { context?: Response }).context
    const j = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) as { error?: string } | null : null
    throw new Error(j?.error ?? 'No se pudo mandar la prueba.')
  }
  return data as { equipos: number; pendientes: number }
}

/** El número en el ícono de la app (iPhone y Mac): cuántos clientes no han pagado este mes. */
export function ponerInsignia(n: number) {
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
  if (!nav.setAppBadge || !instalada()) return
  ;(n > 0 ? nav.setAppBadge(n) : nav.clearAppBadge?.())?.catch(() => undefined)
}
