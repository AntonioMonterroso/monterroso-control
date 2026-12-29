import { X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { cobraPrimero, faltaHasta, type Cobro } from '../lib/cobros'
import { quetzales } from '../lib/dinero'
import { fechaCorta } from '../lib/fechas'
import { rangoMes } from '../lib/finanzas'
import { useModelo } from '../lib/modelo'
import { cobrosDeVentas, porCobrarTienda } from '../lib/tiendaPagos'
import { useCobros, useHoy } from '../lib/usos'
import { VentanaPago } from '../pantallas/cobros/Ventanas'

export default function BarraCobros() {
  const m = useModelo()
  const hoy = useHoy()
  const cobros = useCobros()
  const lugar = useLocation()
  const [abierta, setAbierta] = useState(false)
  const [pagar, setPagar] = useState<Cobro | null>(null)
  const caja = useRef<HTMLElement>(null)
  const boton = useRef<HTMLButtonElement>(null)
  const cerrarRef = useRef<HTMLButtonElement>(null)
  const hasta = rangoMes(hoy.slice(0, 7))[1]
  const tienda = porCobrarTienda(cobrosDeVentas(m.ventas.filter((v) => v.fecha <= hasta), m.partesTienda))
  const falta = faltaHasta(cobros, tienda, hasta)
  const lista = cobraPrimero(cobros, hasta, 4)
  const vencidos = cobros.some((c) => c.estado === 'vencido')
  const texto = falta > 0 ? `Te deben ${quetzales(falta)}` : 'Nadie te debe este mes'

  const cerrar = useCallback((regresa: boolean) => {
    flushSync(() => setAbierta(false))
    if (regresa) boton.current?.focus({ preventScroll: true })
  }, [])

  useLayoutEffect(() => {
    const medir = () => { if (boton.current) caja.current?.style.setProperty('--isla-w', `${Math.ceil(boton.current.offsetWidth)}px`) }
    medir()
    void document.fonts?.ready.then(medir)
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [texto, vencidos])

  useEffect(() => { setAbierta(false) }, [lugar.pathname])

  useEffect(() => {
    if (!abierta) return
    cerrarRef.current?.focus({ preventScroll: true })
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(true) }
    const afuera = (e: PointerEvent) => { if (e.target instanceof Node && !caja.current?.contains(e.target)) cerrar(false) }
    window.addEventListener('keydown', tecla)
    document.addEventListener('pointerdown', afuera)
    return () => { window.removeEventListener('keydown', tecla); document.removeEventListener('pointerdown', afuera) }
  }, [abierta, cerrar])

  const nombre = (c: Cobro) => (c.tipo === 'salario' ? 'Mi salario' : m.clientes.find((x) => x.id === c.cliente_id)?.nombre ?? 'Cliente')
  const negocio = (c: Cobro) => {
    const id = m.clientes.find((x) => x.id === c.cliente_id)?.negocio_id
    return c.tipo === 'salario' ? 'Salario' : m.negocios.find((n) => n.id === id)?.nombre ?? ''
  }

  return (
    <>
      <section ref={caja} className="c-isla" data-abierta={abierta ? 'si' : 'no'} aria-label="Lo que te deben">
        <button ref={boton} type="button" className="c-isla-pastilla" inert={abierta} aria-expanded={abierta} aria-controls="isla-lista" onClick={() => setAbierta(true)} title="Abre lo más urgente por cobrar">
          {vencidos && <i aria-hidden />}
          <span>{texto}</span>
          {vencidos && <span className="sr-only">, hay cobros vencidos</span>}
        </button>
        <div id="isla-lista" className="c-isla-lista" inert={!abierta}>
          <header><h2>Cobra primero</h2><button ref={cerrarRef} type="button" onClick={() => cerrar(true)} aria-label="Cerrar" title="Cierra esta lista (Esc)"><X aria-hidden /></button></header>
          <ul>
            {lista.map((c) => (
              <li key={c.clave}>
                <span className="c-isla-quien"><b>{nombre(c)}</b><small>{c.concepto}</small><small>{negocio(c)}{c.vence && <> · <span className="c-isla-fecha">{c.estado === 'vencido' ? 'venció' : 'vence'} {fechaCorta(c.vence)}</span></>}</small></span>
                <span className="c-isla-monto"><b>{quetzales(c.saldo)}</b><button type="button" onClick={() => { setAbierta(false); setPagar(c) }} title={`Registra un pago de ${nombre(c)}`}>Registrar pago</button></span>
              </li>
            ))}
            {tienda > 0 && <li><span className="c-isla-quien"><b>Pedidos de la tienda</b><small>Hogar Canela</small></span><span className="c-isla-monto"><b>{quetzales(tienda)}</b><Link to="/tienda/pagos" title="Abre los pagos de pedidos">Ver pedidos</Link></span></li>}
            {!lista.length && tienda <= 0 && <li>No hay cobros pendientes este mes.</li>}
          </ul>
          <Link className="c-isla-todo" to="/cobros" onClick={() => setAbierta(false)} title="Abre la lista completa de lo que te deben">Ver todo lo que me deben</Link>
        </div>
      </section>
      <VentanaPago cobro={pagar} onCerrar={() => setPagar(null)} />
    </>
  )
}
