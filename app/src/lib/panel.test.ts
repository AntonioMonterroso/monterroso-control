import { describe, expect, it } from 'vitest'
import { cierreDelMes, fechaDelMes, gastoDeFijo, porPagar, sumaMontos, type DatosPagar } from './panel'
import type { Deuda, Gasto, GastoFijo, MovimientoDeuda } from './tipos'

const fijo = (id: string, dia: number, monto: number, mas: Partial<GastoFijo> = {}): GastoFijo => ({ id, nombre: id, negocio_id: 'dev', categoria_id: 'c', cliente_id: null, monto, dia, inicio: '2026-01-01', fin: null, activo: true, ...mas })
const deuda = (id: string, mas: Partial<Deuda> = {}): Deuda => ({ id, nombre: id, tipo: 'cuotas', negocio_id: 'canela', categoria_id: 'c', total: 1000, cuotas: 10, cuota: 100, dia_pago: 15, inicio: '2026-01-01', limite: null, saldo_inicial: 0, activo: true, nota: null, ...mas })
const mov = (deuda_id: string, fecha: string, monto: number): MovimientoDeuda => ({ id: fecha + monto, deuda_id, tipo: 'pago', fecha, monto, nota: null })
const datos = (d: Partial<DatosPagar>): DatosPagar => ({ gastosFijos: [], gastos: [], deudas: [], movimientos: [], ...d })

describe('por pagar', () => {
  it('junta gastos fijos y cuotas por fecha', () => {
    expect(porPagar(datos({ gastosFijos: [fijo('internet', 25, 120)], deudas: [deuda('compu')] }), '2026-02').map((x) => [x.nombre, x.fecha, x.monto])).toEqual([['compu', '2026-02-15', 100], ['internet', '2026-02-25', 120]])
  })
  it('quita el gasto fijo ya registrado en ese mes, no el de otro', () => {
    const f = fijo('internet', 25, 120)
    const g = { ...gastoDeFijo(f, '2026-02'), id: 'g' } as unknown as Gasto
    expect(porPagar(datos({ gastosFijos: [f], gastos: [g] }), '2026-02')).toEqual([])
    expect(porPagar(datos({ gastosFijos: [f], gastos: [g] }), '2026-03')).toHaveLength(1)
  })
  it('resta lo pagado de la cuota y no pasa del saldo', () => {
    expect(porPagar(datos({ deudas: [deuda('a')], movimientos: [mov('a', '2026-02-03', 40.5)] }), '2026-02')[0].monto).toBe(59.5)
    expect(porPagar(datos({ deudas: [deuda('a', { total: 130 })], movimientos: [mov('a', '2026-01-03', 100)] }), '2026-02')[0].monto).toBe(30)
    expect(porPagar(datos({ deudas: [deuda('a')], movimientos: [mov('a', '2026-02-03', 100)] }), '2026-02')).toEqual([])
  })
  it('deja fuera tarjetas, apagadas, futuras y de otro negocio', () => {
    const d = [deuda('t', { tipo: 'tarjeta' }), deuda('off', { activo: false }), deuda('luego', { inicio: '2026-05-01' }), deuda('si')]
    expect(porPagar(datos({ deudas: d }), '2026-02').map((x) => x.nombre)).toEqual(['si'])
    expect(porPagar(datos({ deudas: d }), '2026-02', ['dev'])).toEqual([])
  })
  it('usa el último día cuando el mes es corto o no hay día', () => {
    expect(fechaDelMes('2026-02', 31)).toBe('2026-02-28')
    expect(fechaDelMes('2026-04', null)).toBe('2026-04-30')
  })
  it('suma en centavos', () => {
    expect(sumaMontos([0.1, 0.2])).toBe(0.3)
    expect(cierreDelMes(100.1, 50.05, 20.2, 80.3)).toBe(-10.05)
  })
})
