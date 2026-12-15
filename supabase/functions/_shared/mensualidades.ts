// Quién todavía no paga su mensualidad. Sin dependencias: lo usan la app (Vite) y la función de Supabase (Deno).
// La regla es la misma de `generarCobros` en app/src/lib/cobros.ts: el cobro de cada mes tiene la clave
// `m:<proyecto>:<AAAA-MM>`, lo pagado es la suma de los pagos con esa clave y un cobro «saldado» ya no se pide.

export interface CambioMensual { desde: string; antes: string | null; despues: string | null; creado: string }

export interface ProyectoMensual {
  id: string
  cliente: string
  clienteNombre: string
  nombre: string
  mensualidad: number
  dia: number | null
  /** AAAA-MM-DD, primer día del mes en que empieza a cobrar. */
  inicio: string | null
  /** AAAA-MM-DD, último día del último mes que cobra. */
  fin: string | null
  /** false si todavía es propuesta (igual que `generarCobros`). */
  cobra: boolean
  cambios: CambioMensual[]
}

export interface PagoMensual { clave: string; monto: number; anticipo: string | null }
export interface CobroAjustado { clave: string; monto: number | null; saldado: boolean }
export interface AnticipoMensual { id: string; cliente: string; proyecto: string | null; monto: number; devuelto: number; estado: string }

export interface MesPendiente { mes: string; clave: string; proyecto: string; monto: number; falta: number }

export interface ClientePendiente {
  cliente: string
  nombre: string
  /** Lo que falta de la mensualidad del mes que se revisa. */
  esteMes: number
  /** Lo que falta de meses anteriores. */
  atrasado: number
  mesesAtrasados: number
  falta: number
  /** Saldo a favor (anticipos sin usar) que puede cubrir sus mensualidades. */
  aFavor: number
  /** El saldo a favor alcanza para todo lo que falta: pagó por adelantado. */
  cubierto: boolean
  meses: MesPendiente[]
}

export interface Revision {
  mes: string
  /** Clientes a los que hay que recordarles (no cubiertos por su saldo a favor), del que más debe al que menos. */
  pendientes: ClientePendiente[]
  /** Clientes cuyo saldo a favor ya cubre lo que falta. */
  cubiertos: ClientePendiente[]
  /** Cuántos clientes cobran mensualidad este mes. */
  conMensualidad: number
  /** Cuántos ya pagaron la de este mes. */
  pagaron: number
  total: number
}

const c = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100)
const q = (n: number) => n / 100

export function diasEnMes(a: number, m: number): number {
  return new Date(Date.UTC(a, m, 0)).getUTCDate()
}

function sumarMes(ym: string, n: number): string {
  const [a, m] = ym.split('-').map(Number)
  const t = a * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

/** Igual que `valorEn` de app/src/lib/historial.ts. */
export function montoDelMes(cambios: CambioMensual[], mes: string, actual: number): number {
  if (!cambios.length) return actual
  const orden = [...cambios].sort((a, b) => a.desde.localeCompare(b.desde) || a.creado.localeCompare(b.creado))
  let v: string | null | undefined
  for (const x of orden) if (x.desde <= mes) v = x.despues
  if (v === undefined) v = orden[0].antes
  const n = Number(v)
  return v == null || !Number.isFinite(n) ? actual : n
}

/** Meses (AAAA-MM) en que el proyecto tiene cobro de mensualidad, desde `desde` hasta `hasta`. */
export function mesesQueCobra(p: ProyectoMensual, desde: string, hasta: string): string[] {
  if (!p.cobra || p.mensualidad <= 0 || p.dia == null || !p.inicio) return []
  const primero = p.inicio.slice(0, 7) > desde ? p.inicio.slice(0, 7) : desde
  const ultimo = p.fin && p.fin.slice(0, 7) < hasta ? p.fin.slice(0, 7) : hasta
  const out: string[] = []
  for (let ym = primero, i = 0; ym <= ultimo && i < 240; ym = sumarMes(ym, 1), i++) out.push(ym)
  return out
}

function saldoAnticipo(a: AnticipoMensual, pagos: PagoMensual[]): number {
  if (a.estado === 'devuelto') return 0
  const usado = pagos.filter((p) => p.anticipo === a.id).reduce((s, p) => s + c(p.monto), 0)
  return Math.max(0, c(a.monto) - usado - c(a.devuelto))
}

/**
 * Revisa el mes `mes` (AAAA-MM). Cuenta también lo que quedó sin pagar de los `atras` meses anteriores.
 * Los clientes pagan cualquier día del mes, así que aquí no importa el día de cobro: lo que cuenta es si el
 * cobro del mes ya está pagado. Si el cliente pagó por adelantado (pago con la clave del mes o saldo a favor
 * suficiente), no se le recuerda.
 */
export function revisarMes(datos: { proyectos: ProyectoMensual[]; pagos: PagoMensual[]; ajustes: CobroAjustado[]; anticipos: AnticipoMensual[] }, mes: string, atras = 12): Revision {
  const pagado = new Map<string, number>()
  for (const p of datos.pagos) pagado.set(p.clave, (pagado.get(p.clave) ?? 0) + c(p.monto))
  const ajuste = new Map(datos.ajustes.map((a) => [a.clave, a]))
  const desde = sumarMes(mes, -atras)
  const porCliente = new Map<string, ClientePendiente>()
  const conMes = new Set<string>()
  const debenMes = new Set<string>()

  for (const p of datos.proyectos) {
    for (const ym of mesesQueCobra(p, desde, mes)) {
      const clave = `m:${p.id}:${ym}`
      const g = ajuste.get(clave)
      const monto = g?.monto != null ? c(g.monto) : c(montoDelMes(p.cambios, ym, p.mensualidad))
      if (ym === mes && monto > 0) conMes.add(p.cliente)
      const falta = Math.max(0, monto - (pagado.get(clave) ?? 0))
      if (falta === 0 || g?.saldado) continue
      if (ym === mes) debenMes.add(p.cliente)
      const x = porCliente.get(p.cliente) ?? { cliente: p.cliente, nombre: p.clienteNombre, esteMes: 0, atrasado: 0, mesesAtrasados: 0, falta: 0, aFavor: 0, cubierto: false, meses: [] }
      if (ym === mes) x.esteMes += falta
      else { x.atrasado += falta; x.mesesAtrasados += 1 }
      x.falta += falta
      x.meses.push({ mes: ym, clave, proyecto: p.nombre, monto: q(monto), falta: q(falta) })
      porCliente.set(p.cliente, x)
    }
  }

  const pendientes: ClientePendiente[] = []
  const cubiertos: ClientePendiente[] = []
  for (const x of porCliente.values()) {
    const proyectosDelCliente = new Set(datos.proyectos.filter((p) => p.cliente === x.cliente).map((p) => p.id))
    const aFavor = datos.anticipos
      .filter((a) => a.cliente === x.cliente && (!a.proyecto || proyectosDelCliente.has(a.proyecto)))
      .reduce((s, a) => s + saldoAnticipo(a, datos.pagos), 0)
    const r: ClientePendiente = { ...x, esteMes: q(x.esteMes), atrasado: q(x.atrasado), falta: q(x.falta), aFavor: q(aFavor), cubierto: aFavor >= x.falta, meses: x.meses.sort((a, b) => a.mes.localeCompare(b.mes)) }
    ;(r.cubierto ? cubiertos : pendientes).push(r)
  }
  pendientes.sort((a, b) => b.falta - a.falta || a.nombre.localeCompare(b.nombre, 'es'))
  cubiertos.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  return {
    mes,
    pendientes,
    cubiertos,
    conMensualidad: conMes.size,
    pagaron: [...conMes].filter((k) => !debenMes.has(k)).length,
    total: q(pendientes.reduce((s, p) => s + c(p.falta), 0)),
  }
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export function nombreDelMes(ym: string): string {
  return MESES[Number(ym.slice(5, 7)) - 1] ?? ym
}

export function enQuetzales(n: number): string {
  const v = Math.round(n * 100) / 100
  const [e, d] = Math.abs(v).toFixed(2).split('.')
  return `${v < 0 ? '-' : ''}Q ${e.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${d}`
}

export interface Mensaje { titulo: string; cuerpo: string; cuenta: number }

/** El texto de la notificación. `ultimoDia` cambia el título para el cierre del mes. */
export function mensajeRecordatorio(r: Revision, ultimoDia = false): Mensaje {
  const mes = nombreDelMes(r.mes)
  if (!r.pendientes.length) {
    const extra = r.cubiertos.length ? ` ${r.cubiertos.map((x) => x.nombre).join(', ')} lo cubre${r.cubiertos.length === 1 ? '' : 'n'} con su saldo a favor.` : ''
    return { titulo: `Mensualidades de ${mes}: todos pagaron`, cuerpo: `Nadie te debe la mensualidad de ${mes}.${extra}`, cuenta: 0 }
  }
  const n = r.pendientes.length
  const titulo = ultimoDia
    ? `Último día de ${mes}: ${n} ${n === 1 ? 'cliente no ha' : 'clientes no han'} pagado`
    : `${n} ${n === 1 ? 'cliente no ha' : 'clientes no han'} pagado ${mes} · ${enQuetzales(r.total)}`
  const linea = (x: ClientePendiente) => {
    const atras = x.mesesAtrasados > 0 ? ` (+${x.mesesAtrasados} ${x.mesesAtrasados === 1 ? 'mes atrasado' : 'meses atrasados'})` : ''
    const favor = x.aFavor > 0 ? `, tiene ${enQuetzales(x.aFavor)} a favor` : ''
    return `${x.nombre}: ${enQuetzales(x.falta)}${atras}${favor}`
  }
  const lineas = r.pendientes.slice(0, 4).map(linea)
  if (n > 4) lineas.push(`y ${n - 4} más`)
  if (r.cubiertos.length) lineas.push(`Ya cubierto con su anticipo: ${r.cubiertos.map((x) => x.nombre).join(', ')}`)
  return { titulo, cuerpo: lineas.join('\n'), cuenta: n }
}

export interface AjustesRecordatorio { activo: boolean; dias: number[]; hora: number }

export const AJUSTES_RECORDATORIO: AjustesRecordatorio = { activo: true, dias: [7, 14, 21, 28, 31], hora: 9 }

export function leerAjustesRecordatorio(raw: unknown): AjustesRecordatorio {
  if (!raw || typeof raw !== 'object') return AJUSTES_RECORDATORIO
  const o = raw as Record<string, unknown>
  const dias = Array.isArray(o.dias) ? [...new Set(o.dias.filter((d): d is number => Number.isInteger(d) && d >= 1 && d <= 31))].sort((a, b) => a - b) : AJUSTES_RECORDATORIO.dias
  const hora = Number.isInteger(o.hora) && (o.hora as number) >= 0 && (o.hora as number) <= 23 ? (o.hora as number) : AJUSTES_RECORDATORIO.hora
  return { activo: o.activo !== false, dias, hora }
}

/** ¿Toca recordar el día `dia` de un mes con `largo` días? Un día mayor que el largo del mes cae en el último día. */
export function tocaRecordar(a: AjustesRecordatorio, dia: number, largo: number): boolean {
  return a.activo && a.dias.some((d) => Math.min(d, largo) === dia)
}

/** Fecha y hora en Guatemala (UTC−6, sin horario de verano). */
export function ahoraGuatemala(ms = Date.now()): { fecha: string; mes: string; dia: number; hora: number; largo: number } {
  const d = new Date(ms - 6 * 3600000)
  const a = d.getUTCFullYear()
  const m = d.getUTCMonth() + 1
  const fecha = `${a}-${String(m).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
  return { fecha, mes: fecha.slice(0, 7), dia: d.getUTCDate(), hora: d.getUTCHours(), largo: diasEnMes(a, m) }
}
