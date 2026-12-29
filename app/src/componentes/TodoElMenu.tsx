import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { saldoAnticipo } from '../lib/anticipos'
import { pendientes, totalSaldo, type Cobro } from '../lib/cobros'
import { quetzales } from '../lib/dinero'
import { periodoDe, rangoMes, saldoDeuda } from '../lib/finanzas'
import { lugaresDinero } from '../lib/lugares'
import type { Grupo } from '../lib/menu'
import { useModelo } from '../lib/modelo'
import { sumaMontos } from '../lib/panel'
import { cobrosDeVentas, porCobrarTienda } from '../lib/tiendaPagos'
import type { ClaveNegocio } from '../lib/tipos'
import { useAvisosDev, useCobros, useEntradas, useHoy } from '../lib/usos'

const cuantos = (n: number, uno: string, varios: string) => (n ? `${n} ${n === 1 ? uno : varios}` : '')

function useDatosMenu(periodo: string): Record<string, string> {
  const m = useModelo()
  const hoy = useHoy()
  const cobros = useCobros(periodo)
  const entradas = useEntradas()
  const avisos = useAvisosDev()
  const hasta = rangoMes(periodo)[1]
  const id = (k: ClaveNegocio) => m.negocios.find((n) => n.clave === k)?.id
  const negocioDe = (c: Cobro) => (c.tipo === 'salario' ? id('salario') : m.clientes.find((x) => x.id === c.cliente_id)?.negocio_id)
  const debe = pendientes(cobros).filter((c) => !c.vence || c.vence <= hasta)
  const tienda = porCobrarTienda(cobrosDeVentas(m.ventas.filter((v) => v.fecha <= hasta), m.partesTienda))
  const monto = (n: number) => (n ? quetzales(n) : '')
  const pagos = (n?: string) => cuantos(entradas.filter((e) => periodoDe(e.fecha) === periodo && (!n || e.negocio_id === n)).length, 'este mes', 'este mes')
  const gastos = (n?: string) => monto(sumaMontos(m.gastos.filter((g) => periodoDe(g.fecha) === periodo && (!n || g.negocio_id === n)).map((g) => g.monto)))
  const plan = (n?: string) => (m.presupuestos.some((p) => p.periodo === periodo && (!n || p.negocio_id === n)) ? '' : 'sin poner')
  const d: Record<string, string> = {
    '/cobros': monto(sumaMontos([totalSaldo(debe), tienda])),
    '/pagos': pagos(),
    '/gastos': gastos(),
    '/presupuestos': plan(),
    '/cuentas': monto(lugaresDinero(m, entradas, hoy).total),
    '/saldo-a-favor': monto(sumaMontos(m.anticipos.map((a) => saldoAnticipo(a, m.pagos)))),
    '/deudas': monto(sumaMontos(m.deudas.filter((x) => x.activo).map((x) => saldoDeuda(x, m.movimientos)))),
    '/contratos': cuantos(m.contratos.length, 'contrato', 'contratos'),
    '/documentos': cuantos(m.documentos.length, 'documento', 'documentos'),
    '/desarrollo': cuantos(avisos.length, 'aviso', 'avisos'),
    '/tienda/pagos': monto(tienda),
    '/tienda/recibidos': pagos(id('canela')),
    '/tienda/gastos': gastos(id('canela')),
    '/tienda/presupuesto': plan(id('canela')),
    '/tienda/pedidos': cuantos(m.ventas.filter((v) => periodoDe(v.fecha) === periodo).length, 'este mes', 'este mes'),
    '/tienda/productos': cuantos(m.productos.filter((p) => p.activo).length, 'activo', 'activos'),
    '/salario/recibidos': pagos(id('salario')),
    '/salario/gastos': gastos(id('salario')),
    '/salario/presupuesto': plan(id('salario')),
    '/sa/socios': cuantos(m.socios.length, 'socio', 'socios'),
    '/sa/bancos': cuantos(m.bancos.filter((b) => b.activo).length, 'cuenta', 'cuentas'),
    '/sa/tramites': cuantos(m.tramites.filter((x) => x.estado !== 'hecho' && x.estado !== 'no_aplica').length, 'pendiente', 'pendientes'),
    '/sa/recordatorios': cuantos(m.recordatorios.filter((x) => x.activo).length, 'activo', 'activos'),
    '/negocios': cuantos(m.negocios.filter((n) => n.activo).length, 'activo', 'activos'),
  }
  for (const k of ['dev', 'musica', 'diseno'] as const) {
    const n = id(k)
    const suyos = m.clientes.filter((c) => c.negocio_id === n)
    const ids = new Set(suyos.map((c) => c.id))
    const base = k === 'dev' ? '' : `/${k}`
    d[`/${k}/cobros`] = monto(totalSaldo(debe.filter((c) => negocioDe(c) === n)))
    d[`/${k}/pagos`] = pagos(n)
    d[`/${k}/gastos`] = gastos(n)
    d[`/${k}/presupuesto`] = plan(n)
    d[`${base}/clientes`] = cuantos(suyos.filter((c) => c.activo && !c.archivado).length, 'activo', 'activos')
    d[`${base}/proyectos`] = cuantos(m.proyectos.filter((p) => p.estado === 'en_curso' && ids.has(p.cliente_id)).length, 'en curso', 'en curso')
  }
  return d
}

export default function TodoElMenu({ grupos, periodo, nombre }: { grupos: Grupo[]; periodo: string; nombre: string }) {
  const datos = useDatosMenu(periodo)
  const de = nombre === 'Sociedad anónima' ? `la ${nombre}` : nombre
  const lugar = window.location.pathname
  return (
    <nav className="c-todo" aria-label={`Todo lo de ${de}`}>
      <h2 className="m-seccion-titulo">Todo lo de {de}</h2>
      <div className="c-todo-grupos">
        {grupos.map((g) => (
          <section key={g.titulo} aria-label={g.titulo}>
            <h3>{g.titulo}</h3>
            <ul>
              {g.enlaces.filter((e) => e.a !== lugar).map((e) => (
                <li key={e.a}><Link to={e.a} title={`Abre ${e.nombre}`}>{e.icono}<span>{e.nombre}</span>{datos[e.a] && <small>{datos[e.a]}</small>}<ChevronRight aria-hidden /></Link></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </nav>
  )
}
