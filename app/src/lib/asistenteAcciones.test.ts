import { describe, expect, it } from 'vitest'
import { esFuerte, leerAcciones, planear, posiblesDobles, resumenPlan, type AccionCruda, type Contexto } from './asistenteAcciones'
import type { Cobro } from './cobros'
import type { Modelo } from './modelo'
import type { Cliente, Pago, Proyecto } from './tipos'

const cliente = (id: string, nombre: string): Cliente => ({ id, negocio_id: 'n-dev', nombre, rubro: null, whatsapp: null, correo: null, nit: null, direccion: null, regimen: null, notas: null, activo: true, creado: '' })
const pago = (id: string, cliente_id: string, fecha: string, monto: number, cobro_clave: string, extra: Partial<Pago> = {}): Pago => ({ id, cliente_id, cobro_clave, fecha, monto, cuenta: '', referencia: null, nota: null, recibo_numero: null, creado: fecha, forma: 'transferencia', destino: 'p:1', comprobantes: [], anticipo_id: null, registrado_por: null, proyecto_id: 'p-ana', ...extra })
const cobro = (clave: string, cliente_id: string, monto: number, estado: Cobro['estado'], vence: string): Cobro => ({ clave, cliente_id, proyecto_id: 'p-ana', tipo: 'mensualidad', concepto: `Mensualidad ${clave.slice(-7)}`, vence, monto, pagado: estado === 'pagado' ? monto : 0, saldo: estado === 'pagado' ? 0 : monto, estado, guardado: null })
const proyecto = (x: Partial<Proyecto>): Proyecto => ({ id: 'p-ana', cliente_id: 'ana perez', nombre: 'Página', descripcion: null, estado: 'en_curso', fecha_firma: null, fecha_entrega: null, inscripcion_total: 0, inscripcion_forma: null, mensualidad: 500, dia_cobro: 5, mensualidad_inicio: '2026-09-01', mensualidad_fin: null, creado: '', partes: [], ...x })

function ctx(x: Partial<Modelo> = {}, cobros: Cobro[] = []): Contexto {
  const m = {
    negocios: [{ id: 'n-dev', clave: 'dev', nombre: 'Dev Studio', descripcion: null, activo: true, orden: 1 }, { id: 'n-mus', clave: 'musica', nombre: 'Música', descripcion: null, activo: true, orden: 2 }],
    categorias: [{ id: 'c-int', nombre: 'Internet', tipo: 'gasto', clave: null, activo: true, orden: 1 }],
    clientes: [cliente('ana perez', 'Ana Pérez'), cliente('luis', 'Luis Gómez')],
    proyectos: [], pagos: [], gastos: [], gastosFijos: [], anticipos: [],
    ...x,
  } as unknown as Modelo
  return { m, cobros, hoy: '2026-12-04', neg: 'todos', destinos: [{ valor: 'p:1', nombre: 'Banco Industrial' }], ultimoDestino: '' }
}

const accion = (x: Partial<AccionCruda>): AccionCruda => ({ tipo: 'pago', cliente: '', cobro_clave: '', mes: '', monto: 0, fecha: '', forma: '', destino: '', nota: '', negocio_clave: '', categoria_id: '', descripcion: '', pago_id: '', nombre: '', whatsapp: '', correo: '', nit: '', dia_cobro: 0, ...x })

describe('lo que propone la asistente', () => {
  it('limpia acciones que vienen mal', () => {
    expect(leerAcciones([{ tipo: 'pago', monto: '500' }, { tipo: 'inventada' }, 3, null])).toEqual([accion({ monto: 500 })])
    expect(leerAcciones('nada')).toEqual([])
  })

  it('registra cada mes desde octubre en su mensualidad y no repite el pagado', () => {
    const cobros = [cobro('m:p-ana:2026-10', 'ana perez', 500, 'pagado', '2026-10-05'), cobro('m:p-ana:2026-11', 'ana perez', 500, 'vencido', '2026-11-05'), cobro('m:p-ana:2026-12', 'ana perez', 500, 'por_cobrar', '2026-12-05')]
    const c = ctx({ proyectos: [proyecto({})] }, cobros)
    const pasos = planear(['2026-10', '2026-11', '2026-12'].map((mes) => accion({ cliente: 'ana perez', mes, monto: 500, destino: 'p:1' })), c)
    expect(pasos[0].problema).toMatch(/ya está pagada/)
    expect(pasos[1]).toMatchObject({ tipo: 'pago', clave: 'm:p-ana:2026-11', fecha: '2026-11-05', problema: null })
    expect(pasos[2]).toMatchObject({ tipo: 'pago', clave: 'm:p-ana:2026-12', fecha: '2026-12-04', problema: null })
  })

  it('crea cliente y mensualidad primero y liga los pagos a la mensualidad nueva', () => {
    const pasos = planear([
      accion({ cliente: 'Carla Ruiz', mes: '2026-10', monto: 400 }),
      accion({ tipo: 'crear_trabajo', cliente: 'Carla Ruiz', monto: 400, mes: '2026-10', dia_cobro: 10 }),
      accion({ tipo: 'crear_cliente', nombre: 'Carla Ruiz', negocio_clave: 'musica' }),
      accion({ cliente: 'Carla Ruiz', mes: '2026-11', monto: 400 }),
    ], ctx())
    expect(pasos.map((p) => p.tipo)).toEqual(['crear_cliente', 'crear_trabajo', 'pago', 'pago'])
    expect(pasos[0]).toMatchObject({ clave: 'carla ruiz', negocio_id: 'n-mus', problema: null })
    expect(pasos[1]).toMatchObject({ cliente_id: 'carla ruiz', desde: '2026-10', dia: 10, problema: null })
    expect(pasos[2]).toMatchObject({ trabajo: 1, clave: null, fecha: '2026-10-10', problema: null, aviso: 'Sin decir dónde cayó el dinero.' })
    expect(pasos[3]).toMatchObject({ trabajo: 1, problema: null })
  })

  it('no deja pagar más de la mensualidad ni dos veces el mismo mes', () => {
    const c = ctx({ proyectos: [proyecto({})] }, [cobro('m:p-ana:2026-11', 'ana perez', 500, 'vencido', '2026-11-05')])
    const pasos = planear([accion({ cliente: 'Ana', mes: '2026-11', monto: 300 }), accion({ cliente: 'Ana', mes: '2026-11', monto: 300 })], c)
    expect(pasos[0].problema).toBeNull()
    expect(pasos[1].problema).toMatch(/pasan lo pendiente/)
  })

  it('no crea un cliente que ya existe ni otra mensualidad si ya tiene', () => {
    const pasos = planear([accion({ tipo: 'crear_cliente', nombre: 'Ana Perez' }), accion({ tipo: 'crear_trabajo', cliente: 'ana perez', monto: 500, mes: '2026-12' })], ctx({ proyectos: [proyecto({})] }))
    expect(pasos[0].problema).toMatch(/Ya existe/)
    expect(pasos[1].problema).toMatch(/ya tiene mensualidad/)
  })

  it('borra solo pagos que existen y una vez', () => {
    const c = ctx({ pagos: [pago('x1', 'ana perez', '2026-11-05', 500, 'm:p-ana:2026-11', { recibo_numero: 7 })] })
    const pasos = planear([accion({ tipo: 'borrar_pago', pago_id: 'x1', nota: 'doble' }), accion({ tipo: 'borrar_pago', pago_id: 'x1' }), accion({ tipo: 'borrar_pago', pago_id: 'nada' })], c)
    expect(pasos[0]).toMatchObject({ problema: null, monto: 500, aviso: 'doble' })
    expect(pasos[0].texto).toMatch(/recibo 7/)
    expect(pasos[1].problema).toMatch(/ya está en la lista/)
    expect(pasos[2].problema).toMatch(/No encontré/)
  })

  it('pide aclarar cuando el nombre es de varios', () => {
    const pasos = planear([accion({ cliente: 'Ana', monto: 100 })], ctx({ clientes: [cliente('ana perez', 'Ana Pérez'), cliente('ana lopez', 'Ana López')] }))
    expect(pasos[0].problema).toMatch(/Hay varios/)
  })

  it('resume lo que propuso', () => {
    const c = ctx({ proyectos: [proyecto({})] }, [cobro('m:p-ana:2026-11', 'ana perez', 500, 'vencido', '2026-11-05')])
    expect(resumenPlan(planear([accion({ cliente: 'ana perez', mes: '2026-11', monto: 500 })], c), 'hecho')).toBe('Propuse: 1 pago(s) por Q 500.00. Estado: ya se hizo.')
  })
})

describe('pagos dobles', () => {
  it('junta el mismo cobro pagado de más y pagos iguales con pocos días', () => {
    const cobros = [cobro('m:p-ana:2026-11', 'ana perez', 500, 'pagado', '2026-11-05')]
    const g = posiblesDobles([
      pago('a', 'ana perez', '2026-11-05', 500, 'm:p-ana:2026-11'),
      pago('b', 'ana perez', '2026-11-06', 500, 'm:p-ana:2026-11'),
      pago('c', 'luis', '2026-11-01', 200, 'x:1', { proyecto_id: null }),
      pago('d', 'luis', '2026-11-03', 200, 'x:2', { proyecto_id: null }),
      pago('e', 'luis', '2026-12-01', 200, 'x:3', { proyecto_id: null }),
      pago('f', 'ana perez', '2026-11-06', 500, 'a:1', { forma: 'anticipo' }),
    ], cobros)
    expect(g.map((x) => x.ids)).toEqual([['a', 'b'], ['c', 'd']])
    expect(g[0].motivo).toMatch(/mismo cobro/)
  })
})

describe('cuándo piensa con Sonnet', () => {
  it('lo pesado va a Sonnet y lo sencillo a Haiku', () => {
    expect(esFuerte('Revisa que no haya pagos dobles')).toBe(true)
    expect(esFuerte('desde octubre Ana me paga Q500 cada mes')).toBe(true)
    expect(esFuerte('crea el cliente Luis de Música')).toBe(true)
    expect(esFuerte('borra el pago de Luis del 3 de noviembre')).toBe(true)
    expect(esFuerte('me pagó Ana Q500')).toBe(false)
    expect(esFuerte('¿cuánto gané este mes?')).toBe(false)
    expect(esFuerte('Q500, el día 5', ['desde octubre me paga'])).toBe(true)
  })
})
