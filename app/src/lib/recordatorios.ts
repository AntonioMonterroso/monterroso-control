import { revisarMes, type ProyectoMensual, type Revision } from '../../../supabase/functions/_shared/mensualidades.ts'
import type { Anticipo } from './anticipos'
import type { Cambio } from './historial'
import type { CobroGuardado, Cliente, Pago, Proyecto } from './tipos'

export { leerAjustesRecordatorio, mensajeRecordatorio, nombreDelMes, AJUSTES_RECORDATORIO, type AjustesRecordatorio, type Revision, type ClientePendiente } from '../../../supabase/functions/_shared/mensualidades.ts'

/** La llave en `settings.data` donde se guardan los días y la hora de los recordatorios. */
export const LLAVE_AJUSTES = 'ctlRecordatorios'

export function proyectosMensuales(proyectos: Proyecto[], clientes: Pick<Cliente, 'id' | 'nombre'>[]): ProyectoMensual[] {
  const nombre = new Map(clientes.map((c) => [c.id, c.nombre]))
  return proyectos.map((p) => ({
    id: p.id,
    cliente: p.cliente_id,
    clienteNombre: nombre.get(p.cliente_id) ?? p.cliente_id,
    nombre: p.nombre,
    mensualidad: p.mensualidad,
    dia: p.dia_cobro,
    inicio: p.mensualidad_inicio,
    fin: p.mensualidad_fin,
    cobra: p.estado !== 'propuesta',
    cambios: (p.cambiosMensualidad ?? []).map((c: Cambio) => ({ desde: c.desde, antes: c.antes, despues: c.despues, creado: c.creado })),
  }))
}

export function revisarMensualidades(m: { proyectos: Proyecto[]; clientes: Pick<Cliente, 'id' | 'nombre'>[]; pagos: Pago[]; cobros: CobroGuardado[]; anticipos: Anticipo[] }, mes: string): Revision {
  return revisarMes({
    proyectos: proyectosMensuales(m.proyectos, m.clientes),
    pagos: m.pagos.map((p) => ({ clave: p.cobro_clave, monto: p.monto, anticipo: p.anticipo_id ?? null })),
    ajustes: m.cobros.filter((g) => g.tipo !== 'extra').map((g) => ({ clave: g.clave, monto: g.monto, saldado: g.saldado })),
    anticipos: m.anticipos.map((a) => ({ id: a.id, cliente: a.cliente_id, proyecto: a.proyecto_id, monto: a.monto, devuelto: a.devuelto_monto ?? 0, estado: a.estado })),
  }, mes)
}
