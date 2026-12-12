import { MessageCircle, Power, Save } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useAvisar } from '../../componentes/Avisos'
import Pasos from '../../componentes/Pasos'
import Tabla from '../../componentes/Tabla'
import Ventana from '../../componentes/Ventana'
import { useDatos } from '../../lib/datos'
import { fechaCorta } from '../../lib/fechas'
import { supabase } from '../../lib/supabase'

interface Config { activo: boolean; nombre: string; bienvenida: string; instrucciones: string; preguntas: string; tope_usd: number }
type Estado = 'nuevo' | 'contactado' | 'cliente' | 'descartado'
interface Prospecto { id: string; creado: string; nombre: string; negocio: string; necesidad: string; contacto: string; resumen: string; mensajes: { rol: string; texto: string }[]; estado: Estado; nota: string }

const ESTADOS: { id: Estado; nombre: string; clase: string }[] = [
  { id: 'nuevo', nombre: 'Nuevo', clase: 'pendiente' },
  { id: 'contactado', nombre: 'Le escribí', clase: 'en-proceso' },
  { id: 'cliente', nombre: 'Ya es cliente', clase: 'aprobado' },
  { id: 'descartado', nombre: 'Descartado', clase: 'bloqueado' },
]

const VACIA: Config = {
  activo: false,
  nombre: 'Asistente Monterroso',
  bienvenida: '¡Hola! Soy el asistente virtual de Monterroso Dev Studio. Hacemos sistemas a la medida para ordenar ventas, inventario y clientes. ¿Qué negocio tiene?',
  instrucciones: '',
  preguntas: '¿Qué negocio tiene y en qué ciudad?\n¿Qué es lo que más le cuesta llevar en orden hoy?\n¿A qué WhatsApp o teléfono le puede escribir Antonio?',
  tope_usd: 5,
}

function inicioDelMes(): string {
  const gt = new Date(Date.now() - 6 * 3600000)
  return new Date(Date.UTC(gt.getUTCFullYear(), gt.getUTCMonth(), 1, 6, 0, 0)).toISOString()
}

const diaGT = (ts: string) => new Date(new Date(ts).getTime() - 6 * 3600000).toISOString().slice(0, 10)

export function enlaceWhatsApp(contacto: string): string | null {
  const d = contacto.replace(/\D/g, '')
  if (d.length === 8) return `https://wa.me/502${d}`
  if (d.length === 11 && d.startsWith('502')) return `https://wa.me/${d}`
  return null
}

export default function AsistenteWeb() {
  const { remoto } = useDatos()
  const avisar = useAvisar()
  const [cfg, setCfg] = useState<Config>(VACIA)
  const [lista, setLista] = useState<Prospecto[]>([])
  const [gastado, setGastado] = useState(0)
  const [respuestas, setRespuestas] = useState(0)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [ver, setVer] = useState<Prospecto | null>(null)

  const cargar = async () => {
    if (!remoto) return
    setError('')
    const c = await supabase.from('ctl_asistente_web').select('activo, nombre, bienvenida, instrucciones, preguntas, tope_usd').maybeSingle()
    if (c.error) { setError('Falta crear las tablas del asistente en la base. Corre la migración ctl_asistente_web.'); return }
    if (c.data) setCfg({ ...(c.data as Config), tope_usd: Number(c.data.tope_usd) })
    const p = await supabase.from('ctl_prospectos_web').select('id, creado, nombre, negocio, necesidad, contacto, resumen, mensajes, estado, nota').order('creado', { ascending: false }).limit(300)
    if (!p.error) setLista(p.data as Prospecto[])
    const u = await supabase.from('ctl_chat_web_uso').select('costo_usd').gte('creado', inicioDelMes())
    if (!u.error) {
      setRespuestas(u.data.length)
      setGastado(u.data.reduce((s, f) => s + Number(f.costo_usd || 0), 0))
    }
  }
  useEffect(() => { void cargar() }, [remoto])

  const guardar = async (cambios: Partial<Config>) => {
    const nuevo = { ...cfg, ...cambios }
    if (!nuevo.nombre.trim() || !nuevo.bienvenida.trim()) { avisar('Ponle nombre y saludo al asistente.', 'error'); return }
    setOcupado(true)
    const fila = { ...nuevo, nombre: nuevo.nombre.trim(), bienvenida: nuevo.bienvenida.trim(), actualizado: new Date().toISOString() }
    const r = await supabase.from('ctl_asistente_web').upsert(fila, { onConflict: 'owner' })
    setOcupado(false)
    if (r.error) { avisar('No se pudo guardar. ' + r.error.message, 'error'); return }
    setCfg(nuevo)
    avisar(cambios.activo === undefined ? 'Asistente guardado.' : nuevo.activo ? 'El asistente ya responde en la página.' : 'El asistente quedó apagado.')
  }

  const cambiarEstado = async (p: Prospecto, estado: Estado) => {
    const r = await supabase.from('ctl_prospectos_web').update({ estado }).eq('id', p.id)
    if (r.error) { avisar('No se pudo cambiar. ' + r.error.message, 'error'); return }
    setLista((l) => l.map((x) => (x.id === p.id ? { ...x, estado } : x)))
    if (ver?.id === p.id) setVer({ ...p, estado })
  }

  const nuevos = lista.filter((p) => p.estado === 'nuevo').length

  if (!remoto) return (
    <>
      <div className="c-cabeza"><div><span className="m-etiqueta">Dev Studio</span><h1 className="erp-titulo">Asistente de la página</h1></div></div>
      <div className="m-vacio m-tarjeta"><b>Solo con tu cuenta</b><span>El asistente de la página se maneja entrando con tu cuenta, no en modo de prueba.</span></div>
    </>
  )

  return (
    <>
      <div className="c-cabeza">
        <div><span className="m-etiqueta">Dev Studio</span><h1 className="erp-titulo">Asistente de la página</h1><Pasos /></div>
        <div className="c-cabeza-acciones">
          <span className={`m-estado ${cfg.activo ? 'aprobado' : 'bloqueado'}`}>{cfg.activo ? 'Respondiendo en la página' : 'Apagado'}</span>
          <button type="button" className={`m-btn ${cfg.activo ? 'm-btn-secundario' : 'm-btn-primario'}`} disabled={ocupado || !!error} onClick={() => void guardar({ activo: !cfg.activo })} title={cfg.activo ? 'Apagar el chat de studiomonterroso.com' : 'Encender el chat de studiomonterroso.com'}>
            <Power size={15} aria-hidden /> {cfg.activo ? 'Apagar' : 'Encender'}
          </button>
        </div>
      </div>
      <p className="m-texto-suave c-intro">Atiende a quien escribe en studiomonterroso.com, hace tus preguntas y te deja aquí sus datos. No da precios ni acuerda días ni horas: siempre pide un WhatsApp o teléfono para que tú le escribas.</p>

      {error && <div className="m-vacio m-tarjeta"><b>Todavía no está listo</b><span>{error}</span></div>}

      <section className="m-tarjeta c-seccion-dev">
        <h2 className="m-seccion-titulo">Este mes</h2>
        <p className="m-texto-suave">{respuestas} respuestas del asistente · USD {gastado.toFixed(2)} gastados de USD {Number(cfg.tope_usd).toFixed(2)} · {nuevos} {nuevos === 1 ? 'prospecto nuevo' : 'prospectos nuevos'}</p>
      </section>

      <Tabla
        titulo="Prospectos de la página"
        filas={lista}
        clave={(p) => p.id}
        vacio="Todavía nadie ha dejado sus datos."
        onFila={(p) => setVer(p)}
        exportar="Prospectos de la página"
        columnas={[
          { titulo: 'Fecha', valor: (p) => fechaCorta(diaGT(p.creado)), orden: (p) => p.creado },
          { titulo: 'Quién', principal: true, valor: (p) => <>{p.nombre || 'Sin nombre'}{p.negocio && <small>{p.negocio}</small>}</>, texto: (p) => `${p.nombre} ${p.negocio}` },
          { titulo: 'Contacto', valor: (p) => p.contacto || '—' },
          { titulo: 'Qué necesita', valor: (p) => p.necesidad || '—' },
          { titulo: 'Estado', valor: (p) => { const e = ESTADOS.find((x) => x.id === p.estado) ?? ESTADOS[0]; return <span className={`m-estado ${e.clase}`}>{e.nombre}</span> }, texto: (p) => p.estado },
        ]}
        acciones={(p) => <button type="button" className="m-icono-btn" onClick={() => setVer(p)} aria-label={`Ver la conversación de ${p.nombre || 'este prospecto'}`} title="Ver la conversación"><MessageCircle aria-hidden /></button>}
      />

      <section className="m-tarjeta c-seccion-dev">
        <h2 className="m-seccion-titulo">Cómo habla el asistente</h2>
        <form className="c-form" onSubmit={(e) => { e.preventDefault(); void guardar({}) }}>
          <div className="m-campo"><label htmlFor="aw-nombre">Nombre</label><input id="aw-nombre" className="m-entrada" value={cfg.nombre} maxLength={60} onChange={(e) => setCfg({ ...cfg, nombre: e.target.value })} /></div>
          <div className="m-campo"><label htmlFor="aw-tope">Tope al mes (USD)</label><input id="aw-tope" className="m-entrada" type="number" min={0} max={100} step={1} value={cfg.tope_usd} onChange={(e) => setCfg({ ...cfg, tope_usd: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} /><span className="m-ayuda">Al llegar al tope, el chat descansa hasta el mes siguiente.</span></div>
          <div className="m-campo c-ancho"><label htmlFor="aw-saludo">Saludo</label><textarea id="aw-saludo" className="m-entrada" rows={2} maxLength={400} value={cfg.bienvenida} onChange={(e) => setCfg({ ...cfg, bienvenida: e.target.value })} /></div>
          <div className="m-campo c-ancho"><label htmlFor="aw-preguntas">Preguntas, una por renglón</label><textarea id="aw-preguntas" className="m-entrada" rows={4} maxLength={1500} value={cfg.preguntas} onChange={(e) => setCfg({ ...cfg, preguntas: e.target.value })} /><span className="m-ayuda">Las hace en orden, una a la vez, y se salta las que ya le contestaron. Usa hasta 6.</span></div>
          <div className="m-campo c-ancho"><label htmlFor="aw-instr">Indicaciones extra <span className="c-opcional">(opcional)</span></label><textarea id="aw-instr" className="m-entrada" rows={5} maxLength={6000} value={cfg.instrucciones} onChange={(e) => setCfg({ ...cfg, instrucciones: e.target.value })} /><span className="m-ayuda">Por ejemplo, qué tipos de sistema ofreces o cómo explicar lo que haces. Las reglas fijas (sin precios, sin fechas, pedir contacto) no se pueden quitar desde aquí.</span></div>
          <div className="c-ancho"><button type="submit" className="m-btn m-btn-primario" disabled={ocupado || !!error} title="Guardar cómo habla el asistente"><Save size={15} aria-hidden /> Guardar</button></div>
        </form>
      </section>

      <Ventana abierta={ver != null} titulo={ver?.nombre || 'Prospecto'} subtitulo={ver ? `${fechaCorta(diaGT(ver.creado))}${ver.negocio ? ` · ${ver.negocio}` : ''}` : undefined} onCerrar={() => setVer(null)} ancho="amplia">
        {ver && (
          <div className="c-form">
            <div className="m-campo c-ancho"><span className="m-etiqueta">Resumen</span><p>{ver.resumen || '—'}</p></div>
            <div className="m-campo"><span className="m-etiqueta">Contacto</span><p>{ver.contacto || '—'} {enlaceWhatsApp(ver.contacto) && <a className="c-enlace" href={enlaceWhatsApp(ver.contacto)!} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>}</p></div>
            <div className="m-campo"><label htmlFor="aw-estado">Estado</label>
              <select id="aw-estado" className="m-entrada" value={ver.estado} onChange={(e) => void cambiarEstado(ver, e.target.value as Estado)}>
                {ESTADOS.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
            </div>
            <div className="m-campo c-ancho">
              <span className="m-etiqueta">Conversación</span>
              <ul className="c-lista-saldos">
                {ver.mensajes.map((m, i) => <li key={i}><span><b>{m.rol === 'usuario' ? 'Visitante' : 'Asistente'}:</b> {m.texto}</span></li>)}
              </ul>
            </div>
          </div>
        )}
      </Ventana>
    </>
  )
}
