import { describe, expect, it } from 'vitest'
import { generarCobros } from './cobros'
import { agujaGastos, canalesDe } from './consola'
import type { CobroGuardado, EstadoProyecto, Pago, Proyecto } from './tipos'

const HOY = '2027-01-15'
const HASTA = '2027-01-31'
const proy = (id: string, estado: EstadoProyecto, o: Partial<Proyecto> = {}): Proyecto => ({ id, cliente_id: 'ana', nombre: id, descripcion: null, estado, fecha_firma: null, fecha_entrega: null, inscripcion_total: 0, inscripcion_forma: null, mensualidad: 0, dia_cobro: null, mensualidad_inicio: null, mensualidad_fin: null, creado: '2027-01-01', partes: [], ...o })
const pago = (cobro_clave: string, monto: number) => ({ id: cobro_clave + monto, cobro_clave, cliente_id: 'ana', fecha: '2027-01-10', monto }) as unknown as Pago
const extra = (clave: string, monto: number, proyecto_id: string | null, saldado = false) => ({ id: clave, clave, tipo: 'extra', cliente_id: 'ana', proyecto_id, concepto: 'Hora de cabina', vence: '2027-01-20', monto, saldado }) as unknown as CobroGuardado
const ver = (p: Proyecto[], g: CobroGuardado[] = [], pagos: Pago[] = []) => canalesDe(p, generarCobros(p, g, pagos, HASTA, HOY), ['ana'], HASTA)

describe('la consola', () => {
  it('el fader sube con lo pagado de lo acordado, aunque lo demás venza después', () => {
    const [c] = ver([proy('sencillo', 'en_curso', { monto_unico: 3000, fecha_entrega: '2027-03-01' })], [], [pago('a:sencillo', 1500)])
    expect(c).toMatchObject({ pagado: 1500, acordado: 3000, falta: 1500, parte: 0.5, vencido: false })
    expect(c.siguiente?.clave).toBe('a:sencillo')
  })
  it('marca el canal con un cobro vencido', () => {
    expect(ver([proy('disco', 'en_curso', { monto_unico: 100, fecha_entrega: '2027-01-02' })])[0].vencido).toBe(true)
  })
  it('lo que se dio por saldado ya no cuenta como pendiente', () => {
    expect(ver([proy('tema', 'en_curso')], [extra('x:1', 400, 'tema', true)], [pago('x:1', 300)])[0]).toMatchObject({ pagado: 300, falta: 0, parte: 1 })
  })
  it('una propuesta sale sin cobros y no divide entre cero', () => {
    expect(ver([proy('idea', 'propuesta', { monto_unico: 900 })])[0]).toMatchObject({ acordado: 0, parte: 0, siguiente: null })
  })
  it('ordena por estado y guarda los cerrados que ya no deben nada', () => {
    const l = ver([proy('listo', 'entregado'), proy('viejo', 'cerrado'), proy('debe', 'cerrado', { monto_unico: 50 }), proy('idea', 'propuesta'), proy('vivo', 'en_curso')])
    expect(l.map((c) => c.id)).toEqual(['vivo', 'idea', 'listo', 'debe'])
  })
  it('no pierde un cobro sin proyecto', () => {
    expect(ver([], [extra('x:2', 250, null)])).toMatchObject([{ id: 'c:ana', nombre: 'Cobros sueltos', falta: 250 }])
  })
  it('no mezcla clientes de otro negocio', () => {
    expect(canalesDe([proy('otro', 'en_curso')], [], ['beto'], HASTA)).toEqual([])
  })
  it('la aguja de gastos no pasa del tope', () => {
    expect([agujaGastos(0, 0), agujaGastos(50, 200), agujaGastos(300, 200), agujaGastos(10, 0)]).toEqual([0, 0.25, 1, 1])
  })
})
