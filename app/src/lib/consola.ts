import { pendientes, type Cobro } from './cobros'
import { aCentavos, deCentavos } from './dinero'
import type { EstadoProyecto, Proyecto } from './tipos'

export const TIRAS = 12

export interface Canal {
  id: string
  proyecto_id: string | null
  cliente_id: string
  nombre: string
  estado: EstadoProyecto | null
  entrega: string | null
  pagado: number
  acordado: number
  falta: number
  parte: number
  vencido: boolean
  siguiente: Cobro | null
}

const ORDEN: Record<EstadoProyecto, number> = { en_curso: 0, propuesta: 1, entregado: 2, cerrado: 3 }

export function canalesDe(proyectos: Proyecto[], cobros: Cobro[], clientes: string[], hasta: string): Canal[] {
  const suyo = new Set(clientes)
  const cuentan = cobros.filter((c) => c.tipo !== 'salario' && suyo.has(c.cliente_id) && (c.tipo !== 'mensualidad' || !c.vence || c.vence <= hasta))
  const armar = (id: string, lista: Cobro[], resto: Pick<Canal, 'proyecto_id' | 'cliente_id' | 'nombre' | 'estado' | 'entrega'>): Canal => {
    const debe = pendientes(lista).filter((c) => c.saldo > 0)
    const pagado = lista.reduce((s, c) => s + aCentavos(c.pagado), 0)
    const falta = debe.reduce((s, c) => s + aCentavos(c.saldo), 0)
    const acordado = pagado + falta
    return { id, ...resto, pagado: deCentavos(pagado), falta: deCentavos(falta), acordado: deCentavos(acordado), parte: acordado > 0 ? pagado / acordado : 0, vencido: debe.some((c) => c.estado === 'vencido'), siguiente: debe[0] ?? null }
  }
  const de = proyectos
    .filter((p) => suyo.has(p.cliente_id))
    .map((p) => armar(p.id, cuentan.filter((c) => c.proyecto_id === p.id), { proyecto_id: p.id, cliente_id: p.cliente_id, nombre: p.nombre, estado: p.estado, entrega: p.fecha_entrega }))
    .filter((c) => c.estado !== 'cerrado' || c.falta > 0)
    .sort((a, b) => ORDEN[a.estado!] - ORDEN[b.estado!])
  const conocidos = new Set(proyectos.map((p) => p.id))
  const sueltos = clientes.flatMap((id) => {
    const lista = cuentan.filter((c) => c.cliente_id === id && (!c.proyecto_id || !conocidos.has(c.proyecto_id)))
    const canal = armar(`c:${id}`, lista, { proyecto_id: null, cliente_id: id, nombre: 'Cobros sueltos', estado: null, entrega: null })
    return canal.falta > 0 ? [canal] : []
  })
  return [...de, ...sueltos]
}

export function agujaGastos(gastos: number, entro: number): number {
  if (gastos <= 0) return 0
  return entro > 0 ? Math.min(1, gastos / entro) : 1
}
