import { ArrowRight, Check, Mic, MicOff, Pencil, ScanSearch, SendHorizontal, Sparkles, Undo2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as TeclaReact } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAvisar } from './Avisos'
import FormRegistro, { convertir, type Valores } from './FormRegistro'
import { subirAvisos } from './Ventana'
import { useDatos } from '../lib/datos'
import { quetzales } from '../lib/dinero'
import { useEscribir } from '../lib/escribir'
import { useModelo } from '../lib/modelo'
import { useSesion } from '../lib/sesion'
import { configurado, supabase } from '../lib/supabase'
import { useCobros, useEntradas, useHoy, usePeriodo } from '../lib/usos'
import type { Cobro } from '../lib/cobros'
import {
  NOMBRE_NEGOCIO, NOMBRE_PANTALLA, TOPE_USD, contextoAnotar, contextoPreguntas, cuentaDeForma, estadoTope, leerRespuesta, leerUso, negocioDeRuta,
  nombrePeriodo, resumenDelMes, rutaDe, textoRevision, usd, type Hallazgo, type NegocioAsistente, type ResumenRevision, type Tarea,
} from '../lib/asistente'
import { contextoPagos, contextoTrabajos, esFuerte, leerAcciones, planear, resumenPlan, totalDe, type AccionCruda, type Paso } from '../lib/asistenteAcciones'
import { cleanAll, conClienteCreado } from '../lib/world'
import { negociosDeClientes } from '../lib/puente'
import { camposGasto } from '../pantallas/gastos/campos'
import { VentanaPago, guardarUltimoDestino, leerUltimoDestino, useOpcionesDestino } from '../pantallas/cobros/Ventanas'

type Burbuja =
  | { id: number; rol: 'usuario'; texto: string }
  | { id: number; rol: 'asistente'; texto: string }
  | { id: number; rol: 'error'; texto: string }
  | { id: number; rol: 'plan'; mensaje: string; acciones: AccionCruda[]; estado: 'pendiente' | 'hecho' | 'cancelado' | 'deshecho'; neg: NegocioAsistente; hechos: Paso[]; fallo: string | null; deshacer: (() => Promise<void>) | null }
  | { id: number; rol: 'revision'; resumen: string; hallazgos: Hallazgo[]; cifras: ResumenRevision; neg: NegocioAsistente }

interface ResultadoVoz { readonly isFinal: boolean; readonly [i: number]: { transcript: string } }
interface EventoVoz { resultIndex: number; results: ArrayLike<ResultadoVoz> }
interface Reconocedor { lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: EventoVoz) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null; start(): void; stop(): void }
type CtorVoz = new () => Reconocedor

function ctorVoz(): CtorVoz | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: CtorVoz; webkitSpeechRecognition?: CtorVoz }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

let siguienteId = 1
const nuevoId = () => siguienteId++

async function llamar(cuerpo: { tarea: Tarea | 'uso'; nivel?: 'ligero' | 'fuerte'; mensajes?: { rol: 'usuario' | 'asistente'; texto: string }[]; contexto?: string }): Promise<unknown> {
  const { data, error } = await supabase.functions.invoke('asistente', { body: { mensajes: [], contexto: '', ...cuerpo } })
  if (!error) return data
  const ctx = (error as { context?: unknown }).context
  if (ctx instanceof Response) {
    let j: unknown = null
    try { j = await ctx.json() } catch { j = null }
    const o = (j ?? {}) as { mensaje?: unknown; gastado?: unknown }
    const e = new Error(typeof o.mensaje === 'string' ? o.mensaje : 'El asistente no respondió. Intenta otra vez.')
    ;(e as Error & { uso?: unknown }).uso = j
    throw e
  }
  throw new Error(navigator.onLine === false ? 'No hay internet. Revisa tu conexión.' : 'No se pudo hablar con el asistente. ¿Ya se subió la función «asistente»?')
}

function historial(l: Burbuja[]): { rol: 'usuario' | 'asistente'; texto: string }[] {
  return l.flatMap((b): { rol: 'usuario' | 'asistente'; texto: string }[] => {
    if (b.rol === 'usuario') return [{ rol: 'usuario', texto: b.texto }]
    if (b.rol === 'asistente') return [{ rol: 'asistente', texto: b.texto }]
    if (b.rol === 'plan') return [{ rol: 'asistente', texto: `${b.mensaje ? `${b.mensaje} ` : ''}(${b.hechos.length ? resumenPlan(b.hechos, b.estado) : `Propuse ${b.acciones.length} cambio(s): ${b.acciones.map((a) => `${a.tipo}${a.cliente ? ` ${a.cliente}` : ''}${a.mes ? ` ${a.mes}` : ''}${a.monto ? ` ${a.monto}` : ''}`).join('; ')}. Estado: ${b.estado === 'cancelado' ? 'se canceló' : 'falta que lo confirme'}.`})` }]
    return []
  }).slice(-10)
}

export default function Asistente() {
  const lugar = useLocation()
  const ref = useRef<HTMLDialogElement>(null)
  const [abierto, setAbierto] = useState(false)
  const [burbujas, setBurbujas] = useState<Burbuja[]>([])
  const [gastado, setGastado] = useState<number | null>(null)
  const neg = negocioDeRuta(lugar.pathname)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) { d.showModal(); subirAvisos() }
    if (!abierto && d.open) d.close()
  }, [abierto])

  if (lugar.pathname.startsWith('/d/')) return null

  return (
    <>
      {!abierto && (
        <button type="button" className="c-asis-boton" onClick={() => setAbierto(true)} aria-label="Abrir el asistente" title="Abre el asistente: anota pagos y gastos, revisa el mes y responde preguntas">
          <Sparkles aria-hidden /><span>Asistente</span>
        </button>
      )}
      <dialog
        ref={ref}
        className="c-asis"
        aria-label="Asistente"
        onCancel={(e) => { e.preventDefault(); if (e.target === e.currentTarget) setAbierto(false) }}
        onClose={(e) => { if (e.target === e.currentTarget) setAbierto(false) }}
      >
        {abierto && <Panel neg={neg} burbujas={burbujas} setBurbujas={setBurbujas} gastado={gastado} setGastado={setGastado} onCerrar={() => setAbierto(false)} />}
      </dialog>
    </>
  )
}

function Panel({ neg, burbujas, setBurbujas, gastado, setGastado, onCerrar }: {
  neg: NegocioAsistente
  burbujas: Burbuja[]
  setBurbujas: (f: (l: Burbuja[]) => Burbuja[]) => void
  gastado: number | null
  setGastado: (n: number | null) => void
  onCerrar: () => void
}) {
  const { prueba } = useSesion()
  const m = useModelo()
  const hoy = useHoy()
  const [periodo] = usePeriodo()
  const cobros = useCobros(periodo)
  const entradas = useEntradas()
  const destinos = useOpcionesDestino()
  const [texto, setTexto] = useState('')
  const [ocupado, setOcupado] = useState<'ligero' | 'fuerte' | 'revisar' | null>(null)
  const [voz, setVoz] = useState(false)
  const vozRef = useRef<Reconocedor | null>(null)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const listaRef = useRef<HTMLDivElement>(null)
  const [cambiarPago, setCambiarPago] = useState<{ cobro: Cobro; inicial: { fecha: string; monto: number; forma: string; destino: string; nota: string }; id: number } | null>(null)
  const [cambiarGasto, setCambiarGasto] = useState<{ inicial: Record<string, unknown>; id: number } | null>(null)
  const { guardar } = useDatos()
  const avisar = useAvisar()
  const puedeVoz = useMemo(() => ctorVoz() != null, [])
  const sinSesion = prueba || !configurado
  const tope = estadoTope(gastado)
  const apagado = sinSesion || tope === 'tope'

  useEffect(() => {
    requestAnimationFrame(() => areaRef.current?.focus({ preventScroll: true }))
    if (sinSesion) return
    let vivo = true
    llamar({ tarea: 'uso' }).then((d) => { const u = leerUso(d); if (vivo && u) setGastado(u.gastado) }).catch(() => undefined)
    return () => { vivo = false; vozRef.current?.stop() }
  }, [])

  useEffect(() => {
    const l = listaRef.current
    if (l) l.scrollTo({ top: l.scrollHeight, behavior: 'smooth' })
  }, [burbujas.length, ocupado])

  const agregar = (b: Burbuja) => setBurbujas((l) => [...l, b])
  const cambiar = (id: number, f: (b: Burbuja) => Burbuja) => setBurbujas((l) => l.map((b) => (b.id === id ? f(b) : b)))

  const usoDeError = (e: unknown) => {
    const u = leerUso((e as { uso?: unknown })?.uso)
    if (u) setGastado(u.gastado)
  }

  const enviar = async (crudo?: string) => {
    const t = (crudo ?? texto).trim()
    if (!t || ocupado || apagado) return
    vozRef.current?.stop()
    const previos = historial(burbujas)
    const nivel = esFuerte(t, previos.filter((x) => x.rol === 'usuario').map((x) => x.texto)) ? 'fuerte' : 'ligero'
    agregar({ id: nuevoId(), rol: 'usuario', texto: t })
    setTexto('')
    setOcupado(nivel)
    try {
      const contexto = [contextoPreguntas(m, cobros, periodo, neg, hoy), contextoAnotar(m, cobros, neg, hoy, destinos), contextoTrabajos(m, cobros), ...(nivel === 'fuerte' || /pago|doble|repet|borr|elimin|recibo/i.test(t) ? [contextoPagos(m, cobros, hoy)] : [])].join('\n\n')
      const r = leerRespuesta(await llamar({ tarea: 'chat', nivel, mensajes: [...previos, { rol: 'usuario', texto: t }], contexto }))
      if (!r) throw new Error('La respuesta no se entendió.')
      setGastado(r.gastado)
      if (r.tipo === 'acciones') {
        const acciones = leerAcciones(r.acciones)
        if (r.texto) agregar({ id: nuevoId(), rol: 'asistente', texto: r.texto })
        if (acciones.length) agregar({ id: nuevoId(), rol: 'plan', mensaje: r.mensaje, acciones, estado: 'pendiente', neg, hechos: [], fallo: null, deshacer: null })
        else if (!r.texto) agregar({ id: nuevoId(), rol: 'asistente', texto: r.mensaje || 'No entendí qué hacer. Dímelo de otra forma.' })
      } else if (r.tipo === 'texto') agregar({ id: nuevoId(), rol: 'asistente', texto: r.texto })
    } catch (e) {
      usoDeError(e)
      agregar({ id: nuevoId(), rol: 'error', texto: e instanceof Error ? e.message : 'Algo falló.' })
    } finally {
      setOcupado(null)
    }
  }

  const revisar = async () => {
    if (ocupado || apagado) return
    const cifras = resumenDelMes(m, cobros, entradas, periodo, neg)
    agregar({ id: nuevoId(), rol: 'usuario', texto: `Revisar ${nombrePeriodo(periodo).toLowerCase()} · ${NOMBRE_NEGOCIO[neg]}` })
    setOcupado('revisar')
    try {
      const r = leerRespuesta(await llamar({ tarea: 'revisar', contexto: textoRevision(cifras, hoy) }))
      if (!r) throw new Error('La revisión no se entendió.')
      setGastado(r.gastado)
      if (r.tipo === 'revision') agregar({ id: nuevoId(), rol: 'revision', resumen: r.resumen, hallazgos: r.hallazgos, cifras, neg })
      else if (r.tipo === 'texto') agregar({ id: nuevoId(), rol: 'revision', resumen: r.texto, hallazgos: [], cifras, neg })
    } catch (e) {
      usoDeError(e)
      agregar({ id: nuevoId(), rol: 'error', texto: e instanceof Error ? e.message : 'Algo falló.' })
    } finally {
      setOcupado(null)
    }
  }

  const dictar = () => {
    if (voz) { vozRef.current?.stop(); return }
    const C = ctorVoz()
    if (!C) return
    const r = new C()
    const base = texto.trim()
    let reintentar = false
    r.lang = 'es-GT'
    r.continuous = false
    r.interimResults = true
    r.onresult = (e) => {
      let dicho = ''
      for (let i = 0; i < e.results.length; i++) dicho += e.results[i][0].transcript
      setTexto(`${base ? `${base} ` : ''}${dicho.trim()}`)
    }
    r.onerror = (e) => {
      if (e.error === 'language-not-supported' && r.lang === 'es-GT') { reintentar = true; return }
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') avisar('El navegador no dejó usar el micrófono. Revisa el permiso.', 'error')
    }
    r.onend = () => {
      if (reintentar) { reintentar = false; r.lang = 'es-419'; try { r.start(); return } catch { setVoz(false); return } }
      setVoz(false)
      areaRef.current?.focus({ preventScroll: true })
    }
    vozRef.current = r
    try { r.start(); setVoz(true) } catch { setVoz(false) }
  }

  const tecla = (e: TeclaReact<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void enviar() }
  }

  const ejemplos = ['Me pagó Daniel Q850 de la mensualidad', 'Desde octubre Ana me paga Q500 cada mes', 'Revisa que no haya pagos dobles', 'Crea el cliente Luis Gómez de Música', 'Pagué Q120 de internet', '¿Cuánto gané este mes?']

  return (
    <div className="c-asis-caja">
      <header className="c-asis-cabeza">
        <span className="c-asis-icono" aria-hidden><Sparkles /></span>
        <div className="c-asis-titulos">
          <h2>Asistente</h2>
          <p><i aria-hidden className="c-asis-punto" />{NOMBRE_NEGOCIO[neg]} · {nombrePeriodo(periodo)}</p>
        </div>
        <button type="button" className="m-icono-btn" onClick={onCerrar} aria-label="Cerrar el asistente" title="Cierra el asistente; la conversación se queda (Esc)"><X aria-hidden /></button>
      </header>

      <div className="c-asis-cuerpo" ref={listaRef} aria-live="polite">
        {sinSesion && <p className="c-asis-nota" role="status">{prueba ? 'El asistente necesita tu sesión real: en modo de prueba no se conecta. Sal del modo de prueba y entra con tu cuenta para usarlo.' : 'Falta configurar Supabase en esta copia de la app.'}</p>}
        {!sinSesion && tope === 'tope' && <p className="c-asis-nota c-asis-nota-peligro" role="status">Llegaste al tope de {usd(TOPE_USD)} de este mes. El asistente vuelve el mes que viene.</p>}
        {!sinSesion && tope === 'aviso' && <p className="c-asis-nota c-asis-nota-aviso" role="status">Ya vas en {usd(gastado ?? 0)} de {usd(TOPE_USD)} este mes. Al llegar a {usd(TOPE_USD)} se apaga hasta el mes que viene.</p>}
        {burbujas.length === 0 && (
          <div className="c-asis-bienvenida">
            <p>Soy tu asistente: anoto pagos y gastos (también varios meses de golpe), busco pagos dobles, borro pagos, creo clientes y les pongo su mensualidad. Si me falta algo, te pregunto. Nada se guarda hasta que toques «Hacer».</p>
            <div className="c-asis-ejemplos" role="group" aria-label="Ejemplos">
              {ejemplos.map((x) => <button key={x} type="button" className="m-chip" disabled={apagado} onClick={() => { setTexto(x); areaRef.current?.focus() }} title={`Escribe «${x}» en el cuadro para que lo cambies o lo envíes`}>{x}</button>)}
            </div>
          </div>
        )}
        {burbujas.map((b) => {
          if (b.rol === 'usuario') return <p key={b.id} className="c-asis-msg" data-rol="usuario">{b.texto}</p>
          if (b.rol === 'asistente') return <p key={b.id} className="c-asis-msg" data-rol="asistente">{b.texto}</p>
          if (b.rol === 'error') return <p key={b.id} className="c-asis-msg" data-rol="error" role="alert">{b.texto}</p>
          if (b.rol === 'revision') return <TarjetaRevision key={b.id} b={b} onIr={onCerrar} />
          return (
            <TarjetaPlan key={b.id} b={b} cobros={cobros} hoy={hoy} destinos={destinos}
              onCambiar={(f) => cambiar(b.id, (x) => (x.rol === 'plan' ? f(x) : x))}
              onCambiarPago={(cobro, inicial) => setCambiarPago({ cobro, inicial, id: b.id })}
              onCambiarGasto={(inicial) => setCambiarGasto({ inicial, id: b.id })}
            />
          )
        })}
        {ocupado && <p className="c-asis-msg c-asis-pensando" data-rol="asistente" role="status"><span aria-hidden /><span aria-hidden /><span aria-hidden />{ocupado === 'revisar' ? 'Revisando el mes…' : ocupado === 'fuerte' ? 'Pensándolo con calma…' : 'Buscando la respuesta…'}</p>}
      </div>

      <div className="c-asis-acciones">
        <button type="button" className="m-btn m-btn-secundario m-btn-sm" disabled={apagado || !!ocupado} onClick={() => void revisar()} title={apagado ? 'Apagado: el asistente no está disponible' : `Revisa ${nombrePeriodo(periodo).toLowerCase()} de ${NOMBRE_NEGOCIO[neg]}: lo que de verdad ganaste y qué arreglar`}><ScanSearch size={14} aria-hidden /> Revisar el mes</button>
      </div>

      <form className="c-asis-escribir" onSubmit={(e) => { e.preventDefault(); void enviar() }}>
        <label htmlFor="asis-texto" className="sr-only">Escribe al asistente</label>
        <textarea id="asis-texto" ref={areaRef} className="m-entrada" rows={2} maxLength={3000} value={texto} disabled={apagado} placeholder={voz ? 'Te escucho…' : 'Dime qué hago o pregúntame'} onChange={(e) => setTexto(e.target.value)} onKeyDown={tecla} />
        {puedeVoz && <button type="button" className="m-icono-btn c-asis-mic" data-activo={voz ? 'si' : 'no'} disabled={apagado} onClick={dictar} aria-pressed={voz} aria-label={voz ? 'Dejar de dictar' : 'Dictar con la voz'} title={voz ? 'Deja de escuchar' : 'Dicta con la voz; lo que digas se escribe en el cuadro'}>{voz ? <MicOff aria-hidden /> : <Mic aria-hidden />}</button>}
        <button type="submit" className="m-icono-btn c-asis-enviar" disabled={apagado || !!ocupado || !texto.trim()} aria-label="Enviar" title={!texto.trim() ? 'Apagado: escribe algo primero' : 'Envía el mensaje al asistente (Enter)'}><SendHorizontal aria-hidden /></button>
      </form>

      <footer className="c-asis-pie" data-estado={tope}>
        <span>Gastado este mes: {gastado == null ? 'USD —' : usd(gastado)} de {TOPE_USD}</span>
      </footer>

      {cambiarPago && (
        <VentanaPago cobro={cambiarPago.cobro} inicial={cambiarPago.inicial} onCerrar={() => setCambiarPago(null)} onHecho={() => { const id = cambiarPago.id; cambiar(id, (x) => (x.rol === 'plan' ? { ...x, estado: 'hecho', deshacer: null } : x)) }} />
      )}
      <FormRegistro
        abierta={cambiarGasto != null}
        titulo="Nuevo gasto"
        subtitulo="Lo preparó el asistente; revísalo antes de guardar."
        campos={camposGasto(m)}
        inicial={cambiarGasto?.inicial ?? {}}
        carpeta="gastos"
        onGuardar={async (d) => {
          await guardar('ctl_gastos', null, d)
          const id = cambiarGasto?.id
          if (id != null) cambiar(id, (x) => (x.rol === 'plan' ? { ...x, estado: 'hecho', deshacer: null } : x))
        }}
        onCerrar={() => setCambiarGasto(null)}
      />
    </div>
  )
}

function TarjetaPlan({ b, cobros, hoy, destinos, onCambiar, onCambiarPago, onCambiarGasto }: {
  b: Extract<Burbuja, { rol: 'plan' }>
  cobros: Cobro[]
  hoy: string
  destinos: { valor: string; nombre: string }[]
  onCambiar: (f: (x: Extract<Burbuja, { rol: 'plan' }>) => Extract<Burbuja, { rol: 'plan' }>) => void
  onCambiarPago: (cobro: Cobro, inicial: { fecha: string; monto: number; forma: string; destino: string; nota: string }) => void
  onCambiarGasto: (inicial: Record<string, unknown>) => void
}) {
  const m = useModelo()
  const d = useDatos()
  const esc = useEscribir()
  const avisar = useAvisar()
  const pasos = useMemo(() => (b.estado === 'pendiente' ? planear(b.acciones, { m, cobros, hoy, neg: b.neg, destinos, ultimoDestino: leerUltimoDestino() }) : b.hechos), [b.estado, b.acciones, b.hechos, b.neg, m, cobros, hoy, destinos])
  const posibles = pasos.filter((p) => !p.problema)
  const [marcados, setMarcados] = useState<Set<number>>(() => new Set(posibles.map((p) => p.n)))
  const [ocupado, setOcupado] = useState(false)
  const nombreDestino = (v: string) => destinos.find((x) => x.valor === v)?.nombre ?? ''

  const necesita = (p: Paso): number | null => (p.tipo === 'pago' && p.trabajo != null ? p.trabajo : null)
  const elegidos = pasos.filter((p) => marcados.has(p.n) && !p.problema)
  const faltaTrabajo = elegidos.find((p) => { const t = necesita(p); return t != null && !marcados.has(t) })
  const clientesNuevos = new Set(pasos.filter((p) => p.tipo === 'crear_cliente').map((p) => (p.tipo === 'crear_cliente' ? p.clave : '')))
  const faltaCliente = elegidos.find((p) => (p.tipo === 'pago' || p.tipo === 'crear_trabajo') && clientesNuevos.has(p.cliente_id) && !elegidos.some((x) => x.tipo === 'crear_cliente' && x.clave === p.cliente_id))
  const bloqueo = faltaTrabajo ? 'Marca también la mensualidad nueva: esos pagos dependen de ella.' : faltaCliente ? 'Marca también el cliente nuevo: lo demás depende de él.' : null

  const alternar = (n: number) => setMarcados((s) => { const x = new Set(s); if (x.has(n)) x.delete(n); else x.add(n); return x })
  const todas = marcados.size === posibles.length && posibles.length > 0

  const hacer = async () => {
    if (ocupado || !elegidos.length || bloqueo) return
    setOcupado(true)
    const atras: (() => Promise<void>)[] = []
    const hechos: Paso[] = []
    const trabajos = new Map<number, string>()
    let recibo = 0
    let fallo: string | null = null
    try {
      const nuevos = elegidos.filter((p): p is Extract<Paso, { tipo: 'crear_cliente' }> => p.tipo === 'crear_cliente')
      if (nuevos.length) {
        const antes = d.ajustes.clientExtra
        const antesNeg = d.ajustes.ctlClienteNegocio ?? {}
        let extra = cleanAll(antes)
        const neg = { ...negociosDeClientes(antesNeg) }
        for (const c of nuevos) {
          extra = conClienteCreado(extra, c.clave, { name: c.nombre, rubro: '', phone: c.whatsapp, email: c.correo, nit: c.nit })
          const clave = m.negocios.find((x) => x.id === c.negocio_id)?.clave
          if (clave && clave !== 'dev') neg[c.clave] = clave
        }
        await d.guardarAjustes({ clientExtra: extra, ctlClienteNegocio: neg })
        atras.push(async () => { await d.guardarAjustes({ clientExtra: antes, ctlClienteNegocio: antesNeg }) })
        for (const c of nuevos) {
          if (c.notas) {
            const f = await d.guardar('ctl_cliente_extra', null, { client_key: c.clave, direccion: null, notas: c.notas, activo: true })
            atras.push(async () => { await d.borrar('ctl_cliente_extra', [f.id]) })
          }
          hechos.push(c)
        }
      }
      for (const p of elegidos) {
        if (p.tipo !== 'crear_trabajo') continue
        const w = await esc.guardarProyecto(null, { nombre: p.nombre, clienteNombre: p.clienteNombre, descripcion: null, estado: 'en_curso', fecha_entrega: null, inscripcion_total: 0, mensualidad: p.mensualidad, dia_cobro: p.dia, mensualidad_inicio: `${p.desde}-01`, mensualidad_fin: null, monto_unico: 0 }, { inscripcion_forma: null, partes: [], fecha_firma: null })
        trabajos.set(p.n, w.id)
        atras.push(async () => { await d.borrar('projects', [w.id]) })
        hechos.push(p)
      }
      const borrar = elegidos.filter((p): p is Extract<Paso, { tipo: 'borrar_pago' }> => p.tipo === 'borrar_pago' && !!p.pago)
      if (borrar.length) {
        atras.push(await esc.eliminarPagos(borrar.map((p) => p.pago).filter((x): x is NonNullable<typeof x> => !!x)))
        hechos.push(...borrar)
      }
      for (const p of elegidos) {
        if (p.tipo === 'pago') {
          const clave = p.clave ?? (p.trabajo != null && trabajos.has(p.trabajo) ? `m:${trabajos.get(p.trabajo)}:${p.mes}` : null)
          if (!clave) continue
          atras.push(await esc.registrarPago({ clave, cliente_id: p.cliente_id }, { fecha: p.fecha, monto: p.monto ?? 0, forma: p.forma, destino: p.destino || null, referencia: null, nota: p.nota || null, comprobantes: [] }, esc.siguienteRecibo(recibo++)))
          if (p.destino) guardarUltimoDestino(p.destino)
          hechos.push(p)
        } else if (p.tipo === 'gasto') {
          const valores: Valores = { fecha: p.fecha, monto: (p.monto ?? 0).toFixed(2), descripcion: p.descripcion, negocio_id: p.negocio_id, categoria_id: p.categoria_id, cliente_id: p.cliente_id, cuenta: cuentaDeForma(p.forma), destino: p.destino, proveedor: '', proveedor_nit: '', factura_serie: '', factura_numero: '' }
          const f = await d.guardar('ctl_gastos', null, convertir(camposGasto(m), valores))
          atras.push(async () => { await d.borrar('ctl_gastos', [f.id]) })
          hechos.push(p)
        }
      }
    } catch (e) {
      fallo = e instanceof Error ? e.message : 'Algo falló a medio camino.'
    }
    const deshacer = atras.length ? async () => { for (const f of [...atras].reverse()) await f() } : null
    onCambiar((x) => ({ ...x, estado: 'hecho', hechos, fallo, deshacer }))
    setOcupado(false)
    if (fallo) avisar(`Se hicieron ${hechos.length} de ${elegidos.length}. ${fallo}`, 'error')
    else avisar(resumenPlan(hechos, 'hecho').replace('Propuse: ', 'Hecho: ').replace(' Estado: ya se hizo.', ''), 'bien', deshacer ? { texto: 'Deshacer', hacer: async () => { await deshacer(); onCambiar((x) => ({ ...x, estado: 'deshecho', deshacer: null })); avisar('Se deshizo.') } } : undefined)
  }

  const deshacerTodo = async () => {
    if (!b.deshacer || ocupado) return
    setOcupado(true)
    try { await b.deshacer(); onCambiar((x) => ({ ...x, estado: 'deshecho', deshacer: null })); avisar('Se deshizo todo.') } catch (e) { avisar(e instanceof Error ? e.message : 'No se pudo deshacer.', 'error') }
    setOcupado(false)
  }

  if (b.estado === 'cancelado') return <p className="c-asis-msg c-asis-hecho" data-rol="asistente">Cancelado: no se hizo nada.</p>
  if (b.estado === 'deshecho') return <p className="c-asis-msg c-asis-hecho" data-rol="asistente">Se deshizo: todo quedó como estaba.</p>
  if (b.estado === 'hecho') {
    return (
      <div className="c-asis-tarjeta" role="group" aria-label="Lo que se hizo">
        <p className="c-asis-hecho"><Check size={14} aria-hidden /> {resumenPlan(b.hechos, 'hecho').replace('Propuse: ', 'Hecho: ').replace(' Estado: ya se hizo.', '')}</p>
        {b.fallo && <p className="c-asis-problema" role="alert">Se paró a medio camino: {b.fallo}</p>}
        {b.deshacer && <div className="c-asis-botones"><button type="button" className="m-btn m-btn-secundario m-btn-sm" disabled={ocupado} onClick={() => void deshacerTodo()} title="Regresa todo lo que se hizo en esta lista a como estaba"><Undo2 size={14} aria-hidden /> Deshacer todo</button></div>}
      </div>
    )
  }

  const solo = pasos.length === 1 ? pasos[0] : null
  const cobroSolo = solo?.tipo === 'pago' && solo.clave ? cobros.find((c) => c.clave === solo.clave) : undefined
  const puedeCambiar = !!solo && !solo.problema && ((solo.tipo === 'pago' && !!cobroSolo) || solo.tipo === 'gasto')
  const cambiarSolo = () => {
    if (!solo) return
    if (solo.tipo === 'pago' && cobroSolo) onCambiarPago(cobroSolo, { fecha: solo.fecha, monto: Math.min(solo.monto ?? 0, cobroSolo.saldo), forma: solo.forma, destino: solo.destino, nota: solo.nota })
    else if (solo.tipo === 'gasto') onCambiarGasto({ fecha: solo.fecha, monto: (solo.monto ?? 0).toFixed(2), descripcion: solo.descripcion, negocio_id: solo.negocio_id, categoria_id: solo.categoria_id, cliente_id: '', cuenta: cuentaDeForma(solo.forma), destino: solo.destino, proveedor: '', proveedor_nit: '', factura_serie: '', factura_numero: '' })
  }
  const borra = elegidos.some((p) => p.tipo === 'borrar_pago')
  const ETIQUETA: Record<Paso['tipo'], string> = { pago: 'Pago', gasto: 'Gasto', borrar_pago: 'Borrar', crear_cliente: 'Cliente nuevo', crear_trabajo: 'Mensualidad' }

  return (
    <div className="c-asis-tarjeta c-asis-plan" role="group" aria-label="Lo que voy a hacer">
      <div className="c-asis-tarjeta-cabeza">
        <span className="m-etiqueta">Lo que voy a hacer · sin guardar</span>
        {totalDe(pasos, 'pago') > 0 && <b className="m-cifra">{quetzales(totalDe(pasos, 'pago'))}</b>}
      </div>
      {b.mensaje && <p className="m-texto-suave">{b.mensaje}</p>}
      {posibles.length > 1 && (
        <label className="c-asis-todas"><input type="checkbox" checked={todas} onChange={() => setMarcados(todas ? new Set() : new Set(posibles.map((p) => p.n)))} /> Marcar todas ({posibles.length})</label>
      )}
      <ul className="c-asis-pasos">
        {pasos.map((p) => (
          <li key={p.n} data-tipo={p.tipo} data-problema={p.problema ? 'si' : 'no'}>
            <label>
              <input type="checkbox" checked={marcados.has(p.n) && !p.problema} disabled={!!p.problema || ocupado} onChange={() => alternar(p.n)} aria-describedby={p.problema || p.aviso ? `paso-${b.id}-${p.n}` : undefined} />
              <span className="c-asis-paso-texto">
                <span className="c-asis-paso-tipo">{ETIQUETA[p.tipo]}</span>
                <span>{p.texto}{p.tipo === 'pago' && p.destino ? ` · ${nombreDestino(p.destino)}` : ''}</span>
              </span>
              {p.monto != null && p.tipo !== 'crear_trabajo' && <b className="m-cifra">{quetzales(p.monto)}</b>}
            </label>
            {(p.problema || p.aviso) && <small id={`paso-${b.id}-${p.n}`} className={p.problema ? 'c-asis-paso-problema' : 'c-asis-paso-aviso'}>{p.problema ?? (p.tipo === 'borrar_pago' ? `Motivo: ${p.aviso}` : p.aviso)}</small>}
          </li>
        ))}
      </ul>
      {bloqueo && <p className="c-asis-problema" role="status">{bloqueo}</p>}
      {!posibles.length && <p className="c-asis-problema" role="status">No hay nada que se pueda hacer así. Respóndeme lo que falta y lo vuelvo a preparar.</p>}
      <div className="c-asis-botones">
        <button type="button" className="m-btn m-btn-secundario m-btn-sm" disabled={ocupado} onClick={() => onCambiar((x) => ({ ...x, estado: 'cancelado' }))} title="Descarta esta lista sin hacer nada">Cancelar</button>
        {puedeCambiar && <button type="button" className="m-btn m-btn-secundario m-btn-sm" disabled={ocupado} onClick={cambiarSolo} title={solo?.tipo === 'pago' ? 'Abre «Registrar pago» con estos datos para cambiarlos o subir el comprobante' : 'Abre «Nuevo gasto» con estos datos para cambiarlos o subir la factura'}><Pencil size={14} aria-hidden /> Cambiar</button>}
        <button type="button" className={`m-btn m-btn-sm ${borra ? 'm-btn-peligro' : 'm-btn-primario'}`} disabled={ocupado || !elegidos.length || !!bloqueo} onClick={() => void hacer()} title={!elegidos.length ? 'Apagado: marca al menos uno' : bloqueo ? `Apagado: ${bloqueo}` : `Hace los ${elegidos.length} cambios marcados; después se puede deshacer todo`}>{ocupado ? 'Haciendo…' : <><Check size={14} aria-hidden /> {elegidos.length === 1 ? 'Hacer' : `Hacer las ${elegidos.length} marcadas`}</>}</button>
      </div>
    </div>
  )
}

function TarjetaRevision({ b, onIr }: { b: Extract<Burbuja, { rol: 'revision' }>; onIr: () => void }) {
  const ir = useNavigate()
  const r = b.cifras.resultado
  return (
    <div className="c-asis-tarjeta c-asis-revision" role="group" aria-label="Revisión del mes">
      <div className="c-asis-tarjeta-cabeza"><span className="m-etiqueta">Revisión · {nombrePeriodo(b.cifras.periodo)} · {NOMBRE_NEGOCIO[b.neg]}</span></div>
      <div className="c-asis-cifras">
        <div><span>Entró</span><b className="m-cifra">{quetzales(r.ingresos)}</b></div>
        <div><span>Gastos</span><b className="m-cifra">{quetzales(r.gastos)}</b></div>
        <div data-signo={r.utilidad < 0 ? 'neg' : 'pos'}><span>De verdad ganaste</span><b className="m-cifra">{quetzales(r.utilidad)}</b></div>
      </div>
      {b.resumen && <p>{b.resumen}</p>}
      {b.hallazgos.length > 0 && (
        <ul className="c-asis-hallazgos">
          {b.hallazgos.map((h, i) => {
            const ruta = rutaDe(b.neg, h.pantalla, h.cliente_id || null)
            return (
              <li key={i} data-gravedad={h.gravedad}>
                <div><b>{h.titulo}</b>{h.detalle && <span>{h.detalle}</span>}</div>
                {ruta && <button type="button" className="m-btn m-btn-secundario m-btn-sm" onClick={() => { ir(ruta); onIr() }} title={`Abre ${NOMBRE_PANTALLA[h.pantalla].toLowerCase()} para arreglarlo`}>{NOMBRE_PANTALLA[h.pantalla]} <ArrowRight size={14} aria-hidden /></button>}
              </li>
            )
          })}
        </ul>
      )}
      <p className="m-texto-suave c-asis-letra">Las cifras las calcula el sistema; el asistente solo las explica.</p>
    </div>
  )
}
