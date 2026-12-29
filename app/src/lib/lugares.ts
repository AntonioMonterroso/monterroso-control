import { entraDinero, type EntradaDinero } from './entradas'
import type { Modelo } from './modelo'
import type { CuentaPersonal } from './pagosDestino'
import { saldoDe } from './saldos'

export function lugaresDinero(m: Modelo, entradas: EntradaDinero[], hoy: string) {
  const dinero = entradas.filter(entraDinero).map((e) => ({ destino: e.destino, monto: e.monto, fecha: e.fecha }))
  const salidas = [...m.gastos.map((g) => ({ destino: g.destino ?? null, monto: g.monto, fecha: g.fecha })), ...m.traslados.map((t) => ({ destino: t.de_destino, monto: t.monto, fecha: t.fecha }))]
  const lugares = [
    ...m.cuentas.map((x) => ({ d: `${x.tipo === 'efectivo' ? 'e' : 'p'}:${x.id}`, cuenta: x as CuentaPersonal | null, inicial: x.saldo_inicial ?? 0 })),
    ...m.cuentasWorld.map((w) => ({ d: `w:${w.id}`, cuenta: null, inicial: 0 })),
  ].map((x) => ({ ...x, s: saldoDe(x.d, x.inicial, dinero, salidas, m.traspasos, hoy) }))
  return { dinero, lugares, total: lugares.reduce((t, x) => t + Math.round(x.s.saldo * 100), 0) / 100 }
}
