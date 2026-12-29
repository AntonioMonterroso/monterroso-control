import { aCentavos, deCentavos } from './dinero'
import { aISO, diasDelMes, partes } from './fechas'
import { fijosPendientes, periodoDe, rangoMes, saldoDeuda } from './finanzas'
import type { Deuda, Gasto, GastoFijo, MovimientoDeuda } from './tipos'

export interface PorPagar { id: string; tipo: 'fijo' | 'cuota'; nombre: string; negocio_id: string; fecha: string; monto: number; fijo?: GastoFijo }

export interface DatosPagar { gastosFijos: GastoFijo[]; gastos: Gasto[]; deudas: Deuda[]; movimientos: MovimientoDeuda[] }

export function fechaDelMes(periodo: string, dia: number | null): string {
  const [a, m] = partes(`${periodo}-01`)
  const fin = diasDelMes(a, m)
  return aISO(a, m, Math.min(dia ?? fin, fin))
}

export function gastoDeFijo(f: GastoFijo, periodo: string) {
  return { fecha: fechaDelMes(periodo, f.dia), negocio_id: f.negocio_id, categoria_id: f.categoria_id, cliente_id: f.cliente_id, descripcion: f.nombre, monto: f.monto, gasto_fijo_id: f.id, periodo }
}

export function porPagar(m: DatosPagar, periodo: string, negocios?: string[]): PorPagar[] {
  const suyo = (id: string) => !negocios || negocios.includes(id)
  const hasta = rangoMes(periodo)[1]
  const fijos: PorPagar[] = fijosPendientes(m.gastosFijos, m.gastos, periodo).filter((f) => suyo(f.negocio_id)).map((f) => ({ id: `f:${f.id}`, tipo: 'fijo', nombre: f.nombre, negocio_id: f.negocio_id, fecha: fechaDelMes(periodo, f.dia), monto: f.monto, fijo: f }))
  const cuotas = m.deudas.filter((d) => d.activo && d.tipo === 'cuotas' && d.cuota && d.inicio <= hasta && suyo(d.negocio_id)).flatMap((d): PorPagar[] => {
    const pagado = m.movimientos.filter((x) => x.deuda_id === d.id && x.tipo === 'pago' && periodoDe(x.fecha) === periodo).reduce((s, x) => s + aCentavos(x.monto), 0)
    const falta = Math.min(aCentavos(saldoDeuda(d, m.movimientos)), aCentavos(d.cuota!) - pagado)
    return falta > 0 ? [{ id: `d:${d.id}`, tipo: 'cuota', nombre: d.nombre, negocio_id: d.negocio_id, fecha: fechaDelMes(periodo, d.dia_pago), monto: deCentavos(falta) }] : []
  })
  return [...fijos, ...cuotas].sort((a, b) => a.fecha.localeCompare(b.fecha) || b.monto - a.monto)
}

export function sumaMontos(l: number[]): number {
  return deCentavos(l.reduce((s, x) => s + aCentavos(x), 0))
}

export function cierreDelMes(entro: number, gasto: number, cobrar: number, pagar: number): number {
  return deCentavos(aCentavos(entro) - aCentavos(gasto) + aCentavos(cobrar) - aCentavos(pagar))
}
