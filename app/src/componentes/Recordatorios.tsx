import { Bell, BellOff, Send, Share, SquarePlus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Ventana from './Ventana'
import { useAvisar } from './Avisos'
import { useDatos } from '../lib/datos'
import { useModelo } from '../lib/modelo'
import { quetzales } from '../lib/dinero'
import { hoyISO } from '../lib/fechas'
import { supabase } from '../lib/supabase'
import { activarRecordatorios, desactivarRecordatorios, esSafari, instalada, plataforma, probarRecordatorio, soportaPush, suscripcionActual } from '../lib/pwa'
import { LLAVE_AJUSTES, leerAjustesRecordatorio, nombreDelMes, revisarMensualidades, type AjustesRecordatorio } from '../lib/recordatorios'

type Estado = 'revisando' | 'sin-soporte' | 'instalar' | 'bloqueado' | 'apagado' | 'activo'

const DIAS = Array.from({ length: 31 }, (_, i) => i + 1)

export function useRevisionMensualidades() {
  const m = useModelo()
  const mes = hoyISO().slice(0, 7)
  return useMemo(() => revisarMensualidades(m, mes), [m, mes])
}

function Instalar() {
  const p = plataforma()
  if (p === 'iphone') {
    return (
      <ol className="c-pasos-instalar">
        <li>Abre <b>control.studiomonterroso.com</b> en <b>Safari</b>.</li>
        <li>Toca <Share size={14} aria-label="Compartir" /> <b>Compartir</b> y luego <SquarePlus size={14} aria-hidden /> <b>Agregar a inicio</b>.</li>
        <li>Abre <b>Control</b> desde el ícono nuevo, entra con tu cuenta y vuelve aquí para activar los recordatorios.</li>
      </ol>
    )
  }
  if (p === 'mac') {
    return esSafari()
      ? <ol className="c-pasos-instalar"><li>En Safari: menú <b>Archivo › Agregar al Dock…</b></li><li>Abre <b>Control</b> desde el Dock y vuelve aquí para activar los recordatorios.</li></ol>
      : <ol className="c-pasos-instalar"><li>En Chrome: el ícono <b>Instalar</b> a la derecha de la barra de direcciones (o menú ⋮ › <b>Transmitir, guardar y compartir › Instalar página como app</b>).</li><li>Abre <b>Control</b> desde el Dock o Launchpad.</li></ol>
  }
  return <p className="m-texto-suave">Usa la opción «Instalar» de tu navegador para tener Control como app.</p>
}

export default function Recordatorios({ abierta, onCerrar }: { abierta: boolean; onCerrar: () => void }) {
  const { ajustes, guardarAjustes, remoto } = useDatos()
  const avisar = useAvisar()
  const r = useRevisionMensualidades()
  const [estado, setEstado] = useState<Estado>('revisando')
  const [ocupado, setOcupado] = useState(false)
  const [ultimo, setUltimo] = useState<{ dia: string; titulo: string; equipos: number } | null>(null)
  const cfg = leerAjustesRecordatorio(ajustes[LLAVE_AJUSTES])
  const mes = nombreDelMes(r.mes)

  const revisar = async () => {
    if (!soportaPush()) return setEstado(plataforma() === 'iphone' && !instalada() ? 'instalar' : 'sin-soporte')
    if (Notification.permission === 'denied') return setEstado('bloqueado')
    setEstado((await suscripcionActual().catch(() => null)) && Notification.permission === 'granted' ? 'activo' : 'apagado')
  }

  useEffect(() => {
    if (!abierta) return
    void revisar()
    if (!remoto) return
    void supabase.from('ctl_push_envios').select('dia, titulo, equipos').order('dia', { ascending: false }).limit(1).maybeSingle().then(({ data }) => setUltimo(data as typeof ultimo))
  }, [abierta, remoto])

  const hacer = async (f: () => Promise<unknown>, bien: string) => {
    setOcupado(true)
    try { await f(); avisar(bien) } catch (e) { avisar(e instanceof Error ? e.message : 'No se pudo.', 'error') } finally { setOcupado(false); void revisar() }
  }

  const cambiar = (patch: Partial<AjustesRecordatorio>) => {
    void guardarAjustes({ [LLAVE_AJUSTES]: { ...cfg, ...patch } }).then(() => avisar('Guardado.'), () => avisar('No se pudo guardar.', 'error'))
  }

  const alternarDia = (d: number) => cambiar({ dias: cfg.dias.includes(d) ? cfg.dias.filter((x) => x !== d) : [...cfg.dias, d].sort((a, b) => a - b) })

  return (
    <Ventana abierta={abierta} titulo="Recordatorios de mensualidades" subtitulo="Te avisa en el iPhone y la Mac quién todavía no te paga la mensualidad del mes." ancho="amplia" onCerrar={onCerrar}>
      <section className="c-rec-bloque" aria-labelledby="rec-mes">
        <h3 id="rec-mes" className="m-etiqueta">Así va {mes}</h3>
        <p className="m-texto-suave">{r.conMensualidad === 0 ? 'Ningún cliente cobra mensualidad este mes.' : `${r.pagaron} de ${r.conMensualidad} ${r.conMensualidad === 1 ? 'cliente ya pagó' : 'clientes ya pagaron'} la mensualidad de ${mes}.`}</p>
        {r.pendientes.length > 0 && (
          <ul className="c-lista-saldos">
            {r.pendientes.map((p) => (
              <li key={p.cliente}>
                <span><Link to={`/clientes/${encodeURIComponent(p.cliente)}`} className="c-enlace" onClick={onCerrar} title={`Abre la ficha de ${p.nombre}`}>{p.nombre}</Link>
                  <small>{p.esteMes > 0 ? ` · ${mes}: ${quetzales(p.esteMes)}` : ''}{p.mesesAtrasados > 0 ? ` · ${p.mesesAtrasados} ${p.mesesAtrasados === 1 ? 'mes atrasado' : 'meses atrasados'}: ${quetzales(p.atrasado)}` : ''}{p.aFavor > 0 ? ` · tiene ${quetzales(p.aFavor)} a favor` : ''}</small></span>
                <b>{quetzales(p.falta)}</b>
              </li>
            ))}
            <li className="c-lista-total"><span>Falta en total</span><b>{quetzales(r.total)}</b></li>
          </ul>
        )}
        {r.cubiertos.length > 0 && <p className="m-texto-suave">Pagaron por adelantado (su saldo a favor cubre la mensualidad, no se les recuerda): <b>{r.cubiertos.map((c) => `${c.nombre} (${quetzales(c.aFavor)} a favor)`).join(', ')}</b>.</p>}
      </section>

      <section className="c-rec-bloque" aria-labelledby="rec-equipo">
        <h3 id="rec-equipo" className="m-etiqueta">En este equipo</h3>
        {!remoto && <p className="c-nota">En modo de prueba no se mandan notificaciones. Entra con tu cuenta.</p>}
        {remoto && estado === 'instalar' && <><p>En el iPhone las notificaciones solo llegan si Control está en la pantalla de inicio:</p><Instalar /></>}
        {remoto && estado === 'sin-soporte' && <p className="c-nota">Este navegador no puede recibir notificaciones. En el iPhone necesitas iOS 16.4 o más; en la Mac, Safari, Chrome o Edge al día.</p>}
        {remoto && estado === 'bloqueado' && <p className="c-nota">Las notificaciones de Control están bloqueadas. {plataforma() === 'iphone' ? 'Ábrelas en Ajustes › Notificaciones › Control.' : 'Permítelas en los ajustes del sitio del navegador (o en Ajustes del Sistema › Notificaciones) y vuelve a abrir esta ventana.'}</p>}
        {remoto && estado === 'apagado' && (
          <div className="c-fila-botones">
            <button type="button" className="m-btn m-btn-primario" disabled={ocupado} onClick={() => void hacer(activarRecordatorios, 'Listo: este equipo recibirá los recordatorios.')} title="Pide permiso para notificaciones y deja este equipo anotado para los recordatorios"><Bell size={16} aria-hidden /> Activar en este equipo</button>
          </div>
        )}
        {remoto && estado === 'activo' && (
          <>
            <p className="c-rec-ok"><Bell size={16} aria-hidden /> Este equipo recibe los recordatorios.</p>
            <div className="c-fila-botones">
              <button type="button" className="m-btn m-btn-secundario" disabled={ocupado} onClick={() => void hacer(async () => { const x = await probarRecordatorio(); if (!x.equipos) throw new Error('El aviso no llegó a este equipo. Desactiva y vuelve a activar.') }, 'Prueba enviada. Debe llegar en unos segundos.')} title="Manda ahora la notificación con los pendientes de este mes, solo a este equipo"><Send size={16} aria-hidden /> Mandar una prueba</button>
              <button type="button" className="m-btn m-btn-secundario" disabled={ocupado} onClick={() => void hacer(desactivarRecordatorios, 'Este equipo ya no recibirá recordatorios.')} title="Deja de mandar recordatorios a este equipo"><BellOff size={16} aria-hidden /> Desactivar aquí</button>
            </div>
          </>
        )}
        {remoto && estado !== 'instalar' && !instalada() && plataforma() !== 'otro' && (
          <details className="c-rec-instalar"><summary>Instalar Control como app en {plataforma() === 'iphone' ? 'el iPhone' : 'la Mac'}</summary><Instalar /></details>
        )}
        {ultimo && <p className="m-texto-suave">Último recordatorio: {ultimo.dia} · {ultimo.titulo}{ultimo.equipos ? ` · llegó a ${ultimo.equipos} ${ultimo.equipos === 1 ? 'equipo' : 'equipos'}` : ''}.</p>}
      </section>

      <section className="c-rec-bloque" aria-labelledby="rec-cuando">
        <h3 id="rec-cuando" className="m-etiqueta">Cuándo avisarte</h3>
        <label className="c-casilla"><input type="checkbox" checked={cfg.activo} onChange={(e) => cambiar({ activo: e.target.checked })} title="Prende o apaga los recordatorios en todos tus equipos" /> Mandar recordatorios de mensualidades</label>
        <p className="m-texto-suave">Tus clientes pagan cualquier día, así que el aviso sale los días que marques y solo si alguien todavía no ha pagado. A quien pagó por adelantado no se le cuenta.</p>
        <div className="c-rec-dias" role="group" aria-label="Días del mes">
          {DIAS.map((d) => (
            <label key={d} className={`c-rec-dia${cfg.dias.includes(d) ? ' activo' : ''}`} title={d === 31 ? 'El último día de cada mes (28, 29, 30 o 31)' : `El día ${d} de cada mes`}>
              <input type="checkbox" checked={cfg.dias.includes(d)} disabled={!cfg.activo} onChange={() => alternarDia(d)} />
              {d === 31 ? 'Último' : d}
            </label>
          ))}
        </div>
        <label className="m-campo c-rec-hora">
          <span className="m-etiqueta">Hora (Guatemala)</span>
          <select className="m-entrada" value={cfg.hora} disabled={!cfg.activo} onChange={(e) => cambiar({ hora: Number(e.target.value) })} title="A qué hora llega el recordatorio">
            {Array.from({ length: 16 }, (_, i) => i + 6).map((h) => <option key={h} value={h}>{h < 12 ? `${h}:00 a. m.` : h === 12 ? '12:00 m.' : `${h - 12}:00 p. m.`}</option>)}
          </select>
        </label>
      </section>
    </Ventana>
  )
}
