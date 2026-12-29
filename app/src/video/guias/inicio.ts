import { piezasPanel, TOMAS_PANEL } from '../resumen'
import type { Escena, GuiaVideo, Pieza } from '../tipos'

const chips = (todos: boolean): Pieza => ({ k: 'chips', g: 'chips', l: [{ t: 'Todos', on: todos }, { t: 'Monterroso Dev Studio' }, { t: 'Hogar Canela', on: !todos, g: 'canela' }, { t: 'Salario' }] })

const porNegocio: Pieza = {
  k: 'tabla',
  g: 'porNegocio',
  cab: ['Negocio', 'Ingresos', 'Gastos', 'Utilidad'],
  filas: [
    { c: ['Monterroso Dev Studio', 'Q 4,200.00', 'Q 1,350.00', 'Q 2,850.00'] },
    { c: ['Hogar Canela', 'Q 1,250.00', 'Q 925.50', 'Q 324.50'] },
    { c: ['Salario', 'Q 3,000.00', 'Q 1,000.00', 'Q 2,000.00'] },
  ],
  pie: ['Total', 'Q 8,450.00', 'Q 3,275.50', 'Q 5,174.50'],
}

const presupuesto: Pieza[] = [
  { k: 'subtitulo', g: 'presupuesto', t: 'Presupuesto del mes' },
  { k: 'tabla', g: 'barras', cab: ['Categoría', 'Real', 'Planeado'], filas: [{ c: ['Hosting y dominios', 'Q 450.00', 'Q 600.00'] }, { c: ['Publicidad', 'Q 800.00', 'Q 700.00'] }] },
]

const todo: Pieza[] = [
  { k: 'subtitulo', g: 'todo', t: 'Todo lo de Control' },
  { k: 'tabla', cab: ['Pantalla', 'Dato'], filas: [{ c: ['Lo que me deben', 'Q 1,050.00'], g: 'todoDeben' }, { c: ['Dónde está mi dinero', 'Q 6,300.00'] }, { c: ['Deudas y tarjeta', 'Q 2,400.00'] }] },
]

const avisos: Pieza[] = [
  { k: 'subtitulo', g: 'avisos', t: 'Para no olvidar' },
  { k: 'tabla', cab: ['Aviso', 'Detalle'], filas: [{ c: ['Dominio por renovar', 'vence en 6 días'], acc: [{ t: 'Ver', g: 'ver1' }] }, { c: ['Supabase sin uso', 'se pausa pronto'], acc: [{ t: 'Ver' }] }] },
]

const resumen = (todos = true): Escena => ({
  etiqueta: 'Noviembre 2026',
  titulo: 'Inicio',
  piezas: [chips(todos), piezasPanel()[0], ...(todos ? [porNegocio] : []), ...presupuesto],
})

const guia: GuiaVideo = {
  ruta: '/',
  menu: 'Inicio',
  caps: [
    {
      t: '1 · Cobra primero',
      e0: { etiqueta: 'En todas las pantallas', titulo: 'Inicio', piezas: [{ k: 'botones', l: [{ t: 'Te deben · Q 1,050.00', g: 'barra' }] }, piezasPanel()[0]] },
      tomas: [
        { t: 'La barra negra de arriba dice cuánto te deben este mes. Sale en todas las pantallas.', en: 'barra', ms: 4200 },
        { t: 'Tócala y se abre «Cobra primero», con lo más urgente arriba.', en: 'barra', clic: true, luego: { piezas: [{ k: 'subtitulo', g: 'primero', t: 'Cobra primero' }, { k: 'tabla', g: 'urgentes', cab: ['Cliente', 'Vence', 'Falta'], filas: [{ c: ['Panadería La Espiga', 'venció 06 nov 2026', 'Q 700.00'], acc: [{ t: 'Registrar pago', g: 'pagarUno' }] }, { c: ['Taller El Pistón', 'vence 28 nov 2026', 'Q 350.00'], acc: [{ t: 'Registrar pago' }] }] }, { k: 'botones', l: [{ t: 'Ver todo lo que me deben', g: 'todo' }] }] } },
        { t: 'Toca «Registrar pago» en el cobro que ya te pagaron; se abre la ventana de siempre.', en: 'pagarUno' },
        { t: 'O toca «Ver todo lo que me deben» para la lista completa.', en: 'todo' },
      ],
    },
    {
      t: '2 · La ciudad de tus empresas',
      e0: { etiqueta: 'Noviembre 2026', titulo: 'Inicio', acciones: [{ t: 'Esconder ciudad', g: 'esconder' }], piezas: [{ k: 'cifras', g: 'ciudad', l: [{ et: 'Dev Studio', v: 'Q 4,200.00', sub: 'faro rojo: un cobro vencido', g: 'edificio' }, { et: 'S.A.', v: '2 de 5', sub: 'trámites hechos' }, { et: 'Hogar Canela', v: 'Q 800.00', sub: 'pedidos del mes' }] }] },
      tomas: [
        { t: 'Cada negocio tiene su edificio, con lo que entró en el mes.', en: 'ciudad', ms: 3800 },
        { t: 'Las ventanas encendidas son lo que ya te pagaron de lo que toca cobrar. El faro rojo avisa de un cobro vencido.', en: 'edificio', ms: 5200 },
        { t: 'Toca un edificio para ver solo ese negocio.', en: 'edificio', clic: true, luego: { piezas: [{ k: 'botones', l: [{ t: 'Toda la ciudad', g: 'toda' }, { t: 'Abrir resumen', g: 'abrir' }] }, piezasPanel()[0]] } },
        { t: '«Toda la ciudad» regresa; «Abrir resumen» entra al resumen de ese negocio.', en: 'toda' },
        { t: 'Si no la quieres ver, toca «Esconder ciudad». Se queda así hasta que toques «Ver ciudad».', en: 'esconder', ms: 4600 },
      ],
    },
    {
      t: '3 · Cuánto te queda, qué cobrar y qué pagar',
      e0: { etiqueta: 'Noviembre 2026', titulo: 'Inicio', piezas: piezasPanel() },
      tomas: [...TOMAS_PANEL],
    },
    {
      t: '4 · Ver un negocio y el presupuesto',
      e0: resumen(),
      tomas: [
        { t: 'La tabla «Por negocio» compara ingresos, gastos y utilidad de cada negocio cuando está elegido «Todos».', en: 'porNegocio' },
        { t: 'Toca el nombre de un negocio para ver solo sus números.', en: 'canela', clic: true, luego: resumen(false) },
        { t: 'Con un negocio elegido, la tabla «Por negocio» se esconde y los números son solo de ese negocio.', en: 'panel' },
        { t: 'En «Presupuesto del mes» cada barra muestra lo real contra lo planeado de cada categoría.', en: 'presupuesto' },
      ],
    },
    {
      t: '5 · Avisos y todo lo demás',
      e0: { etiqueta: 'Noviembre 2026', titulo: 'Inicio', piezas: [...avisos, ...todo] },
      tomas: [
        { t: 'Si aparece «Para no olvidar», toca «Ver» en cada aviso para ir a donde se arregla.', en: 'ver1' },
        { t: '«Todo lo de Control» tiene todas las pantallas del menú, con su dato del momento.', en: 'todo', ms: 4200 },
        { t: 'Toca una para abrirla.', en: 'todoDeben' },
      ],
    },
    {
      t: '6 · Pagos que recibí',
      e0: { etiqueta: 'Noviembre 2026', titulo: 'Inicio', piezas: [{ k: 'subtitulo', g: 'ultimos', t: 'Pagos que recibí' }, { k: 'botones', l: [{ t: 'Ver todos', g: 'verTodos' }] }, { k: 'tabla', g: 'listaPagos', cab: ['Cliente', 'Detalle', 'Monto'], filas: [{ c: ['Panadería La Espiga', 'Mensualidad · 06 nov 2026 · transferencia', 'Q 700.00'], g: 'pago1' }, { c: ['Hogar Canela', 'Pedido #1024 · 18 nov 2026 · efectivo', 'Q 200.00'] }] }] },
      tomas: [
        { t: '«Pagos que recibí» muestra los últimos cinco pagos, con su fecha y forma de pago.', en: 'listaPagos', ms: 4200 },
        { t: 'Toca el nombre del cliente para abrir su ficha.', en: 'pago1' },
        { t: '«Ver todos» abre «Pagos que recibí» con todo el historial.', en: 'verTodos' },
      ],
    },
    {
      t: '7 · Cambiar de negocio en el menú',
      e0: { etiqueta: 'Menú', titulo: 'Qué negocio trabajar', piezas: [{ k: 'chips', g: 'modos', l: [{ t: 'Dev Studio', on: true, g: 'modoDev' }, { t: 'Canela', g: 'modoCanela' }, { t: 'Salario' }, { t: 'S.A.' }] }] },
      tomas: [
        { t: 'Arriba del menú están los cuatro negocios en cuadros; cada uno muestra un dato corto, como clientes y lo que te deben.', en: 'modos', ms: 4200 },
        { t: 'El negocio elegido se ve relleno, para que sepas dónde estás.', en: 'modoDev' },
        { t: 'Toca otro cuadro, o muévete con las flechas y Enter, para cambiar el menú a ese negocio.', en: 'modoCanela', clic: true },
      ],
    },
  ],
}

export default guia
