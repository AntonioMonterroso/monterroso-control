import type { KeyboardEvent } from 'react'

export default function Pestanas<T extends string>({ valor, opciones, onCambio, etiqueta }: { valor: T; opciones: { valor: T; nombre: string; cuenta?: number }[]; onCambio: (v: T) => void; etiqueta: string }) {
  const mover = (e: KeyboardEvent<HTMLDivElement>) => {
    const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!paso) return
    e.preventDefault()
    const i = (opciones.findIndex((o) => o.valor === valor) + paso + opciones.length) % opciones.length
    onCambio(opciones[i].valor)
    e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[i]?.focus()
  }
  return (
    <div className="c-pestanas" role="tablist" aria-label={etiqueta} onKeyDown={mover}>
      {opciones.map((o) => (
        <button key={o.valor} type="button" role="tab" aria-selected={valor === o.valor} tabIndex={valor === o.valor ? 0 : -1} className="c-pestana" onClick={() => onCambio(o.valor)} title={`Ver ${o.nombre.toLowerCase()}`}>
          {o.nombre}{o.cuenta != null && <span className="c-pestana-cuenta">{o.cuenta}</span>}
        </button>
      ))}
    </div>
  )
}
