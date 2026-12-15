import { Plus, Trash2, UserPlus } from 'lucide-react'
import FormCliente from './FormCliente'
import { useEffect, useState } from 'react'
import { useAvisar } from '../componentes/Avisos'
import SelectBuscable from '../componentes/SelectBuscable'
import Ventana from '../componentes/Ventana'
import { useEscribir } from '../lib/escribir'
import { leerMonto, quetzales } from '../lib/dinero'
import { hoyISO } from '../lib/fechas'
import { FORMAS, partesDeForma, problemasInscripcion, sumaPartes } from '../lib/inscripcion'
import { mensualidadEn, problemasMensualidad } from '../lib/mensualidad'
import { formDeSucursales, leerSucursales, motivoSucursales, partesAlSumar, problemasSucursales, totalesSucursales, unaOVarias, type SucursalesForm } from '../lib/sucursales'
import { useDatos } from '../lib/datos'
import { useSesion } from '../lib/sesion'
import Historia from '../componentes/Historia'
import { useModelo } from '../lib/modelo'
import { ESTADOS, type EstadoProyecto, type FormaInscripcion, type Momento, type ParteInscripcion, type Proyecto } from '../lib/tipos'

interface ParteForm { id?: string; concepto: string; momento: Momento; fecha: string; monto: string }

const aForm = (p: ParteInscripcion): ParteForm => ({ id: p.id, concepto: p.concepto, momento: p.momento, fecha: p.fecha ?? '', monto: p.monto.toFixed(2) })

export default function FormProyecto({ abierta, proyecto, clienteFijo, onCerrar }: { abierta: boolean; proyecto: Proyecto | null; clienteFijo?: string; onCerrar: () => void }) {
  const esc = useEscribir()
  const { clientes, tarifas } = useModelo()
  const avisar = useAvisar()
  const { insertar } = useDatos()
  const { correo } = useSesion()
  const [desde, setDesde] = useState(hoyISO().slice(0, 7))
  const [motivo, setMotivo] = useState('')
  const [nuevoCliente, setNuevoCliente] = useState(false)
  const [v, setV] = useState({ cliente_id: '', nombre: '', descripcion: '', estado: '' as EstadoProyecto | '', fecha_firma: '', fecha_entrega: '', inscripcion: '', mensualidad: '', dia_cobro: '', inicio: '', fin: '', unico: '' })
  const [forma, setForma] = useState<FormaInscripcion | null>(null)
  const [partes, setPartes] = useState<ParteForm[]>([])
  const [tarifaUsada, setTarifaUsada] = useState('')
  const [porSuc, setPorSuc] = useState(false)
  const [suc, setSuc] = useState<SucursalesForm>({ cantidad: '', instalacion: '', mensualidad: '', nombres: '' })
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!abierta) return
    setError(''); setOcupado(false)
    setDesde(hoyISO().slice(0, 7)); setMotivo('')
    if (proyecto) {
      setV({ cliente_id: proyecto.cliente_id, nombre: proyecto.nombre, descripcion: proyecto.descripcion ?? '', estado: proyecto.estado, fecha_firma: proyecto.fecha_firma ?? '', fecha_entrega: proyecto.fecha_entrega ?? '', inscripcion: proyecto.inscripcion_total ? proyecto.inscripcion_total.toFixed(2) : '', mensualidad: proyecto.mensualidad ? proyecto.mensualidad.toFixed(2) : '', dia_cobro: proyecto.dia_cobro ? String(proyecto.dia_cobro) : '', inicio: proyecto.mensualidad_inicio ?? '', fin: proyecto.mensualidad_fin ?? '', unico: proyecto.monto_unico ? proyecto.monto_unico.toFixed(2) : '' })
      setForma(proyecto.inscripcion_forma)
      setPartes(proyecto.partes.map(aForm))
      setPorSuc(!!proyecto.sucursales)
      setSuc(proyecto.sucursales ? formDeSucursales(proyecto.sucursales) : { cantidad: '', instalacion: '', mensualidad: '', nombres: '' })
    } else {
      setV({ cliente_id: clienteFijo ?? '', nombre: '', descripcion: '', estado: 'propuesta', fecha_firma: '', fecha_entrega: '', inscripcion: '', mensualidad: '', dia_cobro: '', inicio: '', fin: '', unico: '' })
      setForma(null)
      setPartes([])
      setPorSuc(false)
      setSuc({ cantidad: '', instalacion: '', mensualidad: '', nombres: '' })
    }
  }, [abierta, proyecto, clienteFijo])

  const total = leerMonto(v.inscripcion)
  const mensual = leerMonto(v.mensualidad)
  const cambiaMensual = !!proyecto && proyecto.mensualidad > 0 && mensual != null && Math.round(mensual * 100) !== Math.round(proyecto.mensualidad * 100)
  const partesNum: ParteInscripcion[] = partes.map((p, i) => ({ id: p.id, orden: i + 1, concepto: p.concepto, momento: p.momento, fecha: p.fecha || null, monto: leerMonto(p.monto) ?? 0 }))
  const datosMensual = { mensualidad: mensual ?? 0, dia_cobro: v.dia_cobro ? Number(v.dia_cobro) : null, mensualidad_inicio: v.inicio || null, mensualidad_fin: v.fin || null, estado: (v.estado || 'propuesta') as EstadoProyecto }
  const sucNum = porSuc ? leerSucursales(suc) : null
  const problemas = [
    ...(!v.cliente_id ? ['Elige el cliente.'] : []),
    ...(porSuc ? problemasSucursales(suc) : []),
    ...(!v.nombre.trim() ? ['Escribe el nombre del proyecto.'] : []),
    ...(total == null ? ['Revisa el monto de la inscripción.'] : problemasInscripcion(total, forma, partesNum)),
    ...(mensual == null ? ['Revisa el monto de la mensualidad.'] : problemasMensualidad(datosMensual)),
    ...((mensual ?? 0) > 0 && Number(v.dia_cobro) > 28 ? ['El día de cobro va del 1 al 28.'] : []),
    ...(leerMonto(v.unico) == null ? ['Revisa el pago único del trabajo.'] : []),
    ...(partes.some((p) => leerMonto(p.monto) == null) ? ['Revisa los montos de las partes.'] : []),
  ]

  const elegirForma = (f: FormaInscripcion) => {
    setForma(f)
    if (total && total > 0) setPartes(partesDeForma(total, f, f === 'personalizada' ? partesNum : []).map(aForm))
  }
  const cambiarTotal = (t: string) => {
    setV((x) => ({ ...x, inscripcion: t }))
    const n = leerMonto(t)
    if (n != null && forma && forma !== 'personalizada') setPartes(partesDeForma(n, forma).map(aForm))
    if (n === 0) setPartes([])
  }
  const aplicarSucursales = (f: SucursalesForm, mes = desde) => {
    const s = leerSucursales(f)
    if (!s) return
    const t = totalesSucursales(s)
    setV((x) => ({ ...x, mensualidad: t.mensualidad ? t.mensualidad.toFixed(2) : '' }))
    const antes = proyecto?.sucursales
    if (proyecto && antes) {
      // Ya cobraba por sucursal: lo instalado no cambia y cada sucursal nueva suma su instalación con fecha del mes en que rige.
      const crecen = partesAlSumar(proyecto.partes, antes, s, `${mes}-01`)
      const lista = crecen ?? proyecto.partes
      setForma(crecen && crecen.length > proyecto.partes.length ? 'personalizada' : proyecto.inscripcion_forma)
      setPartes(lista.map(aForm))
      const suma = sumaPartes(lista)
      setV((x) => ({ ...x, inscripcion: suma ? suma.toFixed(2) : '' }))
      return
    }
    cambiarTotal(t.inscripcion ? t.inscripcion.toFixed(2) : '')
  }
  const cambiarSuc = (k: keyof SucursalesForm, val: string) => {
    const f = { ...suc, [k]: val }
    setSuc(f)
    if (k !== 'nombres' || proyecto?.sucursales) aplicarSucursales(f)
  }
  const cambiarDesde = (mes: string) => {
    setDesde(mes)
    if (porSuc && proyecto?.sucursales) aplicarSucursales(suc, mes)
  }
  const nuevasSuc = porSuc && proyecto?.sucursales && sucNum ? Math.max(0, sucNum.cantidad - proyecto.sucursales.cantidad) : 0
  const alternarSuc = (si: boolean) => {
    setPorSuc(si)
    if (!si) return
    const ya = leerSucursales(suc)
    if (ya) { aplicarSucursales(suc); return }
    const f = { cantidad: '1', instalacion: total ? total.toFixed(2) : '', mensualidad: mensual ? mensual.toFixed(2) : '', nombres: suc.nombres }
    setSuc(f)
  }
  const usarTarifa = (id: string) => {
    const t = tarifas.find((x) => x.id === id)
    if (!t) return
    if (porSuc) {
      const f = { ...suc, instalacion: t.inscripcion ? t.inscripcion.toFixed(2) : '', mensualidad: t.mensualidad ? t.mensualidad.toFixed(2) : '' }
      setSuc(f)
      setV((x) => ({ ...x, nombre: x.nombre || t.nombre }))
      aplicarSucursales(f)
      return
    }
    setV((x) => ({ ...x, nombre: x.nombre || t.nombre, inscripcion: t.inscripcion ? t.inscripcion.toFixed(2) : '', mensualidad: t.mensualidad ? t.mensualidad.toFixed(2) : '' }))
    if (forma && forma !== 'personalizada') setPartes(partesDeForma(t.inscripcion, forma).map(aForm))
    else setPartes([])
  }
  const cambiarParte = (i: number, k: keyof ParteForm, val: string) => setPartes((l) => l.map((p, j) => (j === i ? { ...p, [k]: val } : p)))

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (problemas.length || ocupado) return
    setOcupado(true); setError('')
    const fin = v.estado === 'cerrado' && (mensual ?? 0) > 0 && !v.fin ? hoyISO() : v.fin || null
    const cli = clientes.find((c) => c.id === v.cliente_id)
    const datos = {
      nombre: v.nombre.trim(), clienteNombre: cli?.nombre ?? '', descripcion: v.descripcion.trim() || null, estado: (v.estado || 'propuesta') as EstadoProyecto,
      fecha_entrega: v.fecha_entrega || null, inscripcion_total: total ?? 0,
      mensualidad: mensual ?? 0, dia_cobro: (mensual ?? 0) > 0 && v.dia_cobro ? Number(v.dia_cobro) : null,
      mensualidad_inicio: (mensual ?? 0) > 0 ? v.inicio || null : null, mensualidad_fin: (mensual ?? 0) > 0 ? fin : null,
      monto_unico: leerMonto(v.unico) ?? 0,
    }
    try {
      const antes = proyecto ? mensualidadEn(proyecto, desde) : 0
      await esc.guardarProyecto(proyecto?.id ?? null, datos, { inscripcion_forma: forma, partes: partesNum.map((x) => ({ ...x, concepto: x.concepto.trim() })), fecha_firma: v.fecha_firma || null, sucursales: porSuc ? sucNum : null })
      if (proyecto && cambiaMensual) await insertar('ctl_historial', [{ tabla: 'projects', registro_id: proyecto.id, campo: 'mensualidad', desde, antes: antes.toFixed(2), despues: (mensual ?? 0).toFixed(2), motivo: motivo.trim() || motivoSucursales(proyecto.sucursales, porSuc ? sucNum : null), por: correo }])
      avisar(proyecto ? 'Proyecto guardado.' : 'Proyecto creado.')
      onCerrar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.')
      setOcupado(false)
    }
  }

  const suma = sumaPartes(partesNum)
  return (
    <Ventana abierta={abierta} ancho="amplia" titulo={proyecto ? 'Editar proyecto' : 'Nuevo proyecto'} subtitulo={proyecto?.nombre} onCerrar={onCerrar} pie={
      <>
        <button type="button" className="m-btn m-btn-fantasma" onClick={onCerrar} title="Cerrar sin guardar">Cancelar</button>
        <button type="submit" form="form-proyecto" className="m-btn m-btn-primario" disabled={problemas.length > 0 || ocupado} title={problemas[0] ?? 'Guardar el proyecto'}>{ocupado ? 'Guardando…' : proyecto ? 'Guardar cambios' : 'Crear proyecto'}</button>
      </>
    }>
      <form id="form-proyecto" className="c-form" onSubmit={enviar}>
        <div className="m-campo">
          <label htmlFor="pr-cliente">Cliente</label>
          <SelectBuscable id="pr-cliente" valor={v.cliente_id} disabled={!!clienteFijo} vacio="Elige…" onCambio={(x) => setV((y) => ({ ...y, cliente_id: x }))} opciones={clientes.filter((c) => (c.activo && !c.archivado) || c.id === v.cliente_id).map((c) => ({ valor: c.id, nombre: c.nombre }))} />
          {!clienteFijo && <button type="button" className="m-btn m-btn-secundario m-btn-sm c-btn-junto" onClick={() => setNuevoCliente(true)} title="Abre encima la ventana para crear el cliente; al guardarlo queda elegido aquí"><UserPlus size={14} aria-hidden /> Cliente nuevo</button>}
        </div>
        <div className="m-campo">
          <label htmlFor="pr-estado">Estado</label>
          <select id="pr-estado" className="m-entrada" value={v.estado} onChange={(e) => setV((x) => ({ ...x, estado: e.target.value as EstadoProyecto }))}>
            {ESTADOS.map((s) => <option key={s.valor} value={s.valor}>{s.nombre}</option>)}
          </select>
          {v.estado === 'propuesta' && <span className="m-ayuda">Mientras sea propuesta no genera cobros.</span>}
        </div>
        <div className="m-campo c-ancho">
          <label htmlFor="pr-nombre">Nombre del proyecto</label>
          <input id="pr-nombre" className="m-entrada" value={v.nombre} maxLength={200} onChange={(e) => setV((x) => ({ ...x, nombre: e.target.value }))} autoComplete="off" />
        </div>
        {!proyecto && tarifas.some((t) => t.activo && t.tipo === 'paquete') && (
          <div className="m-campo c-ancho">
            <label htmlFor="pr-tarifa">Tomar los precios de una tarifa <span className="c-opcional">(opcional)</span></label>
            <SelectBuscable id="pr-tarifa" valor={tarifaUsada} onCambio={(v) => { setTarifaUsada(v); usarTarifa(v) }} vacio="Ninguna" opciones={tarifas.filter((t) => t.activo && t.tipo === 'paquete').map((t) => ({ valor: t.id, nombre: `${t.nombre}: ${quetzales(t.inscripcion)} + ${quetzales(t.mensualidad)} al mes` }))} />
          </div>
        )}
        <div className="m-campo c-ancho">
          <label htmlFor="pr-desc">Descripción <span className="c-opcional">(opcional)</span></label>
          <textarea id="pr-desc" className="m-entrada" value={v.descripcion} maxLength={2000} onChange={(e) => setV((x) => ({ ...x, descripcion: e.target.value }))} />
        </div>
        <div className="m-campo">
          <label htmlFor="pr-firma">Fecha de firma <span className="c-opcional">(opcional)</span></label>
          <input id="pr-firma" type="date" className="m-entrada" value={v.fecha_firma} onChange={(e) => setV((x) => ({ ...x, fecha_firma: e.target.value }))} />
        </div>
        <div className="m-campo">
          <label htmlFor="pr-entrega">Fecha de entrega <span className="c-opcional">(opcional)</span></label>
          <input id="pr-entrega" type="date" className="m-entrada" value={v.fecha_entrega} onChange={(e) => setV((x) => ({ ...x, fecha_entrega: e.target.value }))} />
        </div>

        <div className="m-campo">
          <label htmlFor="pr-unico">Pago único del trabajo <span className="c-opcional">(opcional)</span></label>
          <input id="pr-unico" className="m-entrada m-num" inputMode="decimal" placeholder="Q 0.00" value={v.unico} onChange={(e) => setV((x) => ({ ...x, unico: e.target.value }))} />
          <span className="m-ayuda">El «monto» del trabajo en Monterroso World, aparte de la inscripción.</span>
        </div>
        <fieldset className="c-bloque c-ancho">
          <legend>Sucursales</legend>
          <label className="c-casilla" title="La inscripción y la mensualidad salen de multiplicar el precio por el número de sucursales">
            <input type="checkbox" checked={porSuc} onChange={(e) => alternarSuc(e.target.checked)} /> Cobrar por sucursal
            <span className="m-ayuda">La inscripción y la mensualidad se calculan solas: número de sucursales × precio de cada una.</span>
          </label>
          {porSuc && (
            <div className="c-form c-form-interno">
              <div className="m-campo">
                <label htmlFor="pr-suc-n">Número de sucursales</label>
                <input id="pr-suc-n" type="number" min={1} max={200} step={1} className="m-entrada m-num" value={suc.cantidad} onChange={(e) => cambiarSuc('cantidad', e.target.value)} />
                {proyecto?.sucursales && suc.cantidad && Number(suc.cantidad) !== proyecto.sucursales.cantidad && <span className="m-ayuda">Antes eran {unaOVarias(proyecto.sucursales.cantidad)}. Abajo eliges desde qué mes rige la nueva mensualidad{nuevasSuc > 0 && (sucNum?.instalacion ?? 0) > 0 ? '; la instalación de cada sucursal nueva se cobra ese mes' : ''}.</span>}
              </div>
              <div className="m-campo">
                <label htmlFor="pr-suc-i">Instalación por sucursal</label>
                <input id="pr-suc-i" className="m-entrada m-num" inputMode="decimal" placeholder="Q 0.00" value={suc.instalacion} onChange={(e) => cambiarSuc('instalacion', e.target.value)} />
              </div>
              <div className="m-campo">
                <label htmlFor="pr-suc-m">Mensualidad por sucursal</label>
                <input id="pr-suc-m" className="m-entrada m-num" inputMode="decimal" placeholder="Q 0.00" value={suc.mensualidad} onChange={(e) => cambiarSuc('mensualidad', e.target.value)} />
              </div>
              <div className="m-campo c-ancho">
                <label htmlFor="pr-suc-nom">Nombres de las sucursales <span className="c-opcional">(opcional, una por renglón)</span></label>
                <textarea id="pr-suc-nom" className="m-entrada" rows={3} maxLength={6000} value={suc.nombres} onChange={(e) => cambiarSuc('nombres', e.target.value)} />
              </div>
              {sucNum && (nuevasSuc > 0 && sucNum.instalacion > 0
                ? <p className="c-nota c-ancho">{nuevasSuc === 1 ? 'Sucursal nueva' : `${nuevasSuc} sucursales nuevas`}: se suma {quetzales(sucNum.instalacion * nuevasSuc)} de instalación como otra parte de la inscripción, y la mensualidad pasa a {quetzales(totalesSucursales(sucNum).mensualidad)}.</p>
                : <p className="c-nota c-ancho">{unaOVarias(sucNum.cantidad)}: inscripción {quetzales(totalesSucursales(sucNum).inscripcion)} y mensualidad {quetzales(totalesSucursales(sucNum).mensualidad)}.</p>)}
            </div>
          )}
        </fieldset>

        <fieldset className="c-bloque c-ancho">
          <legend>Inscripción</legend>
          <div className="m-campo">
            <label htmlFor="pr-insc">Monto de la inscripción</label>
            <input id="pr-insc" className="m-entrada m-num" inputMode="decimal" placeholder="Q 0.00" value={v.inscripcion} readOnly={porSuc} onChange={(e) => cambiarTotal(e.target.value)} />
            {porSuc && <span className="m-ayuda">Sale de las sucursales; cámbiala arriba.</span>}
          </div>
          {(total ?? 0) > 0 && (
            <>
              <div className="c-formas" role="radiogroup" aria-label="Cómo se divide la inscripción">
                {FORMAS.map((f) => (
                  <button key={f.valor} type="button" role="radio" aria-checked={forma === f.valor} className="c-forma" onClick={() => elegirForma(f.valor)} title={f.ayuda}>
                    <b>{f.nombre}</b><span>{f.ayuda}</span>
                  </button>
                ))}
              </div>
              {!forma && <p className="c-nota">Elige cómo se divide: no hay una forma por defecto.</p>}
              {forma && (
                <div className="c-partes">
                  {partes.map((p, i) => (
                    <div key={i} className="c-parte">
                      <div className="m-campo">
                        <label htmlFor={`pt-c-${i}`}>Concepto</label>
                        <input id={`pt-c-${i}`} className="m-entrada" value={p.concepto} maxLength={120} disabled={forma !== 'personalizada'} onChange={(e) => cambiarParte(i, 'concepto', e.target.value)} />
                      </div>
                      <div className="m-campo">
                        <label htmlFor={`pt-m-${i}`}>Cuándo</label>
                        <select id={`pt-m-${i}`} className="m-entrada" value={p.momento} disabled={forma !== 'personalizada'} onChange={(e) => cambiarParte(i, 'momento', e.target.value)}>
                          <option value="firma">Al firmar</option>
                          <option value="entrega">Al entregar</option>
                          <option value="fecha">En una fecha</option>
                        </select>
                      </div>
                      {p.momento === 'fecha' && (
                        <div className="m-campo">
                          <label htmlFor={`pt-f-${i}`}>Fecha</label>
                          <input id={`pt-f-${i}`} type="date" className="m-entrada" value={p.fecha} onChange={(e) => cambiarParte(i, 'fecha', e.target.value)} />
                        </div>
                      )}
                      <div className="m-campo">
                        <label htmlFor={`pt-x-${i}`}>Monto</label>
                        <input id={`pt-x-${i}`} className="m-entrada m-num" inputMode="decimal" value={p.monto} disabled={forma !== 'personalizada'} onChange={(e) => cambiarParte(i, 'monto', e.target.value)} />
                      </div>
                      {forma === 'personalizada' && partes.length > 1 && (
                        <button type="button" className="m-icono-btn c-quitar" onClick={() => setPartes((l) => l.filter((_, j) => j !== i))} aria-label={`Quitar la parte ${i + 1}`} title="Quitar esta parte"><Trash2 aria-hidden /></button>
                      )}
                    </div>
                  ))}
                  <div className="c-partes-pie">
                    {forma === 'personalizada' && (
                      <button type="button" className="m-btn m-btn-secundario m-btn-sm" onClick={() => setPartes((l) => [...l, { concepto: `Inscripción, parte ${l.length + 1}`, momento: 'fecha', fecha: '', monto: '' }])} title="Agregar otra parte de pago"><Plus size={14} aria-hidden /> Agregar parte</button>
                    )}
                    <span className={suma === total ? 'c-cuadra' : 'c-no-cuadra'}>Suman {quetzales(suma)} de {quetzales(total ?? 0)}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </fieldset>

        <fieldset className="c-bloque c-ancho">
          <legend>Mensualidad</legend>
          <div className="c-form c-form-interno">
            <div className="m-campo">
              <label htmlFor="pr-mens">Monto mensual</label>
              <input id="pr-mens" className="m-entrada m-num" inputMode="decimal" placeholder="Q 0.00" value={v.mensualidad} readOnly={porSuc} onChange={(e) => setV((x) => ({ ...x, mensualidad: e.target.value }))} />
              {porSuc && <span className="m-ayuda">Sale de las sucursales; cámbiala arriba.</span>}
            </div>
            {cambiaMensual && (
              <>
                <div className="m-campo">
                  <label htmlFor="pr-desde">Rige desde (mes)</label>
                  <input id="pr-desde" type="month" className="m-entrada" value={desde} onChange={(e) => cambiarDesde(e.target.value)} />
                  <span className="m-ayuda">Los meses antes siguen con {quetzales(proyecto ? mensualidadEn(proyecto, desde) : 0)}.</span>
                </div>
                <div className="m-campo">
                  <label htmlFor="pr-motivo">Por qué cambia <span className="c-opcional">(opcional)</span></label>
                  <input id="pr-motivo" className="m-entrada" maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
                </div>
              </>
            )}
            {proyecto && (proyecto.cambiosMensualidad?.length ?? 0) > 0 && <div className="c-ancho"><Historia cambios={proyecto.cambiosMensualidad!} monto /></div>}
            {(mensual ?? 0) > 0 && (
              <>
                <div className="m-campo">
                  <label htmlFor="pr-dia">Día de cobro</label>
                  <input id="pr-dia" type="number" min={1} max={28} className="m-entrada m-num" value={v.dia_cobro} onChange={(e) => setV((x) => ({ ...x, dia_cobro: e.target.value }))} />
                  <span className="m-ayuda">Del 1 al 28, como en Monterroso World.</span>
                </div>
                <div className="m-campo">
                  <label htmlFor="pr-ini">Empieza</label>
                  <input id="pr-ini" type="date" className="m-entrada" value={v.inicio} onChange={(e) => setV((x) => ({ ...x, inicio: e.target.value }))} />
                </div>
                <div className="m-campo">
                  <label htmlFor="pr-fin">Termina <span className="c-opcional">(opcional)</span></label>
                  <input id="pr-fin" type="date" className="m-entrada" value={v.fin} onChange={(e) => setV((x) => ({ ...x, fin: e.target.value }))} />
                  {v.estado === 'cerrado' && !v.fin && <span className="m-ayuda">Al cerrar sin fecha de fin, termina hoy.</span>}
                </div>
              </>
            )}
          </div>
        </fieldset>
        {problemas.length > 0 && <p className="c-nota c-ancho">{problemas[0]}</p>}
        {error && <p className="c-error c-ancho" role="alert">{error}</p>}
      </form>
      <FormCliente abierta={nuevoCliente} cliente={null} onCerrar={() => setNuevoCliente(false)} onGuardado={(c) => { setV((y) => ({ ...y, cliente_id: c.id })); setNuevoCliente(false) }} />
    </Ventana>
  )
}
