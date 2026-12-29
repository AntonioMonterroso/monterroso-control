import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { pendientes, totalSaldo, type Cobro } from '../lib/cobros'
import { quetzales } from '../lib/dinero'
import { fechaCorta } from '../lib/fechas'
import type { Resultado } from '../lib/finanzas'
import { useModelo } from '../lib/modelo'
import { cierreDelMes, sumaMontos, type PorPagar } from '../lib/panel'
import { useRegistrarFijo } from '../lib/registrarFijo'
import { useHoy } from '../lib/usos'
import { VentanaPago } from '../pantallas/cobros/Ventanas'

export interface RutasPanel { pagos: string; cobros: string; gastos: string; utilidad: string }

const CORTO = 3

export function Cambio({ ahora, antes, mesAntes, alReves }: { ahora: number; antes: number; mesAntes: string; alReves?: boolean }) {
  if (antes === 0 && ahora === 0) return <span className="c-rn-cambio" data-tono="igual"><Minus aria-hidden />igual que {mesAntes}</span>
  if (antes === 0) return <span className="c-rn-cambio" data-tono="igual"><Minus aria-hidden />{mesAntes} en cero</span>
  const pct = Math.round(((ahora - antes) / Math.abs(antes)) * 100)
  if (pct === 0) return <span className="c-rn-cambio" data-tono="igual"><Minus aria-hidden />igual que {mesAntes}</span>
  const sube = pct > 0
  const bueno = alReves ? !sube : sube
  return (
    <span className="c-rn-cambio" data-tono={bueno ? 'bien' : 'mal'}>
      {sube ? <ArrowUpRight aria-hidden /> : <ArrowDownRight aria-hidden />}
      {Math.abs(pct)} % vs {mesAntes}
    </span>
  )
}

function Lista({ filas, vacio, pie }: { filas: { id: string; nodo: ReactNode }[]; vacio: string; pie: ReactNode }) {
  const [todas, setTodas] = useState(false)
  const sobran = filas.length - CORTO
  return (
    <>
      {filas.length ? <ul>{(todas ? filas : filas.slice(0, CORTO)).map((f) => <li key={f.id}>{f.nodo}</li>)}</ul> : <p className="c-panel-vacio">{vacio}</p>}
      <div className="c-panel-pie">
        {sobran > 0 && <button type="button" className="c-enlace" aria-expanded={todas} onClick={() => setTodas((v) => !v)} title={todas ? 'Deja solo los más urgentes' : 'Muestra los demás aquí mismo'}>{todas ? 'Ver menos' : `Ver ${sobran} más`}</button>}
        {pie}
      </div>
    </>
  )
}

export default function PanelDinero({ cobros, tienda = 0, pedidos = 0, pagar, r, antes, mesAntes = '', rutas, periodo, hasta, mes }: {
  cobros: Cobro[]; tienda?: number; pedidos?: number; pagar: PorPagar[]; r: Resultado; antes?: Resultado; mesAntes?: string; rutas: RutasPanel; periodo: string; hasta: string; mes: string
}) {
  const m = useModelo()
  const hoy = useHoy()
  const registrarFijo = useRegistrarFijo()
  const [pago, setPago] = useState<Cobro | null>(null)
  const [ocupado, setOcupado] = useState('')
  const lista = pendientes(cobros).filter((c) => c.saldo > 0 && (!c.vence || c.vence <= hasta))
  const deCobros = totalSaldo(lista)
  const cobrar = sumaMontos([deCobros, tienda])
  const totalPagar = sumaMontos(pagar.map((x) => x.monto))
  const vencidos = lista.filter((c) => c.estado === 'vencido').length
  const atrasados = pagar.filter((x) => x.fecha < hoy).length
  const cierre = cierreDelMes(r.ingresos, r.gastos, deCobros, totalPagar)
  const negocio = (id: string) => m.negocios.find((n) => n.id === id)?.nombre ?? ''
  const varios = new Set(pagar.map((x) => x.negocio_id)).size > 1

  const filasCobrar = [
    ...lista.map((c) => ({ id: c.clave, nodo: (
      <>
        <span className="c-panel-quien">
          {c.tipo === 'salario' ? <Link to="/salario" className="c-enlace">Mi salario</Link> : <Link to={`/clientes/${encodeURIComponent(c.cliente_id ?? '')}`} className="c-enlace">{m.clientes.find((x) => x.id === c.cliente_id)?.nombre ?? 'Cliente'}</Link>}
          <small>{c.concepto}{c.pagado > 0 ? ' · pago parcial' : ''}</small>
          {c.vence && <small data-tono={c.estado === 'vencido' ? 'mal' : undefined}>{c.estado === 'vencido' ? 'venció' : 'vence'} {fechaCorta(c.vence)}</small>}
        </span>
        <span className="c-panel-monto"><b>{quetzales(c.saldo)}</b><button type="button" className="c-enlace" onClick={() => setPago(c)} title="Abre la ventana para registrar este pago">Registrar pago</button></span>
      </>
    ) })),
    ...(tienda > 0 ? [{ id: 'tienda', nodo: (
      <>
        <span className="c-panel-quien"><b>Pedidos de la tienda</b><small>{pedidos} {pedidos === 1 ? 'pedido sin pagar completo' : 'pedidos sin pagar completo'}</small></span>
        <span className="c-panel-monto"><b>{quetzales(tienda)}</b><Link to="/tienda/pagos" className="c-enlace" title="Abre los pagos de pedidos">Ver pedidos</Link></span>
      </>
    ) }] : []),
  ]

  const filasPagar = pagar.map((x) => ({ id: x.id, nodo: (
    <>
      <span className="c-panel-quien"><b>{x.nombre}</b><small>{x.tipo === 'fijo' ? 'Gasto fijo' : 'Cuota del mes'}{varios ? ` · ${negocio(x.negocio_id)}` : ''}</small><small data-tono={x.fecha < hoy ? 'mal' : undefined}>{x.fecha < hoy ? 'tocaba' : 'toca'} {fechaCorta(x.fecha)}</small></span>
      <span className="c-panel-monto"><b>{quetzales(x.monto)}</b>{x.fijo
        ? <button type="button" className="c-enlace" disabled={ocupado === x.id} onClick={async () => { setOcupado(x.id); await registrarFijo(x.fijo!, periodo); setOcupado('') }} title="Anota este gasto fijo como pagado en el mes; se puede deshacer">Ya lo pagué</button>
        : <Link to="/deudas" className="c-enlace" title="Abre Deudas y tarjeta para registrar la cuota">Pagar cuota</Link>}</span>
    </>
  ) }))

  return (
    <div className="c-panel-marco">
      <div className="c-panel">
        <section className="c-panel-queda" aria-labelledby="pd-queda">
          <h2 id="pd-queda">Te queda en {mes}</h2>
          <Link to={rutas.utilidad} className="c-panel-total" title="Abre el reporte de utilidad"><span className={r.utilidad < 0 ? 'm-negativo' : undefined}>{quetzales(r.utilidad)}</span></Link>
          <dl>
            <div><dt><Link to={rutas.pagos} title="Abre lo que entró">Entró</Link></dt><dd><b>{quetzales(r.ingresos)}</b>{antes && <Cambio ahora={r.ingresos} antes={antes.ingresos} mesAntes={mesAntes} />}</dd></div>
            <div><dt><Link to={rutas.gastos} title="Abre los gastos">Gastos</Link></dt><dd><b>{quetzales(r.gastos)}</b>{antes && <Cambio ahora={r.gastos} antes={antes.gastos} mesAntes={mesAntes} alReves />}</dd></div>
            {antes && <div><dt>Utilidad</dt><dd><Cambio ahora={r.utilidad} antes={antes.utilidad} mesAntes={mesAntes} /></dd></div>}
          </dl>
          {periodo >= hoy.slice(0, 7) && (lista.length > 0 || pagar.length > 0) && <p>Si cobras y pagas todo lo de aquí, te quedarían <b className={cierre < 0 ? 'm-negativo' : undefined}>{quetzales(cierre)}</b>.{tienda > 0 ? ' Los pedidos de la tienda ya cuentan en lo que entró.' : ''}</p>}
        </section>
        <section aria-labelledby="pd-cobrar">
          <h2 id="pd-cobrar">Por cobrar</h2>
          <Link to={rutas.cobros} className="c-panel-total" title="Abre todo lo que te deben"><span>{quetzales(cobrar)}</span></Link>
          <p className="c-panel-nota">{vencidos ? <span data-tono="mal">{vencidos} {vencidos === 1 ? 'vencido' : 'vencidos'}</span> : 'nada vencido'} · hasta fin de {mes}</p>
          <Lista filas={filasCobrar} vacio="Nadie te debe este mes." pie={<Link to={rutas.cobros} className="c-enlace" title="Abre la lista completa de cobros">Ver todo lo que me deben</Link>} />
        </section>
        <section aria-labelledby="pd-pagar">
          <h2 id="pd-pagar">Por pagar</h2>
          <Link to={rutas.gastos} className="c-panel-total" title="Abre los gastos"><span>{quetzales(totalPagar)}</span></Link>
          <p className="c-panel-nota">{atrasados ? <span data-tono="mal">{atrasados} con fecha pasada</span> : 'nada atrasado'} · gastos fijos y cuotas</p>
          <Lista filas={filasPagar} vacio="No hay gastos fijos ni cuotas pendientes." pie={<Link to={rutas.gastos} className="c-enlace" title="Abre los gastos para anotar uno nuevo">Ver gastos</Link>} />
        </section>
      </div>
      <VentanaPago cobro={pago} onCerrar={() => setPago(null)} />
    </div>
  )
}
