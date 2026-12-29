import { comunesDe, TEXTOS } from '../lib/comunes'
import type { Capitulo, GuiaVideo, Pieza } from './tipos'

export function capComun(g: GuiaVideo): Capitulo | null {
  const c = comunesDe(g.ruta)
  const claves = (Object.keys(TEXTOS) as (keyof typeof TEXTOS)[]).filter((k) => c[k])
  if (!claves.length) return null
  const nombre = { filtros: 'Filtros', opciones: 'Opciones', masDatos: 'Más datos' }
  const piezas: Pieza[] = [{ k: 'botones', l: claves.map((k) => ({ t: nombre[k], g: k })) }]
  return { t: `${g.caps.length + 1} · Lo que está guardado en un botón`, e0: { titulo: g.menu, piezas }, tomas: claves.map((k) => ({ t: TEXTOS[k], en: k, ms: 5200 })) }
}
