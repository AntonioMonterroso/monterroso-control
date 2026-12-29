import type { Capitulo, Escena, Pieza, Toma } from './tipos'

export const piezasPanel = (): Pieza[] => [
  { k: 'cifras', g: 'panel', l: [
    { et: 'Te queda', v: 'Q 2,850.00', sub: 'entró menos gastos', g: 'queda' },
    { et: 'Por cobrar', v: 'Q 1,050.00', sub: '1 vencido', g: 'porCobrar' },
    { et: 'Por pagar', v: 'Q 520.00', sub: 'gastos fijos y cuotas', g: 'porPagar' },
  ] },
  { k: 'tabla', cab: ['Por cobrar', 'Vence', 'Falta'], filas: [{ c: ['Panadería La Espiga', 'venció 06 nov 2026', 'Q 700.00'], acc: [{ t: 'Registrar pago', g: 'pagarUno' }] }] },
  { k: 'tabla', cab: ['Por pagar', 'Toca', 'Monto'], filas: [{ c: ['Internet', '25 nov 2026', 'Q 120.00'], acc: [{ t: 'Ya lo pagué', g: 'yaPague' }] }, { c: ['Computadora a cuotas', '30 nov 2026', 'Q 400.00'], acc: [{ t: 'Pagar cuota', g: 'cuota' }] }] },
]

export const TOMAS_PANEL: Toma[] = [
  { t: 'El panel responde tres cosas: cuánto te queda, qué cobrar y qué pagar.', en: 'panel', ms: 4600 },
  { t: 'En «Por cobrar», toca «Registrar pago» en el que ya te pagaron.', en: 'pagarUno' },
  { t: 'En «Por pagar», toca «Ya lo pagué» y el gasto fijo queda anotado. Se puede deshacer.', en: 'yaPague', ms: 4200 },
  { t: 'Si es una cuota, «Pagar cuota» te lleva a la deuda.', en: 'cuota' },
]

export function capsResumen(nombre: string, que: string, arriba: 'edificio' | 'estudio' = 'edificio'): Capitulo[] {
  const panel: Pieza[] = piezasPanel()
  const tareas: Pieza[] = [
    { k: 'subtitulo', g: 'tareas', t: 'Lo que toca hacer' },
    { k: 'tabla', g: 'listaTareas', cab: ['Pendiente', 'Detalle'], filas: [{ c: ['Sin presupuesto para noviembre', 'pon cuánto piensas ganar y gastar'], acc: [{ t: 'Ponerlo', g: 'ponerlo' }] }] },
    { k: 'subtitulo', t: `Todo lo de ${nombre}` },
    { k: 'tabla', g: 'todo', cab: ['Pantalla', 'Dato'], filas: [{ c: ['Lo que me deben', 'Q 1,050.00'], g: 'todoDeben' }, { c: ['Gastos', 'Q 1,350.00'] }, { c: ['Presupuesto', 'sin poner'] }] },
  ]
  const mes: Pieza[] = [
    { k: 'subtitulo', g: 'movs', t: 'Últimos movimientos' },
    { k: 'tabla', cab: ['', 'Detalle', 'Monto'], filas: [{ c: ['+', 'Panadería La Espiga · 26 nov 2026', 'Q 700.00'] }, { c: ['−', 'Internet · 25 nov 2026', '− Q 120.00'] }] },
    { k: 'subtitulo', g: 'comoVa', t: 'Cómo va el mes' },
    { k: 'texto', g: 'barras', t: 'Entró Q 4,200.00 de Q 5,000.00 que planeaste · Gastó Q 1,350.00 de Q 2,000.00 que planeaste' },
  ]
  const e = (piezas: Pieza[]): Escena => ({ etiqueta: 'Resumen · Noviembre 2026', titulo: nombre, acciones: [{ t: 'Mes anterior', g: 'mesAntes' }, { t: `Esconder ${arriba}`, g: 'esconder' }], piezas: [{ k: 'texto', t: que }, ...piezas] })
  return [
    {
      t: '1 · Cuánto te queda, qué cobrar y qué pagar',
      e0: e(panel),
      tomas: [
        { t: `Este es el Resumen de ${nombre}: todo lo del mes en una sola pantalla.`, ms: 3800 },
        ...TOMAS_PANEL,
        { t: 'Con las flechas del mes ves el Resumen de otro mes.', en: 'mesAntes' },
        { t: `Arriba está el ${arriba} del negocio. «Esconder ${arriba}» lo quita y «Ver ${arriba}» lo regresa.`, en: 'esconder', ms: 4200 },
      ],
    },
    {
      t: '2 · Lo que toca hacer y todo lo demás',
      e0: e(tareas),
      tomas: [
        { t: '«Lo que toca hacer» junta lo que falta poner o revisar.', en: 'tareas', ms: 4200 },
        { t: 'Cada pendiente tiene su botón para ir a resolverlo.', en: 'ponerlo' },
        { t: 'Debajo está todo lo del menú, con su dato del momento.', en: 'todo', ms: 4200 },
        { t: 'Toca una pantalla para abrirla.', en: 'todoDeben' },
      ],
    },
    {
      t: '3 · Cómo va el mes',
      e0: e(mes),
      tomas: [
        { t: '«Últimos movimientos» muestra lo último que entró (+) y salió (−).', en: 'movs', ms: 4200 },
        { t: '«Cómo va el mes» compara lo que entró y gastaste con lo que planeaste en el presupuesto.', en: 'barras', ms: 4600 },
      ],
    },
  ]
}
