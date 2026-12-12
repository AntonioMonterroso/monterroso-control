import { describe, expect, it } from 'vitest'
import { generarCobros } from './cobros'
import { revisarMensualidades, mensajeRecordatorio } from './recordatorios'
import { ahoraGuatemala, leerAjustesRecordatorio, tocaRecordar } from '../../../supabase/functions/_shared/mensualidades.ts'
import type { Anticipo } from './anticipos'
import type { CobroGuardado, Pago, Proyecto } from './tipos'

const base = (id: string, cliente: string, mensualidad: number, dia: number, inicio: string, extra: Partial<Proyecto> = {}): Proyecto => ({
  id, cliente_id: cliente, nombre: `Web ${id}`, descripcion: null, estado: 'en_curso', fecha_firma: null, fecha_entrega: null,
  inscripcion_total: 0, inscripcion_forma: null, mensualidad, dia_cobro: dia, mensualidad_inicio: inicio, mensualidad_fin: null, creado: inicio, partes: [], ...extra,
})

const pago = (clave: string, monto: number, anticipo: string | null = null): Pago => ({ id: `${clave}-${monto}-${anticipo}`, cliente_id: null, cobro_clave: clave, fecha: '2026-12-01', monto, cuenta: 'Banco', referencia: null, nota: null, recibo_numero: null, creado: '', forma: anticipo ? 'anticipo' : null, destino: null, comprobantes: [], anticipo_id: anticipo, registrado_por: null, proyecto_id: null })

const anticipo = (id: string, cliente: string, monto: number, extra: Partial<Anticipo> = {}): Anticipo => ({ id, fecha: '2026-11-20', cliente_id: cliente, proyecto_id: null, monto, forma: 'transferencia', destino: null, referencia: null, nota: null, comprobantes: [], aplicar_solo: true, estado: 'activo', devuelto_el: null, devuelto_monto: null, registrado_por: null, creado: '2026-11-20', ...extra })

const clientes = [{ id: 'emtecsa', nombre: 'EMTECSA' }, { id: 'pan', nombre: 'Panadería Sol' }, { id: 'ana', nombre: 'Ana López' }]

const proyectos = [
  base('e1', 'emtecsa', 1500, 1, '2026-06-01'),
  base('p1', 'pan', 800, 15, '2026-09-01'),
  base('a1', 'ana', 500, 28, '2026-11-01'),
  base('x1', 'ana', 999, 5, '2026-01-01', { estado: 'propuesta' }),
]

describe('recordatorio de mensualidades', () => {
  it('cuadra con lo que falta en «Lo que me deben»', () => {
    const pagos = [pago('m:e1:2026-06', 1500), pago('m:e1:2026-07', 1500), pago('m:e1:2026-08', 1500), pago('m:e1:2026-09', 1500), pago('m:e1:2026-10', 1500), pago('m:e1:2026-11', 1500), pago('m:p1:2026-09', 800), pago('m:p1:2026-10', 300), pago('m:a1:2026-11', 500)]
    const guardados: CobroGuardado[] = [{ id: 'g', clave: 'm:p1:2026-11', cliente_id: 'pan', proyecto_id: 'p1', tipo: 'mensualidad', concepto: null, vence: null, monto: null, saldado: true, nota: 'Descuento' }]
    const r = revisarMensualidades({ proyectos, clientes, pagos, cobros: guardados, anticipos: [] }, '2026-12')
    const cobros = generarCobros(proyectos, guardados, pagos, '2026-12-31', '2026-12-12').filter((c) => c.tipo === 'mensualidad' && (c.estado === 'vencido' || c.estado === 'por_cobrar'))
    const porCliente = new Map<string, number>()
    for (const c of cobros) porCliente.set(c.cliente_id, (porCliente.get(c.cliente_id) ?? 0) + c.saldo)
    expect(Object.fromEntries(r.pendientes.map((p) => [p.cliente, p.falta]))).toEqual(Object.fromEntries(porCliente))
    const pan = r.pendientes.find((p) => p.cliente === 'pan')!
    expect(pan.esteMes).toBe(800)
    expect(pan.atrasado).toBe(500)
    expect(pan.mesesAtrasados).toBe(1)
    expect(r.conMensualidad).toBe(3)
    expect(r.pagaron).toBe(0)
  })

  it('no recuerda a quien ya pagó el mes, aunque lo haya pagado antes de que empiece', () => {
    const pagos = [pago('m:e1:2026-12', 1500), pago('m:e1:2027-01', 1500)]
    const solo = [proyectos[0]]
    expect(revisarMensualidades({ proyectos: solo, clientes, pagos, cobros: [], anticipos: [] }, '2026-12').pendientes.filter((p) => p.esteMes > 0)).toEqual([])
    const enero = revisarMensualidades({ proyectos: solo, clientes, pagos: [...pagos, ...['06', '07', '08', '09', '10', '11'].map((m) => pago(`m:e1:2026-${m}`, 1500))], cobros: [], anticipos: [] }, '2027-01')
    expect(enero.pendientes).toEqual([])
    expect(enero.pagaron).toBe(1)
  })

  it('un anticipo que alcanza deja al cliente como cubierto, no como pendiente', () => {
    const al = ['06', '07', '08', '09', '10', '11'].map((m) => pago(`m:e1:2026-${m}`, 1500))
    const r = revisarMensualidades({ proyectos: [proyectos[0]], clientes, pagos: al, cobros: [], anticipos: [anticipo('an1', 'emtecsa', 4500)] }, '2026-12')
    expect(r.pendientes).toEqual([])
    expect(r.cubiertos.map((c) => c.nombre)).toEqual(['EMTECSA'])
    expect(r.cubiertos[0].aFavor).toBe(4500)
    expect(mensajeRecordatorio(r).titulo).toBe('Mensualidades de diciembre: todos pagaron')
  })

  it('un anticipo ya usado o devuelto no cuenta como saldo a favor', () => {
    const al = ['06', '07', '08', '09', '10', '11'].map((m) => pago(`m:e1:2026-${m}`, 1500))
    const usado = [...al.slice(0, 5), pago('m:e1:2026-11', 1500, 'an1')]
    const r = revisarMensualidades({ proyectos: [proyectos[0]], clientes, pagos: usado, cobros: [], anticipos: [anticipo('an1', 'emtecsa', 2000), anticipo('an2', 'emtecsa', 9000, { estado: 'devuelto' })] }, '2026-12')
    expect(r.pendientes).toHaveLength(1)
    expect(r.pendientes[0].aFavor).toBe(500)
    expect(r.pendientes[0].cubierto).toBe(false)
  })

  it('el mensaje dice quién falta, cuánto y lo atrasado', () => {
    const r = revisarMensualidades({ proyectos, clientes, pagos: [pago('m:a1:2026-11', 500), pago('m:a1:2026-12', 500)], cobros: [], anticipos: [] }, '2026-12')
    const t = mensajeRecordatorio(r)
    expect(t.cuenta).toBe(2)
    expect(t.titulo).toBe('2 clientes no han pagado diciembre · Q 13,700.00')
    expect(t.cuerpo.split('\n')[0]).toBe('EMTECSA: Q 10,500.00 (+6 meses atrasados)')
    expect(mensajeRecordatorio(r, true).titulo).toBe('Último día de diciembre: 2 clientes no han pagado')
  })
})

describe('cuándo recordar', () => {
  it('lee los ajustes con valores por defecto y limpia lo inválido', () => {
    expect(leerAjustesRecordatorio(null).dias).toEqual([7, 14, 21, 28, 31])
    expect(leerAjustesRecordatorio({ dias: [31, 3, 3, 40, 0, 2.5], hora: 30 })).toEqual({ activo: true, dias: [3, 31], hora: 9 })
  })

  it('el día 31 cae en el último día de los meses cortos', () => {
    const a = leerAjustesRecordatorio({ dias: [31] })
    expect(tocaRecordar(a, 28, 28)).toBe(true)
    expect(tocaRecordar(a, 30, 31)).toBe(false)
    expect(tocaRecordar({ ...a, activo: false }, 28, 28)).toBe(false)
  })

  it('usa la hora de Guatemala', () => {
    const g = ahoraGuatemala(Date.UTC(2027, 0, 1, 3, 0))
    expect(g).toEqual({ fecha: '2026-12-31', mes: '2026-12', dia: 31, hora: 21, largo: 31 })
  })
})
