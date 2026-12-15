import { aCentavos, deCentavos, leerMonto, quetzales } from './dinero'
import type { ParteInscripcion } from './tipos'

export interface Sucursales {
  cantidad: number
  instalacion: number
  mensualidad: number
  nombres: string[]
}

export interface SucursalesForm { cantidad: string; instalacion: string; mensualidad: string; nombres: string }

export const MAX_SUCURSALES = 200

export function totalesSucursales(s: Pick<Sucursales, 'cantidad' | 'instalacion' | 'mensualidad'>): { inscripcion: number; mensualidad: number } {
  const n = Math.max(0, Math.floor(s.cantidad))
  return { inscripcion: deCentavos(aCentavos(s.instalacion) * n), mensualidad: deCentavos(aCentavos(s.mensualidad) * n) }
}

export function nombresDeTexto(t: string): string[] {
  return t.split('\n').map((x) => x.trim().slice(0, 120)).filter(Boolean).slice(0, MAX_SUCURSALES)
}

export function leerSucursales(f: SucursalesForm): Sucursales | null {
  const cantidad = Number(f.cantidad)
  const instalacion = leerMonto(f.instalacion)
  const mensualidad = leerMonto(f.mensualidad)
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_SUCURSALES || instalacion == null || mensualidad == null) return null
  return { cantidad, instalacion, mensualidad, nombres: nombresDeTexto(f.nombres) }
}

export function problemasSucursales(f: SucursalesForm): string[] {
  const lista: string[] = []
  const cantidad = Number(f.cantidad)
  if (!f.cantidad.trim() || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_SUCURSALES) lista.push(`Escribe cuántas sucursales son (1 a ${MAX_SUCURSALES}).`)
  if (leerMonto(f.instalacion) == null) lista.push('Revisa la instalación por sucursal.')
  if (leerMonto(f.mensualidad) == null) lista.push('Revisa la mensualidad por sucursal.')
  const nombres = nombresDeTexto(f.nombres)
  if (Number.isInteger(cantidad) && cantidad >= 1 && nombres.length > cantidad) lista.push(`Pusiste ${nombres.length} nombres y ${cantidad === 1 ? 'es 1 sucursal' : `son ${cantidad} sucursales`}.`)
  return lista
}

export function formDeSucursales(s: Sucursales): SucursalesForm {
  return { cantidad: String(s.cantidad), instalacion: s.instalacion ? s.instalacion.toFixed(2) : '', mensualidad: s.mensualidad ? s.mensualidad.toFixed(2) : '', nombres: s.nombres.join('\n') }
}

export interface ExtraSucursales {
  sucursales?: number | null
  sucursal_instalacion?: number | string | null
  sucursal_mensualidad?: number | string | null
  sucursales_nombres?: unknown
}

export function sucursalesDeExtra(x?: ExtraSucursales | null): Sucursales | null {
  const cantidad = Number(x?.sucursales ?? 0)
  if (!x || !Number.isInteger(cantidad) || cantidad < 1) return null
  const nombres = Array.isArray(x.sucursales_nombres) ? x.sucursales_nombres.filter((n): n is string => typeof n === 'string' && n.trim() !== '').map((n) => n.trim()) : []
  return { cantidad, instalacion: Number(x.sucursal_instalacion ?? 0) || 0, mensualidad: Number(x.sucursal_mensualidad ?? 0) || 0, nombres }
}

export function sucursalesAExtra(s: Sucursales | null): Required<Omit<ExtraSucursales, 'sucursales_nombres'>> & { sucursales_nombres: string[] } {
  if (!s) return { sucursales: null, sucursal_instalacion: null, sucursal_mensualidad: null, sucursales_nombres: [] }
  return { sucursales: s.cantidad, sucursal_instalacion: s.instalacion, sucursal_mensualidad: s.mensualidad, sucursales_nombres: s.nombres.slice(0, MAX_SUCURSALES) }
}

export const unaOVarias = (n: number) => `${n} ${n === 1 ? 'sucursal' : 'sucursales'}`

/** El detalle solo se muestra si el total guardado sigue siendo sucursales × precio. */
export function detalleSucursales(s: Sucursales | null | undefined, inscripcion: number, mensualidad: number): { inscripcion: string | null; mensualidad: string | null } {
  if (!s) return { inscripcion: null, mensualidad: null }
  const t = totalesSucursales(s)
  return {
    inscripcion: s.instalacion > 0 && aCentavos(t.inscripcion) === aCentavos(inscripcion) ? `${unaOVarias(s.cantidad)} × ${quetzales(s.instalacion)}` : null,
    mensualidad: s.mensualidad > 0 && aCentavos(t.mensualidad) === aCentavos(mensualidad) ? `${unaOVarias(s.cantidad)} × ${quetzales(s.mensualidad)}` : null,
  }
}

export function motivoSucursales(antes: Sucursales | null | undefined, ahora: Sucursales | null): string | null {
  if (!ahora) return null
  if (antes && antes.cantidad !== ahora.cantidad) return `Pasa de ${unaOVarias(antes.cantidad)} a ${unaOVarias(ahora.cantidad)}.`
  if (antes && aCentavos(antes.mensualidad) !== aCentavos(ahora.mensualidad)) return `La mensualidad por sucursal pasa de ${quetzales(antes.mensualidad)} a ${quetzales(ahora.mensualidad)}.`
  if (!antes) return `Cobra por sucursal: ${unaOVarias(ahora.cantidad)} × ${quetzales(ahora.mensualidad)}.`
  return null
}

/**
 * Al sumar sucursales a un trabajo que ya cobra por sucursal, la instalación de lo ya instalado no cambia:
 * se agrega una parte de inscripción por cada sucursal nueva, con su fecha.
 * Los pagos de inscripción llenan las partes en orden, así lo ya pagado sigue cubriendo las primeras.
 * Devuelve null si no hay sucursales nuevas (o el trabajo no cobraba por sucursal).
 */
export function partesAlSumar(actuales: ParteInscripcion[], antes: Sucursales | null | undefined, ahora: Sucursales, fecha: string): ParteInscripcion[] | null {
  if (!antes || ahora.cantidad <= antes.cantidad) return null
  const nuevas: ParteInscripcion[] = []
  if (ahora.instalacion > 0) {
    for (let n = antes.cantidad + 1; n <= ahora.cantidad; n++) {
      const nombre = ahora.nombres[n - 1]
      nuevas.push({ orden: 0, concepto: (nombre ? `Instalación sucursal ${nombre}` : `Instalación sucursal ${n}`).slice(0, 120), momento: 'fecha', fecha, monto: ahora.instalacion })
    }
  }
  return [...actuales, ...nuevas].map((p, i) => ({ ...p, orden: i + 1 }))
}
