import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'

export default function Filtros({ activos, children }: { activos: number; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false)
  const id = useId()
  return (
    <div className="c-filtros" data-abierto={abierto ? 'si' : 'no'}>
      <button type="button" className="m-btn m-btn-secundario c-filtros-boton" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto(!abierto)} title={abierto ? 'Esconde los filtros; los que pusiste siguen puestos' : 'Muestra los filtros para ver solo lo que buscas'}>
        <SlidersHorizontal size={16} aria-hidden /> Filtros{activos > 0 && <span className="c-filtros-n" aria-label={`${activos} puestos`}>{activos}</span>} <ChevronDown size={16} className="c-filtros-flecha" aria-hidden />
      </button>
      <div id={id} className="c-filtros-dim">{children}</div>
    </div>
  )
}
