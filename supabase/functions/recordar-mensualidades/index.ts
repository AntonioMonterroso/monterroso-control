// Recordatorios de mensualidades sin pagar, por Web Push al iPhone y a la Mac.
// Lo llama pg_cron cada hora (con el secreto) y la app (con la sesión) para «Probar ahora».
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { ahoraGuatemala, diasEnMes, leerAjustesRecordatorio, mensajeRecordatorio, revisarMes, tocaRecordar, type AnticipoMensual, type CobroAjustado, type PagoMensual, type ProyectoMensual, type Revision } from '../_shared/mensualidades.ts'
import { enviarPush, importarVapid, type LlavesVapid } from '../_shared/webpush.ts'

const ORIGENES = [/^https:\/\/control\.studiomonterroso\.com$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/]
const CONTACTO = Deno.env.get('VAPID_CONTACTO') ?? 'https://control.studiomonterroso.com'
const LLAVE_AJUSTES = 'ctlRecordatorios'

function cabeceras(origen: string | null): Record<string, string> {
  const ok = origen && ORIGENES.some((r) => r.test(origen))
  return {
    'Access-Control-Allow-Origin': ok ? origen : 'https://control.studiomonterroso.com',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function responder(origen: string | null, estado: number, cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...cabeceras(origen), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })
}

function igual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a)
  const y = new TextEncoder().encode(b)
  let d = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return d === 0
}

type Fila = Record<string, unknown>

async function todas(db: SupabaseClient, tabla: string, columnas: string, dueno: [string, string], extra?: (q: any) => any): Promise<Fila[]> {
  const out: Fila[] = []
  for (let desde = 0; desde < 100000; desde += 1000) {
    let q = db.from(tabla).select(columnas).eq(dueno[0], dueno[1]).range(desde, desde + 999)
    if (extra) q = extra(q)
    const { data, error } = await q
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205' || error.code === '42703') return out
      throw new Error(`${tabla}: ${error.message}`)
    }
    out.push(...(data as unknown as Fila[]))
    if (!data || data.length < 1000) break
  }
  return out
}

const nombreCliente = (p: Fila) => (String(p.client ?? '').trim() || String(p.title ?? '')).trim()
const llaveCliente = (n: string) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }
const str = (v: unknown) => (typeof v === 'string' ? v : null)

async function ajustesDe(db: SupabaseClient, dueno: string): Promise<Record<string, unknown>> {
  const { data, error } = await db.from('settings').select('data').eq('user_id', dueno).maybeSingle()
  if (error || !data) return {}
  const d = (data as { data?: unknown }).data
  return d && typeof d === 'object' ? d as Record<string, unknown> : {}
}

async function revisarDueno(db: SupabaseClient, dueno: string, mes: string, ajustes: Record<string, unknown>): Promise<Revision> {
  const [projects, payments, pagoExtra, ctlPagos, ctlCobros, ctlAnticipos, historial] = await Promise.all([
    todas(db, 'projects', 'id, title, client, status, monthly_fee, billing_day, monthly_start, monthly_end', ['user_id', dueno]),
    todas(db, 'payments', 'id, project_id, amount, paid_at, kind, period', ['user_id', dueno]),
    todas(db, 'ctl_pago_extra', 'payment_id, anticipo_id', ['owner', dueno]),
    todas(db, 'ctl_pagos', 'cobro_clave, monto, anticipo_id', ['owner', dueno]),
    todas(db, 'ctl_cobros', 'clave, tipo, monto, saldado', ['owner', dueno]),
    todas(db, 'ctl_anticipos', 'id, cliente_id, proyecto_id, monto, devuelto_monto, estado', ['owner', dueno]),
    todas(db, 'ctl_historial', 'registro_id, desde, antes, despues, creado', ['owner', dueno], (q) => q.eq('tabla', 'projects').eq('campo', 'mensualidad')),
  ])
  const extra = (ajustes.clientExtra && typeof ajustes.clientExtra === 'object' ? ajustes.clientExtra : {}) as Record<string, { name?: unknown }>
  const proyectos: ProyectoMensual[] = projects.map((w) => {
    const n = nombreCliente(w)
    const k = llaveCliente(n)
    const mensual = num(w.monthly_fee)
    const fin = str(w.monthly_end)
    const [fa, fm] = (fin ?? '').split('-').map(Number)
    const bd = w.billing_day == null ? null : num(w.billing_day)
    return {
      id: String(w.id),
      cliente: k,
      clienteNombre: typeof extra[k]?.name === 'string' && (extra[k].name as string).trim() ? (extra[k].name as string).trim() : n,
      nombre: String(w.title ?? ''),
      mensualidad: mensual,
      dia: mensual > 0 ? bd ?? 1 : bd,
      inicio: str(w.monthly_start) ? `${w.monthly_start}-01` : null,
      fin: fin ? `${fin}-${String(diasEnMes(fa, fm)).padStart(2, '0')}` : null,
      cobra: w.status !== 'idea',
      cambios: historial.filter((h) => h.registro_id === w.id).map((h) => ({ desde: String(h.desde), antes: str(h.antes), despues: str(h.despues), creado: String(h.creado) })),
    }
  })
  const anticipoDePago = new Map(pagoExtra.map((x) => [String(x.payment_id), str(x.anticipo_id)]))
  const clave = (p: Fila) => p.kind === 'setup' ? `i:${p.project_id}` : p.kind === 'monthly' && p.period ? `m:${p.project_id}:${p.period}` : `a:${p.project_id}`
  const pagos: PagoMensual[] = [
    ...payments.filter((p) => p.paid_at).map((p) => ({ clave: clave(p), monto: num(p.amount), anticipo: anticipoDePago.get(String(p.id)) ?? null })),
    ...ctlPagos.map((p) => ({ clave: String(p.cobro_clave), monto: num(p.monto), anticipo: str(p.anticipo_id) })),
  ]
  const cobros: CobroAjustado[] = ctlCobros.filter((g) => g.tipo !== 'extra').map((g) => ({ clave: String(g.clave), monto: g.monto == null ? null : num(g.monto), saldado: g.saldado === true }))
  const anticipos: AnticipoMensual[] = ctlAnticipos.map((a) => ({ id: String(a.id), cliente: String(a.cliente_id), proyecto: str(a.proyecto_id), monto: num(a.monto), devuelto: num(a.devuelto_monto), estado: String(a.estado) }))
  return revisarMes({ proyectos, pagos, ajustes: cobros, anticipos }, mes)
}

interface Sus { id: string; endpoint: string; p256dh: string; auth: string; fallos: number }

async function mandar(db: SupabaseClient, llaves: LlavesVapid, subs: Sus[], carga: Record<string, unknown>): Promise<number> {
  let ok = 0
  await Promise.all(subs.map(async (s) => {
    try {
      const r = await enviarPush(s, JSON.stringify(carga), llaves, CONTACTO, { ttl: 20 * 3600, tema: 'mensualidades' })
      if (r.ok) { ok++; await db.from('ctl_push_suscripciones').update({ ultimo_envio: new Date().toISOString(), fallos: 0 }).eq('id', s.id); return }
      if (r.vencida || s.fallos >= 9) await db.from('ctl_push_suscripciones').delete().eq('id', s.id)
      else await db.from('ctl_push_suscripciones').update({ fallos: s.fallos + 1 }).eq('id', s.id)
      console.warn('push', r.estado, r.detalle)
    } catch (e) {
      console.warn('push', e instanceof Error ? e.message : e)
    }
  }))
  return ok
}

function carga(r: Revision, ultimoDia: boolean, prueba: boolean) {
  const m = mensajeRecordatorio(r, ultimoDia)
  return { titulo: prueba ? `Prueba · ${m.titulo}` : m.titulo, cuerpo: m.cuerpo, cuenta: m.cuenta, url: '/cobros', etiqueta: 'mensualidades' }
}

async function porHorario(db: SupabaseClient, llaves: LlavesVapid) {
  const g = ahoraGuatemala()
  const { data, error } = await db.from('ctl_push_suscripciones').select('id, owner, endpoint, p256dh, auth, fallos')
  if (error) throw new Error(error.message)
  const porDueno = new Map<string, Sus[]>()
  for (const s of (data ?? []) as (Sus & { owner: string })[]) porDueno.set(s.owner, [...(porDueno.get(s.owner) ?? []), s])
  const informe: Record<string, unknown>[] = []
  for (const [dueno, subs] of porDueno) {
    const aj = await ajustesDe(db, dueno)
    const cfg = leerAjustesRecordatorio(aj[LLAVE_AJUSTES])
    // Desde la hora elegida en adelante: si una corrida falla, la siguiente lo manda (una sola vez por día).
    if (!tocaRecordar(cfg, g.dia, g.largo) || g.hora < cfg.hora) { informe.push({ toca: false }); continue }
    const r = await revisarDueno(db, dueno, g.mes, aj)
    const c = carga(r, g.dia === g.largo, false)
    const { error: dup } = await db.from('ctl_push_envios').insert({ owner: dueno, dia: g.fecha, tipo: 'mensualidades', titulo: c.titulo.slice(0, 200), cuerpo: r.pendientes.length ? c.cuerpo.slice(0, 2000) : '', equipos: 0 })
    if (dup?.code === '23505') { informe.push({ toca: true, yaEnviado: true }); continue }
    if (dup) throw new Error(dup.message)
    if (!r.pendientes.length) { informe.push({ toca: true, pendientes: 0 }); continue }
    const n = await mandar(db, llaves, subs, c)
    await db.from('ctl_push_envios').update({ equipos: n }).eq('owner', dueno).eq('dia', g.fecha).eq('tipo', 'mensualidades')
    informe.push({ toca: true, pendientes: r.pendientes.length, equipos: n })
  }
  return { fecha: g.fecha, hora: g.hora, informe }
}

Deno.serve(async (req) => {
  const origen = req.headers.get('origin')
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cabeceras(origen) })
  const jwk = Deno.env.get('VAPID_JWK')
  if (!jwk) return responder(origen, 500, { error: 'Falta el secreto VAPID_JWK en Supabase.' })
  let llaves: LlavesVapid
  try { llaves = await importarVapid(jwk) } catch { return responder(origen, 500, { error: 'El secreto VAPID_JWK no es válido.' }) }

  const url = new URL(req.url)
  if (req.method === 'GET' && url.searchParams.has('llave')) return responder(origen, 200, { llave: llaves.publica })
  if (req.method !== 'POST') return responder(origen, 405, { error: 'Usa POST.' })

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })
  let cuerpo: Record<string, unknown> = {}
  try { cuerpo = await req.json() } catch { cuerpo = {} }

  const secreto = Deno.env.get('RECORDATORIO_SECRETO')
  const dado = req.headers.get('x-recordatorio-secreto')
  if (dado) {
    if (!secreto || secreto.length < 24 || !igual(dado, secreto)) return responder(origen, 401, { error: 'Secreto incorrecto.' })
    try { return responder(origen, 200, await porHorario(db, llaves)) } catch (e) { console.error(e); return responder(origen, 500, { error: 'No se pudo revisar.' }) }
  }

  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: quien, error } = token ? await db.auth.getUser(token) : { data: { user: null }, error: true }
  if (error || !quien.user) return responder(origen, 401, { error: 'Entra con tu cuenta.' })
  const dueno = quien.user.id

  if (cuerpo.accion === 'probar') {
    const g = ahoraGuatemala()
    const aj = await ajustesDe(db, dueno)
    const r = await revisarDueno(db, dueno, g.mes, aj)
    let q = db.from('ctl_push_suscripciones').select('id, endpoint, p256dh, auth, fallos').eq('owner', dueno)
    if (typeof cuerpo.endpoint === 'string') q = q.eq('endpoint', cuerpo.endpoint)
    const { data: subs } = await q
    if (!subs?.length) return responder(origen, 404, { error: 'Este equipo no tiene los recordatorios activados.' })
    const n = await mandar(db, llaves, subs as Sus[], carga(r, g.dia === g.largo, true))
    return responder(origen, 200, { equipos: n, pendientes: r.pendientes.length, cubiertos: r.cubiertos.length })
  }
  return responder(origen, 400, { error: 'Acción desconocida.' })
})
