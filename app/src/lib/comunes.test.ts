import { describe, expect, it } from 'vitest'
import { camposExtra, type Campo } from '../componentes/FormRegistro'
import { comunesDe, pasosComunes } from './comunes'

const c = (k: string, x: Partial<Campo> = {}): Campo => ({ k, etiqueta: k, tipo: 'texto', ...x })

describe('datos opcionales de los formularios', () => {
  const campos = [c('nombre', { requerido: true }), c('a'), c('b'), c('n'), c('destino', { principal: true }), c('activo', { tipo: 'casilla' }), c('cond', { visible: () => true })]
  it('guarda lo opcional vacío y deja a la vista lo importante', () => {
    expect(camposExtra(campos, {})).toEqual(['a', 'b', 'n'])
  })
  it('un opcional que ya tiene valor siempre queda a la vista', () => {
    expect(camposExtra([...campos, c('z')], { a: 'x' })).toEqual(['b', 'n', 'z'])
  })
  it('con pocos opcionales, o sin ninguno obligatorio, no esconde nada', () => {
    expect(camposExtra(campos, { a: 'x' })).toEqual([])
    expect(camposExtra([c('x'), c('a'), c('b'), c('d')], {})).toEqual([])
  })
})

describe('pasos que se repiten', () => {
  it('cada pantalla explica solo los botones que tiene', () => {
    expect(comunesDe('/cobros')).toEqual({ filtros: true, opciones: true, masDatos: false })
    expect(comunesDe('/tienda/pagos').filtros).toBe(false)
    expect(comunesDe('/musica/gastos').masDatos).toBe(true)
    expect(pasosComunes('/')).toEqual([])
    expect(pasosComunes('/musica')).toEqual([])
  })
})
