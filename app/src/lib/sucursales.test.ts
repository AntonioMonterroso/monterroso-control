import { describe, expect, it } from 'vitest'
import { proyectoDeWorld, type ExtraProyecto } from './puente'
import { detalleSucursales, leerSucursales, motivoSucursales, nombresDeTexto, partesAlSumar, problemasSucursales, sucursalesAExtra, sucursalesDeExtra, totalesSucursales } from './sucursales'
import type { WProject } from './world'

describe('sucursales', () => {
  it('multiplica instalación y mensualidad por el número de sucursales', () => {
    expect(totalesSucursales({ cantidad: 2, instalacion: 750, mensualidad: 250 })).toEqual({ inscripcion: 1500, mensualidad: 500 })
    expect(totalesSucursales({ cantidad: 3, instalacion: 0.1, mensualidad: 0.2 })).toEqual({ inscripcion: 0.3, mensualidad: 0.6 })
  })

  it('lee el formulario', () => {
    expect(leerSucursales({ cantidad: '2', instalacion: 'Q 750', mensualidad: '250.00', nombres: ' Bella Aurora \n\nSantander ' })).toEqual({ cantidad: 2, instalacion: 750, mensualidad: 250, nombres: ['Bella Aurora', 'Santander'] })
    expect(leerSucursales({ cantidad: '0', instalacion: '750', mensualidad: '250', nombres: '' })).toBeNull()
    expect(leerSucursales({ cantidad: '1.5', instalacion: '750', mensualidad: '250', nombres: '' })).toBeNull()
  })

  it('avisa lo que falta o no cuadra', () => {
    expect(problemasSucursales({ cantidad: '2', instalacion: '750', mensualidad: '250', nombres: '' })).toEqual([])
    expect(problemasSucursales({ cantidad: '', instalacion: '750', mensualidad: '250', nombres: '' })[0]).toMatch(/cuántas sucursales/)
    expect(problemasSucursales({ cantidad: '1', instalacion: '750', mensualidad: '250', nombres: 'A\nB' })).toEqual(['Pusiste 2 nombres y es 1 sucursal.'])
    expect(problemasSucursales({ cantidad: '2', instalacion: 'abc', mensualidad: '250', nombres: '' })).toEqual(['Revisa la instalación por sucursal.'])
  })

  it('quita renglones vacíos de los nombres', () => {
    expect(nombresDeTexto('a\n  \nb\n')).toEqual(['a', 'b'])
  })

  it('un trabajo sin sucursales sigue igual', () => {
    expect(sucursalesDeExtra(undefined)).toBeNull()
    expect(sucursalesDeExtra({ sucursales: null })).toBeNull()
    expect(sucursalesAExtra(null)).toEqual({ sucursales: null, sucursal_instalacion: null, sucursal_mensualidad: null, sucursales_nombres: [] })
  })

  it('lee lo guardado aunque los montos vengan como texto', () => {
    expect(sucursalesDeExtra({ sucursales: 2, sucursal_instalacion: '750.00', sucursal_mensualidad: '250.00', sucursales_nombres: ['Santander', 3, ''] })).toEqual({ cantidad: 2, instalacion: 750, mensualidad: 250, nombres: ['Santander'] })
  })

  it('muestra el detalle solo si el total cuadra', () => {
    const s = { cantidad: 2, instalacion: 750, mensualidad: 250, nombres: [] }
    expect(detalleSucursales(s, 1500, 500)).toEqual({ inscripcion: '2 sucursales × Q 750.00', mensualidad: '2 sucursales × Q 250.00' })
    expect(detalleSucursales(s, 1500, 600).mensualidad).toBeNull()
    expect(detalleSucursales(null, 1500, 500)).toEqual({ inscripcion: null, mensualidad: null })
  })

  it('explica por qué cambia la mensualidad', () => {
    const dos = { cantidad: 2, instalacion: 750, mensualidad: 250, nombres: [] }
    expect(motivoSucursales(dos, { ...dos, cantidad: 3 })).toBe('Pasa de 2 sucursales a 3 sucursales.')
    expect(motivoSucursales(dos, { ...dos, mensualidad: 300 })).toBe('La mensualidad por sucursal pasa de Q 250.00 a Q 300.00.')
    expect(motivoSucursales(null, dos)).toBe('Cobra por sucursal: 2 sucursales × Q 250.00.')
    expect(motivoSucursales(dos, dos)).toBeNull()
  })

  it('el trabajo de World trae sus sucursales y conserva los totales', () => {
    const w = { id: 'p1', title: 'Sistema', client: 'El Pico Chulo', status: 'active', month: '2026-12', due_date: null, amount: 0, currency: 'GTQ', site_url: null, notes: null, checklist: [], setup_fee: 1500, monthly_fee: 500, billing_day: 15, monthly_start: '2027-01', monthly_end: null, account_id: null } as unknown as WProject
    const x = { id: 'x1', project_id: 'p1', inscripcion_forma: null, partes: [], fecha_firma: null, notas_tecnicas: null, sucursales: 2, sucursal_instalacion: 750, sucursal_mensualidad: 250, sucursales_nombres: [] } as ExtraProyecto
    const p = proyectoDeWorld(w, x)
    expect(p.mensualidad).toBe(500)
    expect(p.inscripcion_total).toBe(1500)
    expect(p.sucursales).toEqual({ cantidad: 2, instalacion: 750, mensualidad: 250, nombres: [] })
    expect(proyectoDeWorld(w).sucursales).toBeNull()
  })
})

describe('sucursal nueva', () => {
  const dos = { cantidad: 2, instalacion: 750, mensualidad: 250, nombres: ['Bella Aurora', 'Santander'] }
  const pagada = [{ id: 'a', orden: 1, concepto: 'Inscripción', momento: 'firma' as const, fecha: null, monto: 1500 }]

  it('agrega la instalación de la sucursal nueva como otra parte con su fecha', () => {
    const r = partesAlSumar(pagada, dos, { ...dos, cantidad: 3, nombres: [...dos.nombres, 'San Felipe'] }, '2027-03-01')
    expect(r).toEqual([
      { id: 'a', orden: 1, concepto: 'Inscripción', momento: 'firma', fecha: null, monto: 1500 },
      { orden: 2, concepto: 'Instalación sucursal San Felipe', momento: 'fecha', fecha: '2027-03-01', monto: 750 },
    ])
  })

  it('sin nombre usa el número de la sucursal', () => {
    const r = partesAlSumar(pagada, dos, { ...dos, cantidad: 4 }, '2027-03-01')
    expect(r?.map((p) => p.concepto)).toEqual(['Inscripción', 'Instalación sucursal 3', 'Instalación sucursal 4'])
  })

  it('no toca la inscripción si no hay sucursales nuevas', () => {
    expect(partesAlSumar(pagada, dos, dos, '2027-03-01')).toBeNull()
    expect(partesAlSumar(pagada, dos, { ...dos, cantidad: 1 }, '2027-03-01')).toBeNull()
    expect(partesAlSumar(pagada, null, { ...dos, cantidad: 3 }, '2027-03-01')).toBeNull()
  })
})
