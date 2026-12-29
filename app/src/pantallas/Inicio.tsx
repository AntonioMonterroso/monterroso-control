import { useEntradas } from '../lib/usos'
import { nombreForma } from '../lib/pagosDestino'
import Pasos from '../componentes/Pasos'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Tabla from '../componentes/Tabla'
import Ciudad, { BotonCiudad } from '../componentes/Ciudad'
import PanelDinero from '../componentes/PanelDinero'
import TodoElMenu from '../componentes/TodoElMenu'
import { AJUSTES, MENUS, MODOS } from '../lib/menu'
import { porPagar } from '../lib/panel'
import { quetzales } from '../lib/dinero'
import { cobrosDeVentas, porCobrarTienda } from '../lib/tiendaPagos'
import { fechaCorta, nombreMes, partes } from '../lib/fechas'
import { movimientos, rangoMes, resultado } from '../lib/finanzas'
import { useModelo } from '../lib/modelo'
import { lineasPresupuesto } from '../lib/presupuesto'
import { useCobros, useHoy } from '../lib/usos'
import Barra from './presupuesto/Barra'
import ParaNoOlvidar from './desarrollo/ParaNoOlvidar'

export default function Inicio() {
  const m = useModelo()
  const hoy = useHoy()
  const periodo = hoy.slice(0, 7)
  const [a, mes] = partes(hoy)
  const [negocio, setNegocio] = useState('')
  const [desde, hasta] = rangoMes(periodo)
  const movs = useMemo(() => movimientos(m, desde, hasta, hoy), [m, desde, hasta, hoy])
  const cobros = useCobros()
  const r = resultado(movs, negocio || undefined)
  const salarioId = m.negocios.find((n) => n.clave === 'salario')?.id
  const canelaId = m.negocios.find((n) => n.clave === 'canela')?.id
  const negocioDe = (c: (typeof cobros)[number]) => (c.tipo === 'salario' ? salarioId : m.clientes.find((x) => x.id === c.cliente_id)?.negocio_id)
  const cobrosNeg = cobros.filter((c) => !negocio || negocioDe(c) === negocio)
  const pedidos = !negocio || negocio === canelaId ? cobrosDeVentas(m.ventas.filter((v) => v.fecha <= hasta), m.partesTienda).filter((c) => c.saldo > 0) : []
  const clave = m.negocios.find((n) => n.id === negocio)?.clave
  const modo = MODOS.find((x) => x.id === (clave ?? 'todo')) ?? MODOS[0]
  const menuRutas = MENUS[modo.id].flatMap((g) => g.enlaces)
  const rutaDe = (nombre: string, otra: string) => menuRutas.find((e) => e.nombre === nombre)?.a ?? otra
  const mesTexto = nombreMes(a, mes).split(' ')[0].toLowerCase()
  const lineas = lineasPresupuesto(m.categorias, m.presupuestos, movs, periodo, negocio || null).filter((l) => l.plan > 0 || l.real > 0)
  const cliente = (id: string) => m.clientes.find((c) => c.id === id)?.nombre ?? ''
  const entradas = useEntradas()
  const ultimos = entradas.filter((e) => !negocio || e.negocio_id === negocio).slice(0, 5)
  const activos = m.negocios.filter((n) => n.activo)

  return (
    <>
      <div className="c-cabeza">
        <div><span className="m-etiqueta">{nombreMes(a, mes)}</span><h1 className="erp-titulo">Inicio</h1><Pasos /><BotonCiudad que="ciudad" /></div>
      </div>
      <div className="c-chips" role="group" aria-label="Negocio">
        <button type="button" className="m-chip" aria-pressed={!negocio} onClick={() => setNegocio('')} title="Ver todos los negocios juntos">Todos</button>
        {activos.map((n) => <button key={n.id} type="button" className="m-chip" aria-pressed={negocio === n.id} onClick={() => setNegocio(n.id)} title={`Ver solo ${n.nombre}`}>{n.nombre}</button>)}
      </div>

      <Ciudad periodo={periodo} enfoque={clave ?? null} onElegir={(k) => setNegocio(k ? m.negocios.find((n) => n.clave === k)?.id ?? '' : '')} />

      <PanelDinero key={negocio} cobros={cobrosNeg} tienda={porCobrarTienda(pedidos)} pedidos={pedidos.length} pagar={porPagar(m, periodo, negocio ? [negocio] : undefined)} r={r} periodo={periodo} hasta={hasta} mes={mesTexto}
        rutas={{ cobros: clave === 'canela' ? '/tienda/pagos' : rutaDe('Lo que me deben', clave === 'salario' ? '/salario' : '/cobros'), pagos: rutaDe('Pagos que recibí', clave === 'salario' ? '/salario/recibidos' : '/pagos'), gastos: rutaDe('Gastos', '/gastos'), utilidad: clave === 'sa' ? '/sa/estados' : '/reportes' }} />

      <ParaNoOlvidar limite={5} ocultarVacio />

      <TodoElMenu nombre={clave ? modo.largo : 'Control'} periodo={periodo} grupos={clave ? MENUS[modo.id] : [...MENUS.todo, { titulo: 'Ajustes', enlaces: AJUSTES }]} />

      {!negocio && (
        <Tabla
          titulo="Por negocio"
          filas={activos}
          clave={(n) => n.id}
          vacio="Sin negocios."
          columnas={[
            { titulo: 'Negocio', principal: true, valor: (n) => <Link to={MODOS.find((x) => x.id === n.clave)?.a ?? '/'} className="c-enlace" title={`Abre el resumen de ${n.nombre}`}>{n.nombre}</Link>, orden: (n) => n.nombre.toLowerCase() },
            { titulo: 'Ingresos', num: true, valor: (n) => quetzales(resultado(movs, n.id).ingresos) },
            { titulo: 'Gastos', num: true, valor: (n) => quetzales(resultado(movs, n.id).gastos) },
            { titulo: 'Utilidad', num: true, valor: (n) => { const u = resultado(movs, n.id).utilidad; return <span className={u < 0 ? 'm-negativo' : undefined}>{quetzales(u)}</span> } },
          ]}
          pie={<tr><td>Total</td><td className="m-num">{quetzales(r.ingresos)}</td><td className="m-num">{quetzales(r.gastos)}</td><td className="m-num">{quetzales(r.utilidad)}</td></tr>}
        />
      )}

      <div className="c-dos">
        <section>
          <h2 className="m-seccion-titulo">Presupuesto del mes</h2>
          {lineas.length === 0 ? (
            <div className="m-vacio c-vacio-chico"><b>Sin presupuesto este mes</b><span>Ponlo en <Link to={rutaDe('Presupuesto', '/presupuestos')}>{clave && clave !== 'sa' ? 'Presupuesto' : 'Presupuestos'}</Link>.</span></div>
          ) : (
            <ul className="c-lista-presupuesto">
              {lineas.map((l) => (
                <li key={l.categoria.id}>
                  <div><span>{l.categoria.nombre}<small> · {l.categoria.tipo === 'ingreso' ? 'ingreso' : 'gasto'}</small></span><span className="m-cifra">{quetzales(l.real)} <small>de {quetzales(l.plan)}</small></span></div>
                  <Barra avance={l.avance} tipo={l.categoria.tipo} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <div className="c-ficha-cabeza">
            <h2 className="m-seccion-titulo">Pagos que recibí</h2>
            <Link to={rutaDe('Pagos que recibí', '/pagos')} className="m-btn m-btn-secundario m-btn-sm" title="Abre el historial completo de pagos recibidos">Ver todos</Link>
          </div>
          {ultimos.length === 0 ? <div className="m-vacio c-vacio-chico"><b>Todavía no hay pagos</b></div> : (
            <ul className="c-lista-saldos">
              {ultimos.map((e) => (
                <li key={e.id}>
                  <span>{e.cliente_id ? <Link to={`/clientes/${encodeURIComponent(e.cliente_id)}`} className="c-enlace">{cliente(e.cliente_id)}</Link> : e.tipo === 'tienda' ? 'Hogar Canela' : 'Mi salario'}<small> · {e.concepto} · {fechaCorta(e.fecha)} · {e.forma === 'anticipo' ? 'del saldo a favor' : nombreForma(e.forma).toLowerCase()}</small></span>
                  <b className="m-cifra">{quetzales(e.monto)}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {m.clientes.length === 0 && (
        <section className="m-tarjeta c-primeros">
          <h2 className="m-seccion-titulo">Para empezar</h2>
          <ol>
            <li>Crea tu primer cliente en <Link to="/clientes">Clientes</Link> y asígnale un proyecto.</li>
            <li>Registra tus gastos fijos en <Link to="/gastos">Gastos</Link>.</li>
            <li>Pon tu salario en <Link to="/salario">Salario</Link> y tu presupuesto en <Link to="/presupuestos">Presupuestos</Link>.</li>
          </ol>
        </section>
      )}
    </>
  )
}
