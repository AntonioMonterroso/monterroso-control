import { describe, expect, it } from 'vitest'
import { datosCiudad, parteCobrada, type FuentesCiudad } from './ciudad'
import type { Cobro } from './cobros'

const cobro = (cliente_id: string, vence: string | null, saldo: number, estado: Cobro['estado']): Cobro => ({ clave: cliente_id + vence, cliente_id, proyecto_id: null, tipo: 'extra', concepto: 'x', vence, monto: saldo, pagado: 0, saldo, estado, guardado: null })
const neg = (clave: FuentesCiudad['negocios'][number]['clave'], activo = true) => ({ id: `n-${clave}`, clave, activo })
const base: FuentesCiudad = {
  negocios: [neg('dev'), neg('musica'), neg('diseno', false), neg('canela'), neg('salario'), neg('sa')],
  negocioDe: (c) => `n-${c.cliente_id}`, cobros: [], entradas: [], movs: [], tiendaDebe: 0, ventas: [], tramites: [],
}
const ver = (x: Partial<FuentesCiudad>) => datosCiudad({ ...base, ...x }, '2027-01', '2027-01-31')

describe('la ciudad', () => {
  it('enciende las ventanas según lo cobrado del mes', () => {
    const d = ver({ entradas: [{ fecha: '2027-01-05', monto: 300, negocio_id: 'n-dev' }, { fecha: '2026-12-30', monto: 999, negocio_id: 'n-dev' }], cobros: [cobro('dev', '2027-01-20', 100, 'por_cobrar'), cobro('dev', '2027-02-20', 700, 'por_cobrar')] })
    expect(d.dev.luz).toBe(0.75)
    expect(d.dev.faro).toBe(false)
    expect(d.musica.luz).toBe(0)
  })
  it('prende el faro solo donde hay un cobro vencido', () => {
    const d = ver({ cobros: [cobro('musica', '2027-01-02', 50, 'vencido'), cobro('dev', '2027-01-30', 50, 'por_cobrar')] })
    expect([d.musica.faro, d.dev.faro, d.canela.faro]).toEqual([true, false, false])
  })
  it('la tienda cuenta lo que deben los pedidos y muestra el camión si hay alguno pendiente', () => {
    const d = ver({ tiendaDebe: 100, entradas: [{ fecha: '2027-01-05', monto: 100, negocio_id: 'n-canela' }], ventas: [{ fecha: '2027-01-04', estado: 'pendiente' }] })
    expect([d.canela.luz, d.canela.obra]).toEqual([0.5, true])
    expect(ver({ ventas: [{ fecha: '2027-01-04', estado: 'entregado' }] }).canela.obra).toBe(false)
  })
  it('la S.A. avanza con sus trámites y la grúa se va al terminar', () => {
    expect(ver({}).sa).toMatchObject({ luz: 0, obra: true, tramites: null })
    expect(ver({ tramites: [{ estado: 'hecho' }, { estado: 'pendiente' }, { estado: 'no_aplica' }] }).sa).toMatchObject({ luz: 0.5, obra: true, tramites: [1, 2] })
    expect(ver({ tramites: [{ estado: 'hecho' }, { estado: 'no_aplica' }] }).sa.obra).toBe(false)
  })
  it('marca los negocios apagados y no divide entre cero', () => {
    expect(ver({}).diseno.activo).toBe(false)
    expect(parteCobrada(0, 0)).toBe(0)
    expect(parteCobrada(0.1, 0.2)).toBeCloseTo(1 / 3, 10)
  })
})
