import type { Paso } from './pasos'

const FILTROS = /^\/(cobros|pagos|reportes)$|^\/(dev|musica|diseno)\/(cobros|pagos)$|^\/(tienda|salario)\/recibidos$/
const MAS_DATOS = /^\/(gastos|impuestos|desarrollo)$|^\/(dev|musica|diseno|tienda|salario)\/gastos$|^\/sa\/(socios|tramites)$/
const SIN_LISTA = /^\/(dev|musica|diseno|marca|mundo|asistente-web|sa|tienda|salario)?$|^\/d\//

export interface Comunes { filtros: boolean; opciones: boolean; masDatos: boolean }

export function comunesDe(ruta: string): Comunes {
  return { filtros: FILTROS.test(ruta), opciones: !SIN_LISTA.test(ruta), masDatos: MAS_DATOS.test(ruta) }
}

export const TEXTOS = {
  filtros: 'En el teléfono, toca «Filtros» para escoger qué ver; el número dice cuántos tienes puestos. En la computadora están siempre a la vista.',
  opciones: 'En el teléfono, toca «Opciones» arriba de una lista para ordenarla, juntarla, marcar varias o sacarla a Excel o PDF.',
  masDatos: 'Al agregar, primero sale lo necesario. Toca «Más datos» para llenar lo opcional; se queda como lo dejes.',
}

export function pasosComunes(ruta: string): Paso[] {
  const c = comunesDe(ruta)
  return (Object.keys(TEXTOS) as (keyof typeof TEXTOS)[]).filter((k) => c[k]).map((k) => ({ texto: TEXTOS[k] }))
}
