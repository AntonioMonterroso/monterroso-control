import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Mundo, Sala } from '../ciudad/mundo'
import { parteCobrada } from '../lib/ciudad'
import { totalSaldo, type Cobro } from '../lib/cobros'
import { agujaGastos, canalesDe, TIRAS, type Canal } from '../lib/consola'
import { quetzales } from '../lib/dinero'
import { fechaCorta } from '../lib/fechas'
import { periodoDe, rangoMes, type Resultado } from '../lib/finanzas'
import { useModelo } from '../lib/modelo'
import { useCobros, useEntradas } from '../lib/usos'
import { useVerCiudad } from '../lib/verCiudad'
import { VentanaPago } from '../pantallas/cobros/Ventanas'
import Estado from './Estado'

const CORTO = 3
const SALAS: { id: Sala; nombre: string; titulo: string }[] = [
  { id: 'consola', nombre: 'Consola', titulo: 'Mira la consola: cada fader es un proyecto y lo que ya te pagaron' },
  { id: 'cuarto', nombre: 'Cuarto de grabación', titulo: 'Pasa al cuarto de grabación y mira en qué va cada proyecto' },
]

interface PropsEscena { canales: Canal[]; cobrado: number; gastado: number; sala: Sala; elegido: string | null; onSala: (s: Sala) => void; onCanal: (id: string) => void }

function Escena({ canales, cobrado, gastado, sala, elegido, onSala, onCanal }: PropsEscena) {
  const caja = useRef<HTMLDivElement>(null)
  const tocar = useRef(onCanal)
  tocar.current = onCanal
  const [mundo, setMundo] = useState<Mundo | null>(null)
  const [fallo, setFallo] = useState(false)
  const grabando = canales.some((c) => c.estado === 'en_curso')

  useEffect(() => {
    let vivo = true
    const letra = document.fonts.load('700 40px "Instrument Sans"').catch(() => [])
    Promise.all([import('../ciudad/mundo'), letra]).then(([x]) => { const w = x.elMundo(); if (vivo) setMundo(w) }).catch(() => { if (vivo) setFallo(true) })
    return () => { vivo = false }
  }, [])
  useEffect(() => { mundo?.consola({ canales, cobrado, gastado, grabando }) }, [mundo, canales, cobrado, gastado, grabando])
  useEffect(() => { mundo?.sala(sala) }, [mundo, sala])
  useEffect(() => { mundo?.canal(elegido) }, [mundo, elegido])
  useEffect(() => {
    if (!mundo || !caja.current) return
    return mundo.entrar({ caja: caja.current, etiquetas: new Map(), onElegir: null, onCanal: (id) => tocar.current(id) })
  }, [mundo])

  if (fallo) return <p className="c-ciudad-fallo" role="status">Este navegador no pudo abrir el estudio. Los proyectos están en la lista.</p>
  return (
    <figure className="c-ciudad" data-lista={mundo ? '' : undefined}>
      <div className="c-ciudad-caja" ref={caja} role="img" aria-label="Estudio de grabación con un canal por cada proyecto" />
      <div className="c-estudio-salas" role="group" aria-label="Parte del estudio">
        {SALAS.map((s) => <button key={s.id} type="button" aria-pressed={sala === s.id} onClick={() => onSala(s.id)} title={s.titulo}>{s.nombre}</button>)}
      </div>
      <figcaption>
        {sala === 'consola'
          ? <>Cada fader sube con lo que te pagan de lo acordado.{canales.some((c) => c.vencido) && <> <i aria-hidden /> Luz roja: hay un cobro vencido.</>}</>
          : grabando ? 'El letrero «GRABANDO» está encendido porque tienes proyectos en curso.' : 'El letrero «GRABANDO» se enciende cuando tienes un proyecto en curso.'}
      </figcaption>
    </figure>
  )
}

export default function Estudio({ periodo, r }: { periodo: string; r: Resultado }) {
  const m = useModelo()
  const ve = useVerCiudad()
  const cobros = useCobros(periodo)
  const entradas = useEntradas()
  const [sala, setSala] = useState<Sala>('consola')
  const [elegido, setElegido] = useState<string | null>(null)
  const [todos, setTodos] = useState(false)
  const [pago, setPago] = useState<Cobro | null>(null)
  const lista = useRef<HTMLUListElement>(null)
  const hasta = rangoMes(periodo)[1]
  const negocio = m.negocios.find((n) => n.clave === 'musica')?.id
  const clientes = useMemo(() => m.clientes.filter((c) => c.negocio_id === negocio).map((c) => c.id), [m.clientes, negocio])
  const canales = useMemo(() => canalesDe(m.proyectos, cobros, clientes, hasta), [m.proyectos, cobros, clientes, hasta])
  const cobrado = useMemo(() => {
    const entro = entradas.filter((e) => negocio && e.negocio_id === negocio && periodoDe(e.fecha) === periodo).reduce((s, e) => s + Math.round(e.monto * 100), 0) / 100
    return parteCobrada(entro, totalSaldo(cobros.filter((c) => clientes.includes(c.cliente_id) && (!c.vence || c.vence <= hasta))))
  }, [entradas, negocio, periodo, cobros, clientes, hasta])
  const cliente = (id: string) => m.clientes.find((c) => c.id === id)?.nombre ?? ''
  const visibles = todos ? canales : canales.slice(0, CORTO)
  const dinero = !ve || sala === 'consola'

  const deLaConsola = (id: string) => {
    if (canales.findIndex((c) => c.id === id) >= CORTO) setTodos(true)
    setElegido((x) => (x === id ? null : id))
  }
  useEffect(() => {
    if (elegido) lista.current?.querySelector('[data-elegido]')?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [elegido])

  return (
    <div className="c-estudio" data-ve={ve ? '' : undefined}>
      {ve && <Escena canales={canales} cobrado={cobrado} gastado={agujaGastos(r.gastos, r.ingresos)} sala={sala} elegido={elegido} onSala={setSala} onCanal={deLaConsola} />}
      <section className="c-estudio-lista" aria-labelledby="es-lista">
        <h2 id="es-lista">{ve && sala === 'consola' ? 'Canales' : 'Proyectos'}</h2>
        {canales.length ? (
          <ul ref={lista}>
            {visibles.map((c) => {
              const abierto = elegido === c.id
              return (
                <li key={c.id} data-elegido={abierto ? '' : undefined}>
                  <button type="button" className="c-estudio-fila" aria-expanded={abierto} onClick={() => setElegido(abierto ? null : c.id)} title={abierto ? 'Cierra las opciones de este proyecto' : ve && sala === 'consola' ? 'Enciende su canal y muestra lo que puedes hacer' : 'Muestra lo que puedes hacer con este proyecto'}>
                    <span className="c-estudio-quien"><b>{c.nombre}</b><small>{cliente(c.cliente_id)}</small></span>
                    {dinero && <span className="c-estudio-monto">{c.acordado > 0 ? <><b>{quetzales(c.pagado)}</b><small>de {quetzales(c.acordado)}</small></> : <small>sin cobros todavía</small>}</span>}
                    {!dinero && <span className="c-estudio-monto">{c.estado ? <Estado valor={c.estado} /> : <small>sin proyecto</small>}{c.entrega && <small>entrega {fechaCorta(c.entrega)}</small>}</span>}
                    {dinero && c.acordado > 0 && <span className="c-estudio-pista" aria-hidden><i style={{ transform: `scaleX(${c.parte})` }} /></span>}
                  </button>
                  {abierto && (
                    <div className="c-estudio-mas">
                      {c.siguiente && <p>{c.siguiente.concepto}: <b>{quetzales(c.siguiente.saldo)}</b>{c.siguiente.vence && <span data-tono={c.siguiente.estado === 'vencido' ? 'mal' : undefined}>, {c.siguiente.estado === 'vencido' ? 'venció' : 'vence'} {fechaCorta(c.siguiente.vence)}</span>}</p>}
                      {c.siguiente && <button type="button" className="m-btn m-btn-primario m-btn-sm" onClick={() => setPago(c.siguiente)} title="Abre la ventana para registrar este pago">Registrar pago</button>}
                      {c.proyecto_id
                        ? <Link className="m-btn m-btn-secundario m-btn-sm" to={`/proyectos/${encodeURIComponent(c.proyecto_id)}`} title="Abre la ficha del proyecto; ahí cambias su estado">Abrir proyecto</Link>
                        : <Link className="m-btn m-btn-secundario m-btn-sm" to={`/clientes/${encodeURIComponent(c.cliente_id)}`} title="Abre la ficha del cliente">Abrir cliente</Link>}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="c-estudio-vacio">Todavía no hay proyectos de música. Cuando agregues uno, aquí aparece su canal.</p>
        )}
        <div className="c-panel-pie">
          {canales.length > CORTO && <button type="button" className="c-enlace" aria-expanded={todos} onClick={() => setTodos((v) => !v)} title={todos ? 'Deja solo los primeros' : 'Muestra los demás aquí mismo'}>{todos ? 'Ver menos' : `Ver ${canales.length - CORTO} más`}</button>}
          {clientes.length ? <Link to="/musica/proyectos" className="c-enlace" title="Abre la lista completa de proyectos de música">Todos los proyectos</Link> : <Link to="/musica/clientes" className="c-enlace" title="Abre los clientes de música para agregar el primero">Agregar un cliente</Link>}
        </div>
        {ve && canales.length > TIRAS && <p className="c-estudio-vacio">En la consola caben los primeros {TIRAS}; aquí están todos.</p>}
      </section>
      <VentanaPago cobro={pago} onCerrar={() => setPago(null)} />
    </div>
  )
}
