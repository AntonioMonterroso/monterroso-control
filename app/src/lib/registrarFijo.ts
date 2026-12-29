import { useAvisar } from '../componentes/Avisos'
import { useDatos } from './datos'
import { gastoDeFijo } from './panel'
import type { GastoFijo } from './tipos'

export function useRegistrarFijo() {
  const { insertar, borrar } = useDatos()
  const avisar = useAvisar()
  return async (f: GastoFijo, periodo: string) => {
    try {
      const [h] = await insertar('ctl_gastos', [gastoDeFijo(f, periodo)])
      avisar(`${f.nombre} registrado en el mes.`, 'bien', { texto: 'Deshacer', hacer: async () => { await borrar('ctl_gastos', [h.id]); avisar('Se deshizo.') } })
    } catch (e) { avisar(e instanceof Error ? e.message : 'No se pudo registrar.', 'error') }
  }
}
