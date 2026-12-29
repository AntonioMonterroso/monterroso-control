const COLORES = ['#a8321a', '#2f5d46', '#7a5a1e', '#4b4742', '#8a3a4c', '#5c6130', '#6d4630', '#36584f', '#93491c', '#5a5148']

export function iniciales(n: string): string {
  const w = n.split(/\s+/).filter((x) => x.length > 2 && !['del', 'las', 'los'].includes(x.toLowerCase()))
  return ((w[0]?.[0] ?? n[0] ?? '?') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase()
}

export function colorDe(n: string): string {
  let h = 0
  for (const ch of n.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return COLORES[h % COLORES.length]
}

export default function Avatar({ nombre }: { nombre: string }) {
  return <span className="c-avatar" style={{ background: colorDe(nombre) }} aria-hidden>{iniciales(nombre)}</span>
}
