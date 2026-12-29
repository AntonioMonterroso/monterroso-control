import { Music, PenTool, Layers, Banknote, ReceiptText, BarChart3, FileText, Sparkles, Building, Building2, CalendarClock, ClipboardList, Landmark, Scale, UsersRound, Code2, CreditCard, FileSignature, FolderKanban, Globe, HandCoins, LayoutDashboard, Package, PiggyBank, Receipt, ShoppingBag, Tags, Target, Users, Wallet, MessageCircle } from 'lucide-react'
import type { ReactNode } from 'react'

export type Modo = 'todo' | 'dev' | 'musica' | 'diseno' | 'canela' | 'salario' | 'sa'
export type Enlace = { a: string; nombre: string; icono: ReactNode; fin?: boolean }
export type Grupo = { titulo: string; enlaces: Enlace[] }

function menuEstudio(k: 'dev' | 'musica' | 'diseno', trabajo: Enlace[]): Grupo[] {
  return [
    { titulo: 'El dinero', enlaces: [
      { a: `/${k}`, nombre: 'Resumen', icono: <LayoutDashboard aria-hidden />, fin: true },
      { a: `/${k}/cobros`, nombre: 'Lo que me deben', icono: <HandCoins aria-hidden /> },
      { a: `/${k}/pagos`, nombre: 'Pagos que recibí', icono: <ReceiptText aria-hidden /> },
      { a: `/${k}/gastos`, nombre: 'Gastos', icono: <Receipt aria-hidden /> },
      { a: `/${k}/presupuesto`, nombre: 'Presupuesto', icono: <Target aria-hidden /> },
    ] },
    { titulo: 'El trabajo', enlaces: trabajo },
  ]
}

export const MENUS: Record<Modo, Grupo[]> = {
  todo: [
    { titulo: 'Todo junto', enlaces: [
      { a: '/', nombre: 'Inicio', icono: <LayoutDashboard aria-hidden />, fin: true },
      { a: '/cobros', nombre: 'Lo que me deben', icono: <HandCoins aria-hidden /> },
      { a: '/pagos', nombre: 'Pagos que recibí', icono: <ReceiptText aria-hidden /> },
      { a: '/gastos', nombre: 'Gastos', icono: <Receipt aria-hidden /> },
      { a: '/presupuestos', nombre: 'Presupuestos', icono: <Target aria-hidden /> },
    ] },
    { titulo: 'Mi dinero', enlaces: [
      { a: '/cuentas', nombre: 'Dónde está mi dinero', icono: <Banknote aria-hidden /> },
      { a: '/saldo-a-favor', nombre: 'Saldo a favor', icono: <PiggyBank aria-hidden /> },
      { a: '/deudas', nombre: 'Deudas y tarjeta', icono: <CreditCard aria-hidden /> },
      { a: '/impuestos', nombre: 'Impuestos y facturas', icono: <Landmark aria-hidden /> },
      { a: '/reportes', nombre: 'Reportes', icono: <BarChart3 aria-hidden /> },
    ] },
  ],
  dev: menuEstudio('dev', [
    { a: '/clientes', nombre: 'Clientes', icono: <Users aria-hidden /> },
    { a: '/proyectos', nombre: 'Proyectos', icono: <FolderKanban aria-hidden /> },
    { a: '/contratos', nombre: 'Contratos', icono: <FileSignature aria-hidden /> },
    { a: '/documentos', nombre: 'Documentos', icono: <FileText aria-hidden /> },
    { a: '/desarrollo', nombre: 'Desarrollo', icono: <Code2 aria-hidden /> },
    { a: '/precios', nombre: 'Precios y tarifas', icono: <Tags aria-hidden /> },
    { a: '/asistente-web', nombre: 'Asistente de la página', icono: <MessageCircle aria-hidden /> },
  ]),
  musica: menuEstudio('musica', [
    { a: '/musica/clientes', nombre: 'Clientes', icono: <Users aria-hidden /> },
    { a: '/musica/proyectos', nombre: 'Proyectos', icono: <FolderKanban aria-hidden /> },
  ]),
  diseno: menuEstudio('diseno', [
    { a: '/diseno/clientes', nombre: 'Clientes', icono: <Users aria-hidden /> },
    { a: '/diseno/proyectos', nombre: 'Proyectos', icono: <FolderKanban aria-hidden /> },
  ]),
  canela: [
    { titulo: 'El dinero', enlaces: [
      { a: '/tienda', nombre: 'Resumen', icono: <LayoutDashboard aria-hidden />, fin: true },
      { a: '/tienda/pagos', nombre: 'Pagos de pedidos', icono: <HandCoins aria-hidden /> },
      { a: '/tienda/recibidos', nombre: 'Pagos que recibí', icono: <ReceiptText aria-hidden /> },
      { a: '/tienda/gastos', nombre: 'Gastos', icono: <Receipt aria-hidden /> },
      { a: '/tienda/presupuesto', nombre: 'Presupuesto', icono: <Target aria-hidden /> },
    ] },
    { titulo: 'La tienda', enlaces: [
      { a: '/tienda/pedidos', nombre: 'Pedidos', icono: <ShoppingBag aria-hidden /> },
      { a: '/tienda/productos', nombre: 'Productos', icono: <Package aria-hidden /> },
    ] },
  ],
  salario: [
    { titulo: 'El dinero', enlaces: [
      { a: '/salario', nombre: 'Resumen', icono: <LayoutDashboard aria-hidden />, fin: true },
      { a: '/salario/recibidos', nombre: 'Salario recibido', icono: <ReceiptText aria-hidden /> },
      { a: '/salario/gastos', nombre: 'Gastos', icono: <Receipt aria-hidden /> },
      { a: '/salario/presupuesto', nombre: 'Presupuesto', icono: <Target aria-hidden /> },
    ] },
  ],
  sa: [
    { titulo: 'El dinero', enlaces: [
      { a: '/sa', nombre: 'Resumen', icono: <LayoutDashboard aria-hidden />, fin: true },
      { a: '/sa/socios', nombre: 'Socios y capital', icono: <UsersRound aria-hidden /> },
      { a: '/sa/utilidades', nombre: 'Utilidades', icono: <PiggyBank aria-hidden /> },
      { a: '/sa/bancos', nombre: 'Bancos', icono: <Landmark aria-hidden /> },
      { a: '/sa/estados', nombre: 'Estados financieros', icono: <Scale aria-hidden /> },
    ] },
    { titulo: 'Los papeles', enlaces: [
      { a: '/sa/tramites', nombre: 'Trámites', icono: <ClipboardList aria-hidden /> },
      { a: '/sa/recordatorios', nombre: 'Recordatorios', icono: <CalendarClock aria-hidden /> },
    ] },
  ],
}

export const AJUSTES: Enlace[] = [
  { a: '/negocios', nombre: 'Negocios', icono: <Building2 aria-hidden /> },
  { a: '/categorias', nombre: 'Categorías', icono: <Tags aria-hidden /> },
  { a: '/marca', nombre: 'Mi marca', icono: <Sparkles aria-hidden /> },
  { a: '/mundo', nombre: 'Monterroso World', icono: <Globe aria-hidden /> },
]

export type Zona = 'todo' | 'sa' | 'aparte'

export const MODOS: { id: Modo; nombre: string; largo: string; que: string; zona: Zona; icono: ReactNode; a: string }[] = [
  { id: 'todo', nombre: 'Todo', largo: 'Todos los negocios', que: 'todos los negocios juntos', zona: 'todo', icono: <Layers aria-hidden />, a: '/' },
  { id: 'dev', nombre: 'Dev Studio', largo: 'Dev Studio', que: 'Páginas y sistemas', zona: 'sa', icono: <Code2 aria-hidden />, a: '/dev' },
  { id: 'musica', nombre: 'Música', largo: 'Música', que: 'Clientes de música', zona: 'sa', icono: <Music aria-hidden />, a: '/musica' },
  { id: 'diseno', nombre: 'Diseño', largo: 'Diseño', que: 'Clientes de diseño', zona: 'sa', icono: <PenTool aria-hidden />, a: '/diseno' },
  { id: 'sa', nombre: 'S.A. general', largo: 'Sociedad anónima', que: 'Socios y trámites', zona: 'sa', icono: <Building aria-hidden />, a: '/sa' },
  { id: 'canela', nombre: 'Hogar Canela', largo: 'Hogar Canela', que: 'Tienda en Shopify', zona: 'aparte', icono: <ShoppingBag aria-hidden />, a: '/tienda' },
  { id: 'salario', nombre: 'Salario', largo: 'Salario', que: 'Tu sueldo', zona: 'aparte', icono: <Wallet aria-hidden />, a: '/salario' },
]

export const ZONAS: { id: Zona; titulo: string }[] = [
  { id: 'todo', titulo: '' },
  { id: 'sa', titulo: 'De la S.A.' },
  { id: 'aparte', titulo: 'Aparte' },
]

const toca = (ruta: string, e: Enlace) => (e.fin ? ruta === e.a : ruta === e.a || ruta.startsWith(e.a + '/'))

function modosDeRuta(ruta: string): Modo[] {
  return (Object.keys(MENUS) as Modo[]).filter((m) => MENUS[m].some((g) => g.enlaces.some((e) => toca(ruta, e))))
}

export function dondeEstoy(ruta: string, preferido: Modo, dueno?: Modo | null): { modo: Modo | null; enlace: Enlace | null } {
  const det = ruta.match(/^\/(clientes|proyectos)\/./)
  if (det && dueno && dueno !== 'dev') {
    const e = MENUS[dueno].flatMap((g) => g.enlaces).find((x) => x.a === `/${dueno}/${det[1]}`)
    if (e) return { modo: dueno, enlace: e }
  }
  const ms = modosDeRuta(ruta)
  const modo = ms.includes(preferido) ? preferido : ms[0] ?? null
  if (modo) {
    const enlaces = MENUS[modo].flatMap((g) => g.enlaces)
    return { modo, enlace: enlaces.find((e) => toca(ruta, e)) ?? null }
  }
  return { modo: null, enlace: AJUSTES.find((e) => toca(ruta, e)) ?? null }
}
