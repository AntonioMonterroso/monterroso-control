import { buscarClientes, leerPropuesta, normalizar, type NegocioAsistente } from './asistente'
import { pendientes, type Cobro } from './cobros'
import { aCentavos, deCentavos, quetzales } from './dinero'
import { fechaCorta, nombreMes, partes } from './fechas'
import type { Modelo } from './modelo'
import { FORMAS, nombreForma } from './pagosDestino'
import type { Pago } from './tipos'
import { clientKey } from './world'

export type TipoAccion = 'pago' | 'gasto' | 'borrar_pago' | 'crear_cliente' | 'crear_trabajo'

export interface AccionCruda {
  tipo: TipoAccion
  cliente: string
  cobro_clave: string
  mes: string
  monto: number
  fecha: string
  forma: string
  destino: string
  nota: string
  negocio_clave: string
  categoria_id: string
  descripcion: string
  pago_id: string
  nombre: string
  whatsapp: string
  correo: string
  nit: string
  dia_cobro: number
}

interface Base { n: number; texto: string; monto: number | null; problema: string | null; aviso: string | null }

export type Paso =
  | (Base & { tipo: 'crear_cliente'; clave: string; nombre: string; negocio_id: string; whatsapp: string; correo: string; nit: string; notas: string })
  | (Base & { tipo: 'crear_trabajo'; cliente_id: string; clienteNombre: string; nombre: string; mensualidad: number; desde: string; dia: number })
  | (Base & { tipo: 'pago'; cliente_id: string; clienteNombre: string; clave: string | null; trabajo: number | null; mes: string; fecha: string; forma: string; destino: string; nota: string; concepto: string })
  | (Base & { tipo: 'gasto'; fecha: string; forma: string; destino: string; negocio_id: string; categoria_id: string; descripcion: string; cliente_id: string })
  | (Base & { tipo: 'borrar_pago'; pago: Pago | null })

export interface Contexto { m: Modelo; cobros: Cobro[]; hoy: string; neg: NegocioAsistente; destinos: { valor: string; nombre: string }[]; ultimoDestino: string }

const TIPOS = new Set<TipoAccion>(['pago', 'gasto', 'borrar_pago', 'crear_cliente', 'crear_trabajo'])
const ORDEN: Record<TipoAccion, number> = { crear_cliente: 0, crear_trabajo: 1, pago: 2, gasto: 2, borrar_pago: 2 }
const FECHA = /^\d{4}-\d{2}-\d{2}$/
const MES = /^\d{4}-(0[1-9]|1[0-2])$/
const FORMAS_OK = new Set<string>(FORMAS.map((f) => f.valor))
const txt = (x: unknown, max = 300) => (typeof x === 'string' ? x.trim().slice(0, max) : '')
const num = (x: unknown) => { const n = typeof x === 'number' ? x : Number(String(x ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : 0 }

export function leerAcciones(x: unknown): AccionCruda[] {
  if (!Array.isArray(x)) return []
  return x.slice(0, 40).flatMap((a): AccionCruda[] => {
    if (!a || typeof a !== 'object') return []
    const o = a as Record<string, unknown>
    if (!TIPOS.has(o.tipo as TipoAccion)) return []
    return [{
      tipo: o.tipo as TipoAccion, cliente: txt(o.cliente, 200), cobro_clave: txt(o.cobro_clave, 120), mes: txt(o.mes, 7), monto: num(o.monto), fecha: txt(o.fecha, 10), forma: txt(o.forma, 20),
      destino: txt(o.destino, 60), nota: txt(o.nota, 300), negocio_clave: txt(o.negocio_clave, 20), categoria_id: txt(o.categoria_id, 80), descripcion: txt(o.descripcion, 300), pago_id: txt(o.pago_id, 80),
      nombre: txt(o.nombre, 200), whatsapp: txt(o.whatsapp, 30), correo: txt(o.correo, 120), nit: txt(o.nit, 30), dia_cobro: Math.round(num(o.dia_cobro)),
    }]
  })
}

const nombreDeMes = (mes: string) => { const [a, m] = partes(`${mes}-01`); return nombreMes(a, m).toLowerCase() }

export function planear(acciones: AccionCruda[], c: Contexto): Paso[] {
  const { m, cobros, hoy, neg } = c
  const ordenadas = acciones.map((a, i) => ({ a, i })).sort((x, y) => ORDEN[x.a.tipo] - ORDEN[y.a.tipo] || x.i - y.i).map((x) => x.a)
  const pasos: Paso[] = []
  const activos = m.clientes.filter((x) => !x.archivado)
  const negocioPorClave = (k: string) => m.negocios.find((n) => n.clave === k && n.activo)
  const negocioDefecto = () => negocioPorClave(neg === 'todos' ? 'dev' : neg) ?? negocioPorClave('dev') ?? m.negocios[0]
  const nuevos = new Map<string, string>()
  const destinoValido = (d: string) => c.destinos.some((x) => x.valor === d)

  const cliente = (ref: string): { id: string; nombre: string } | { problema: string } => {
    const r = ref.trim()
    if (!r) return { problema: 'Falta decir de qué cliente es.' }
    const exacto = activos.find((x) => x.id === r)
    if (exacto) return { id: exacto.id, nombre: exacto.nombre }
    const k = clientKey(r)
    if (nuevos.has(k)) return { id: k, nombre: nuevos.get(k) ?? r }
    const l = buscarClientes(r, activos)
    if (l.length === 1) return { id: l[0].id, nombre: l[0].nombre }
    if (l.length > 1) return { problema: `Hay varios «${r}»: ${l.slice(0, 5).map((x) => x.nombre).join(', ')}. Dime cuál.` }
    return { problema: `No encontré a «${r}» entre tus clientes.` }
  }

  const usado = new Map<string, number>()
  const borrados = new Set<string>()

  for (const a of ordenadas) {
    const n = pasos.length
    if (a.tipo === 'crear_cliente') {
      const nombre = a.nombre || a.cliente
      const clave = clientKey(nombre)
      const negocio = negocioPorClave(a.negocio_clave) ?? negocioDefecto()
      const existe = activos.find((x) => x.id === clave || x.aka?.includes(clave)) ?? m.clientes.find((x) => x.id === clave)
      const problema = !nombre ? 'Falta el nombre del cliente.' : existe ? `Ya existe «${existe.nombre}».` : nuevos.has(clave) ? 'Este cliente ya está en la lista.' : !negocio ? 'Falta el negocio.' : null
      if (!problema) nuevos.set(clave, nombre)
      const whatsapp = a.whatsapp.replace(/\D/g, '').slice(0, 15)
      pasos.push({ n, tipo: 'crear_cliente', clave, nombre, negocio_id: negocio?.id ?? '', whatsapp, correo: a.correo, nit: a.nit, notas: a.nota, monto: null, problema, aviso: null, texto: `Crear el cliente «${nombre || 'sin nombre'}» en ${negocio?.nombre ?? 'sin negocio'}` })
      continue
    }
    if (a.tipo === 'crear_trabajo') {
      const cl = cliente(a.cliente)
      const mensualidad = Math.round(a.monto * 100) / 100
      const desde = MES.test(a.mes) ? a.mes : ''
      const dia = a.dia_cobro >= 1 && a.dia_cobro <= 28 ? a.dia_cobro : 1
      const nombre = a.nombre || 'Mensualidad'
      const yaTiene = 'id' in cl ? m.proyectos.find((p) => p.cliente_id === cl.id && p.mensualidad > 0 && p.estado !== 'cerrado' && p.estado !== 'propuesta' && (!p.mensualidad_fin || !desde || p.mensualidad_fin.slice(0, 7) >= desde)) : undefined
      const problema = 'problema' in cl ? cl.problema : mensualidad <= 0 ? 'Falta de cuánto es la mensualidad.' : !desde ? 'Falta desde qué mes cobra.' : yaTiene ? `${cl.nombre} ya tiene mensualidad en «${yaTiene.nombre}»: los pagos van a esa.` : null
      pasos.push({ n, tipo: 'crear_trabajo', cliente_id: 'id' in cl ? cl.id : '', clienteNombre: 'id' in cl ? cl.nombre : a.cliente, nombre, mensualidad, desde, dia, monto: mensualidad, problema, aviso: null, texto: `Poner a ${'id' in cl ? cl.nombre : a.cliente || 'un cliente'} una mensualidad de ${quetzales(mensualidad)} desde ${desde ? nombreDeMes(desde) : '—'}, cada día ${dia}` })
      continue
    }
    if (a.tipo === 'borrar_pago') {
      const p = m.pagos.find((x) => x.id === a.pago_id) ?? null
      const quien = p ? m.clientes.find((x) => x.id === p.cliente_id)?.nombre ?? 'Sin cliente' : ''
      const concepto = p ? cobros.find((x) => x.clave === p.cobro_clave)?.concepto ?? 'Pago' : ''
      const problema = !p ? 'No encontré ese pago; puede que ya no exista.' : borrados.has(p.id) ? 'Ese pago ya está en la lista para borrar.' : null
      if (p) borrados.add(p.id)
      pasos.push({ n, tipo: 'borrar_pago', pago: p, monto: p?.monto ?? null, problema, aviso: a.nota || null, texto: p ? `Borrar el pago de ${quien} del ${fechaCorta(p.fecha)} · ${concepto}${p.recibo_numero ? ` · recibo ${p.recibo_numero}` : ''}` : 'Borrar un pago' })
      continue
    }
    if (a.tipo === 'gasto') {
      const l = leerPropuesta({ tipo: 'gasto', cliente_dicho: '', cliente_id: '', cobro_clave: '', monto: a.monto, fecha: a.fecha, forma: a.forma, destino: a.destino, negocio_clave: a.negocio_clave, categoria_id: a.categoria_id, descripcion: a.descripcion, nota: a.nota }, m, cobros, neg, hoy)
      if (l.tipo !== 'gasto') { pasos.push({ n, tipo: 'gasto', fecha: hoy, forma: 'transferencia', destino: '', negocio_id: '', categoria_id: '', descripcion: a.descripcion, cliente_id: '', monto: a.monto || null, problema: l.tipo === 'error' ? l.texto : 'No se entendió el gasto.', aviso: null, texto: `Gasto: ${a.descripcion || 'sin descripción'}` }); continue }
      const negocio = m.negocios.find((x) => x.id === l.negocio_id)?.nombre ?? ''
      const destino = destinoValido(l.destino) ? l.destino : ''
      pasos.push({ n, tipo: 'gasto', fecha: l.fecha, forma: l.forma, destino, negocio_id: l.negocio_id, categoria_id: l.categoria_id, descripcion: l.descripcion, cliente_id: '', monto: l.monto, problema: l.problema, aviso: destino ? null : 'Sin decir de dónde salió el dinero.', texto: `Gasto «${l.descripcion || 'sin descripción'}» del ${fechaCorta(l.fecha)} · ${negocio}` })
      continue
    }
    const cl = cliente(a.cliente)
    const monto = Math.round(a.monto * 100) / 100
    const mes = MES.test(a.mes) ? a.mes : ''
    const forma = FORMAS_OK.has(a.forma) ? a.forma : 'transferencia'
    const destino = destinoValido(a.destino) ? a.destino : destinoValido(c.ultimoDestino) ? c.ultimoDestino : ''
    let clave: string | null = null
    let trabajo: number | null = null
    let concepto = ''
    let saldo = 0
    let vence: string | null = null
    let problema: string | null = 'problema' in cl ? cl.problema : monto <= 0 ? 'Falta el monto.' : null
    if (!problema && 'id' in cl) {
      const suyos = cobros.filter((x) => x.cliente_id === cl.id && x.tipo !== 'salario')
      const pend = pendientes(suyos)
      const elegido = pend.find((x) => x.clave === a.cobro_clave) ?? (mes ? pend.find((x) => x.tipo === 'mensualidad' && x.clave.endsWith(`:${mes}`)) : undefined)
      const nuevoTrabajo = pasos.find((p): p is Extract<Paso, { tipo: 'crear_trabajo' }> => p.tipo === 'crear_trabajo' && p.cliente_id === cl.id && !p.problema)
      if (elegido) { clave = elegido.clave; concepto = elegido.concepto; saldo = elegido.saldo; vence = elegido.vence }
      else if (mes && nuevoTrabajo && mes >= nuevoTrabajo.desde) { trabajo = nuevoTrabajo.n; concepto = `Mensualidad de ${nombreDeMes(mes)}`; saldo = nuevoTrabajo.mensualidad; vence = `${mes}-${String(nuevoTrabajo.dia).padStart(2, '0')}` }
      else if (mes) {
        const pagada = suyos.find((x) => x.tipo === 'mensualidad' && x.clave.endsWith(`:${mes}`))
        problema = pagada ? `La mensualidad de ${nombreDeMes(mes)} de ${cl.nombre} ya está pagada: sería un pago doble.` : `${cl.nombre} no tiene mensualidad en ${nombreDeMes(mes)}. Primero hay que ponerle su mensualidad.`
      } else if (pend.length) {
        const c0 = pend.find((x) => x.estado === 'vencido') ?? pend[0]
        clave = c0.clave; concepto = c0.concepto; saldo = c0.saldo; vence = c0.vence
      } else problema = `${cl.nombre} no debe nada. Si te pagó por adelantado, regístralo como anticipo en su ficha.`
    }
    const llave = clave ?? (trabajo != null ? `t${trabajo}:${mes}` : '')
    if (!problema && llave) {
      const ya = usado.get(llave) ?? 0
      if (aCentavos(monto) + ya > aCentavos(saldo)) problema = ya ? `Dos pagos al mismo cobro pasan lo pendiente (${quetzales(saldo)}).` : `El monto pasa lo pendiente de «${concepto}» (${quetzales(saldo)}).`
      else usado.set(llave, ya + aCentavos(monto))
    }
    const fecha = FECHA.test(a.fecha) && a.fecha <= hoy ? a.fecha : vence && vence <= hoy ? vence : hoy
    pasos.push({
      n, tipo: 'pago', cliente_id: 'id' in cl ? cl.id : '', clienteNombre: 'id' in cl ? cl.nombre : a.cliente, clave, trabajo, mes, fecha, forma, destino, nota: a.nota, concepto, monto, problema,
      aviso: !problema && !destino ? 'Sin decir dónde cayó el dinero.' : null,
      texto: `${'id' in cl ? cl.nombre : a.cliente || 'Cliente sin nombre'}${concepto ? ` · ${concepto}` : ''} · ${fechaCorta(fecha)} · ${nombreForma(forma)}`,
    })
  }
  return pasos
}

export function totalDe(pasos: Paso[], tipo: Paso['tipo']): number {
  return deCentavos(pasos.filter((p) => p.tipo === tipo && p.monto != null).reduce((s, p) => s + aCentavos(p.monto ?? 0), 0))
}

export interface GrupoDoble { ids: string[]; motivo: string }

export function posiblesDobles(pagos: Pago[], cobros: Cobro[]): GrupoDoble[] {
  const lista = pagos.filter((p) => p.forma !== 'anticipo')
  const padre = new Map<string, string>()
  const raiz = (x: string): string => { const p = padre.get(x) ?? x; if (p === x) return x; const r = raiz(p); padre.set(x, r); return r }
  const unir = (a: string, b: string) => { const ra = raiz(a); const rb = raiz(b); if (ra !== rb) padre.set(ra, rb) }
  const motivos = new Map<string, Set<string>>()
  const marcar = (a: string, b: string, motivo: string) => { unir(a, b); for (const x of [a, b]) motivos.set(x, new Set([...(motivos.get(x) ?? []), motivo])) }
  const dias = (a: string, b: string) => Math.abs((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86400000)
  const porCliente = new Map<string, Pago[]>()
  for (const p of lista) if (p.cliente_id) porCliente.set(p.cliente_id, [...(porCliente.get(p.cliente_id) ?? []), p])
  for (const l of porCliente.values()) {
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i]
      const b = l[j]
      if (aCentavos(a.monto) !== aCentavos(b.monto)) continue
      if (a.cobro_clave === b.cobro_clave) marcar(a.id, b.id, 'mismo cobro pagado dos veces con el mismo monto')
      else if (dias(a.fecha, b.fecha) <= 5) marcar(a.id, b.id, 'mismo cliente y monto con pocos días de diferencia')
    }
  }
  const porCobro = new Map<string, Pago[]>()
  for (const p of lista) porCobro.set(p.cobro_clave, [...(porCobro.get(p.cobro_clave) ?? []), p])
  for (const [clave, l] of porCobro) {
    if (l.length < 2) continue
    const c = cobros.find((x) => x.clave === clave)
    if (!c) continue
    const total = l.reduce((s, p) => s + aCentavos(p.monto), 0)
    if (total > aCentavos(c.monto)) for (let i = 1; i < l.length; i++) marcar(l[0].id, l[i].id, `pagado de más: ${quetzales(deCentavos(total))} a un cobro de ${quetzales(c.monto)}`)
  }
  const grupos = new Map<string, string[]>()
  for (const id of motivos.keys()) { const r = raiz(id); grupos.set(r, [...(grupos.get(r) ?? []), id]) }
  return [...grupos.values()].map((ids) => ({ ids: ids.sort((a, b) => (lista.find((p) => p.id === a)?.fecha ?? '').localeCompare(lista.find((p) => p.id === b)?.fecha ?? '')), motivo: [...new Set(ids.flatMap((id) => [...(motivos.get(id) ?? [])]))].join('; ') }))
}

const FUERTE = /\b(doble|dobles|repetid|duplic|borra|borrar|borres|elimin|quita|quitar|desde|cada mes|meses|todos los|todas las|cliente nuevo|nuevo cliente|crea|crear|creame|agrega|agregar|registra todos|varios|varias|revisa|revisar|verifica|verificar|compara|mensualidad nueva|ponle|cambia)\b/

export function esFuerte(texto: string, anteriores: string[] = []): boolean {
  const pesa = (t: string) => t.length > 220 || FUERTE.test(normalizar(t))
  return pesa(texto) || anteriores.slice(-3).some(pesa)
}

export function resumenPlan(pasos: Paso[], estado: 'pendiente' | 'hecho' | 'cancelado' | 'deshecho'): string {
  const cuenta = (t: Paso['tipo']) => pasos.filter((p) => p.tipo === t).length
  const partesL = [
    cuenta('crear_cliente') && `${cuenta('crear_cliente')} cliente(s) nuevo(s)`,
    cuenta('crear_trabajo') && `${cuenta('crear_trabajo')} mensualidad(es) nueva(s)`,
    cuenta('pago') && `${cuenta('pago')} pago(s) por ${quetzales(totalDe(pasos, 'pago'))}`,
    cuenta('gasto') && `${cuenta('gasto')} gasto(s) por ${quetzales(totalDe(pasos, 'gasto'))}`,
    cuenta('borrar_pago') && `borrar ${cuenta('borrar_pago')} pago(s)`,
  ].filter(Boolean)
  const que = estado === 'hecho' ? 'ya se hizo' : estado === 'cancelado' ? 'se canceló' : estado === 'deshecho' ? 'se deshizo' : 'falta que lo confirme'
  return `Propuse: ${partesL.join(', ') || 'nada'}. Estado: ${que}.`
}

export function contextoTrabajos(m: Modelo, cobros: Cobro[]): string {
  const l: string[] = ['Mensualidades de cada cliente (cliente_id | trabajo | monto | desde | día de cobro | meses ya pagados | meses pendientes):']
  const lista = m.proyectos.filter((p) => p.mensualidad > 0 && p.mensualidad_inicio && p.estado !== 'propuesta')
  for (const p of lista) {
    const suyos = cobros.filter((c) => c.proyecto_id === p.id && c.tipo === 'mensualidad')
    const mes = (c: Cobro) => c.clave.slice(-7)
    const pagados = suyos.filter((c) => c.estado === 'pagado' || c.estado === 'saldado').map(mes).slice(-12)
    const pend = suyos.filter((c) => c.estado === 'por_cobrar' || c.estado === 'vencido').map((c) => `${mes(c)} (${c.saldo.toFixed(2)})`).slice(0, 12)
    l.push(`- ${p.cliente_id} | ${p.nombre} | ${p.mensualidad.toFixed(2)} | ${p.mensualidad_inicio?.slice(0, 7)}${p.mensualidad_fin ? ` a ${p.mensualidad_fin.slice(0, 7)}` : ''} | ${p.dia_cobro ?? '—'} | ${pagados.join(', ') || 'ninguno'} | ${pend.join(', ') || 'ninguno'}`)
  }
  if (!lista.length) l.push('- ninguna')
  return l.join('\n')
}

export function contextoPagos(m: Modelo, cobros: Cobro[], hoy: string): string {
  const desde = `${Number(hoy.slice(0, 4)) - 1}${hoy.slice(4, 10)}`
  const nombre = (id: string | null) => m.clientes.find((c) => c.id === id)?.nombre ?? (id || 'Sin cliente')
  const concepto = (clave: string) => cobros.find((c) => c.clave === clave)?.concepto ?? clave
  const lista = m.pagos.filter((p) => p.fecha >= desde).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado)).slice(0, 300)
  const l: string[] = [`Pagos recibidos del último año, del más nuevo al más viejo (pago_id | fecha | cliente | monto | concepto | forma | recibo | comprobantes | registrado):`]
  for (const p of lista) l.push(`- ${p.id} | ${p.fecha} | ${nombre(p.cliente_id)} | ${p.monto.toFixed(2)} | ${concepto(p.cobro_clave)} | ${p.forma ?? 'sin forma'} | ${p.recibo_numero ?? '—'} | ${p.comprobantes.length} | ${p.creado.slice(0, 10)}`)
  if (!lista.length) l.push('- ninguno')
  const dobles = posiblesDobles(m.pagos, cobros)
  l.push('Posibles pagos dobles que detectó el sistema (pago_ids del más viejo al más nuevo · motivo):')
  if (!dobles.length) l.push('- ninguno')
  for (const g of dobles.slice(0, 30)) l.push(`- ${g.ids.join(', ')} · ${g.motivo}`)
  return l.join('\n')
}
