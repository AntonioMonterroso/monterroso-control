import { ArrowLeft, ArrowRight, Building2, SlidersVertical } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Mundo } from '../ciudad/mundo'
import { CLAVES_CIUDAD, datosCiudad, type ClaveCiudad } from '../lib/ciudad'
import { quetzales } from '../lib/dinero'
import { movimientos, rangoMes } from '../lib/finanzas'
import { MODOS } from '../lib/menu'
import { useModelo } from '../lib/modelo'
import { useSesion } from '../lib/sesion'
import { cobrosDeVentas, porCobrarTienda } from '../lib/tiendaPagos'
import { useCobros, useEntradas, useHoy } from '../lib/usos'
import { cambiarVerCiudad, useVerCiudad } from '../lib/verCiudad'

const NOMBRE: Record<ClaveCiudad, string> = { dev: 'Dev Studio', musica: 'Música', diseno: 'Diseño', canela: 'Hogar Canela', salario: 'Salario', sa: 'S.A.' }

const TEXTO = { ciudad: ['Esconder ciudad', 'Ver ciudad'], edificio: ['Esconder edificio', 'Ver edificio'], estudio: ['Esconder estudio', 'Ver estudio'] }

export function BotonCiudad({ que }: { que: keyof typeof TEXTO }) {
  const ve = useVerCiudad()
  const { prueba } = useSesion()
  const art = que === 'ciudad' ? 'la ciudad' : `el ${que}`
  return (
    <button type="button" className="m-btn m-btn-secundario m-btn-sm c-btn-pasos c-ciudad-boton" aria-expanded={ve} onClick={() => cambiarVerCiudad(!ve, !prueba)} title={ve ? `Esconde ${art} de todas las pantallas; se queda así hasta que lo cambies` : `Muestra ${art} arriba del panel; se queda así hasta que lo cambies`}>
      {que === 'estudio' ? <SlidersVertical size={16} aria-hidden /> : <Building2 size={16} aria-hidden />} {TEXTO[que][ve ? 0 : 1]}
    </button>
  )
}

interface Props { periodo: string; enfoque: ClaveCiudad | null; onElegir?: (k: ClaveCiudad | null) => void }

export default function Ciudad(p: Props) {
  return useVerCiudad() ? <Escenario {...p} /> : null
}

function Escenario({ periodo, enfoque, onElegir }: Props) {
  const m = useModelo()
  const hoy = useHoy()
  const cobros = useCobros(periodo)
  const entradas = useEntradas()
  const [desde, hasta] = rangoMes(periodo)
  const datos = useMemo(() => {
    const salario = m.negocios.find((n) => n.clave === 'salario')?.id
    return datosCiudad({
      negocios: m.negocios,
      negocioDe: (c) => (c.tipo === 'salario' ? salario : m.clientes.find((x) => x.id === c.cliente_id)?.negocio_id),
      cobros, entradas, movs: movimientos(m, desde, hasta, hoy),
      tiendaDebe: porCobrarTienda(cobrosDeVentas(m.ventas.filter((v) => v.fecha <= hasta), m.partesTienda)),
      ventas: m.ventas, tramites: m.tramites,
    }, periodo, hasta)
  }, [m, cobros, entradas, periodo, desde, hasta, hoy])

  const caja = useRef<HTMLDivElement>(null)
  const etiquetas = useRef(new Map<ClaveCiudad, HTMLElement>())
  const elegir = useRef(onElegir)
  elegir.current = onElegir
  const [mundo, setMundo] = useState<Mundo | null>(null)
  const [fallo, setFallo] = useState(false)
  const antes = useRef<{ periodo: string; cobrado: Record<string, number> } | null>(null)

  useEffect(() => {
    let vivo = true
    import('../ciudad/mundo').then((x) => { const w = x.elMundo(); if (vivo) setMundo(w) }).catch(() => { if (vivo) setFallo(true) })
    return () => { vivo = false }
  }, [])

  const conElegir = !!onElegir
  useEffect(() => { mundo?.datos(datos) }, [mundo, datos])
  useEffect(() => { mundo?.enfocar(enfoque) }, [mundo, enfoque])
  useEffect(() => {
    if (!mundo || !caja.current) return
    return mundo.entrar({ caja: caja.current, etiquetas: etiquetas.current, onElegir: conElegir ? (k) => elegir.current?.(k) : null })
  }, [mundo, conElegir])
  useEffect(() => {
    const cobrado = Object.fromEntries(CLAVES_CIUDAD.map((k) => [k, datos[k].cobrado]))
    const a = antes.current
    if (mundo && a?.periodo === periodo) for (const k of CLAVES_CIUDAD) if (cobrado[k] > a.cobrado[k]) mundo.pulso(k)
    antes.current = { periodo, cobrado }
  }, [mundo, datos, periodo])

  if (fallo) return <p className="c-ciudad-fallo" role="status">Este navegador no pudo abrir la ciudad. Los mismos datos están en el panel de abajo.</p>

  const modo = enfoque ? MODOS.find((x) => x.id === enfoque) : undefined
  return (
    <figure className="c-ciudad" data-enfoque={enfoque ?? undefined} data-lista={mundo ? '' : undefined}>
      <div className="c-ciudad-caja" ref={caja} role="group" aria-label={enfoque ? `Edificio de ${NOMBRE[enfoque]}` : 'Ciudad con un edificio por cada negocio'}>
        {onElegir && CLAVES_CIUDAD.filter((k) => datos[k].activo).map((k) => {
          const d = datos[k]
          return (
            <button key={k} type="button" className="c-ciudad-et" inert={!!enfoque || !mundo} ref={(n) => { if (n) etiquetas.current.set(k, n); else etiquetas.current.delete(k) }} onClick={() => onElegir(k)} title={`Acerca el edificio de ${NOMBRE[k]} y muestra solo sus números`}>
              <span>{NOMBRE[k]}{d.faro && <i role="img" aria-label="tiene un cobro vencido" />}<small>{k === 'sa' ? (d.tramites ? `${d.tramites[0]} de ${d.tramites[1]} trámites` : 'en construcción') : quetzales(d.entro)}</small></span>
            </button>
          )
        })}
        {onElegir && enfoque && (
          <div className="c-ciudad-mandos">
            <button type="button" className="m-btn m-btn-secundario m-btn-sm" onClick={() => onElegir(null)} title="Aleja la cámara y vuelve a mostrar todos los negocios"><ArrowLeft size={16} aria-hidden /> Toda la ciudad</button>
            {modo && <Link to={modo.a} className="m-btn m-btn-secundario m-btn-sm" title={`Abre el resumen de ${NOMBRE[enfoque]}`}>Abrir resumen <ArrowRight size={16} aria-hidden /></Link>}
          </div>
        )}
      </div>
      <figcaption>
        {enfoque === 'sa'
          ? datos.sa.tramites ? `Ventanas encendidas: ${datos.sa.tramites[0]} de ${datos.sa.tramites[1]} trámites hechos. La grúa se va cuando estén todos.` : 'La grúa se va cuando tengas tus trámites hechos.'
          : <>Ventanas encendidas: lo que ya te pagaron de lo que toca cobrar en el mes.{(enfoque ? datos[enfoque].faro : CLAVES_CIUDAD.some((k) => datos[k].faro)) && <> <i aria-hidden /> Faro rojo: hay un cobro vencido.</>}</>}
      </figcaption>
    </figure>
  )
}
