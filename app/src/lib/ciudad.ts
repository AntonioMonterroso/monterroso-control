import { totalSaldo, pendientes, type Cobro } from './cobros'
import { aCentavos } from './dinero'
import { periodoDe, resultado, type Movimiento } from './finanzas'
import type { Tramite } from './sa'
import type { Negocio, VentaTienda } from './tipos'

export type ClaveCiudad = 'dev' | 'musica' | 'diseno' | 'canela' | 'salario' | 'sa'

export const CLAVES_CIUDAD: ClaveCiudad[] = ['dev', 'sa', 'salario', 'musica', 'diseno', 'canela']

export interface DatoEdificio { luz: number; faro: boolean; obra: boolean; entro: number; cobrado: number; tramites: [number, number] | null; activo: boolean }
export type DatosCiudad = Record<ClaveCiudad, DatoEdificio>

export interface FuentesCiudad {
  negocios: Pick<Negocio, 'id' | 'clave' | 'activo'>[]
  negocioDe: (c: Cobro) => string | undefined
  cobros: Cobro[]
  entradas: { fecha: string; monto: number; negocio_id: string | null }[]
  movs: Movimiento[]
  tiendaDebe: number
  ventas: Pick<VentaTienda, 'fecha' | 'estado'>[]
  tramites: Pick<Tramite, 'estado'>[]
}

export function parteCobrada(cobrado: number, falta: number): number {
  const toca = aCentavos(cobrado) + aCentavos(falta)
  return toca > 0 ? Math.min(1, Math.max(0, aCentavos(cobrado) / toca)) : 0
}

export function datosCiudad(f: FuentesCiudad, periodo: string, hasta: string): DatosCiudad {
  const debe = pendientes(f.cobros).filter((c) => c.saldo > 0 && (!c.vence || c.vence <= hasta))
  const cuentan = f.tramites.filter((t) => t.estado !== 'no_aplica')
  const hechos = cuentan.filter((t) => t.estado === 'hecho').length
  return Object.fromEntries(CLAVES_CIUDAD.map((k): [ClaveCiudad, DatoEdificio] => {
    const n = f.negocios.find((x) => x.clave === k)
    const activo = !!n?.activo
    const entro = n ? resultado(f.movs, n.id).ingresos : 0
    if (k === 'sa') return [k, { luz: cuentan.length ? hechos / cuentan.length : 0, faro: false, obra: !cuentan.length || hechos < cuentan.length, entro, cobrado: 0, tramites: cuentan.length ? [hechos, cuentan.length] : null, activo }]
    const suyos = debe.filter((c) => n && f.negocioDe(c) === n.id)
    const cobrado = f.entradas.filter((e) => n && e.negocio_id === n.id && periodoDe(e.fecha) === periodo).reduce((s, e) => s + aCentavos(e.monto), 0) / 100
    const falta = totalSaldo(suyos) + (k === 'canela' ? f.tiendaDebe : 0)
    return [k, { luz: parteCobrada(cobrado, falta), faro: suyos.some((c) => c.estado === 'vencido'), obra: k === 'canela' && f.ventas.some((v) => v.estado === 'pendiente' && v.fecha <= hasta), entro, cobrado, tramites: null, activo }]
  })) as DatosCiudad
}
