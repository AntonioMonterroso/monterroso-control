import { describe, expect, it } from 'vitest'
import { cobraPrimero, faltaHasta, type Cobro } from './cobros'
import { colorGuardado } from './tema'

const c = (clave: string, vence: string | null, saldo: number, estado: Cobro['estado'] = 'por_cobrar'): Cobro => ({ clave, cliente_id: 'a', proyecto_id: null, tipo: 'extra', concepto: clave, vence, monto: saldo, pagado: 0, saldo, estado, guardado: null })

describe('barra «Cobra primero»', () => {
  const lista = [c('viejo', '2027-01-05', 100.1, 'vencido'), c('pagado', '2027-01-06', 0, 'pagado'), c('pronto', '2027-01-20', 200.2), c('luego', '2027-02-05', 900), c('sin fecha', null, 50)]
  it('pone lo pendiente en orden y no pasa de fin de mes', () => {
    expect(cobraPrimero(lista, '2027-01-31', 4).map((x) => x.clave)).toEqual(['viejo', 'pronto', 'sin fecha'])
    expect(cobraPrimero(lista, '2027-01-31', 1).map((x) => x.clave)).toEqual(['viejo'])
  })
  it('suma en centavos, con lo de la tienda', () => {
    expect(faltaHasta(lista, 0.3, '2027-01-31')).toBe(350.6)
  })
})

describe('color guardado', () => {
  it('cambia el azul de antes por el diseño nuevo, una sola vez', () => {
    expect(colorGuardado({ color: 'azulcielo' })).toBe('ciudad')
    expect(colorGuardado({ color: 'azulcielo', diseno: 2 })).toBe('azulcielo')
  })
  it('respeta cualquier otro color elegido', () => {
    expect(colorGuardado({ color: 'esmeralda' })).toBe('esmeralda')
    expect(colorGuardado(undefined)).toBeNull()
  })
})
