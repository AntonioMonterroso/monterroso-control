import { capsResumen } from '../resumen'
import type { Capitulo, GuiaVideo, Pieza } from '../tipos'

const salas = (on: number): Pieza => ({ k: 'pestanas', on, l: [{ t: 'Consola', g: 'consola' }, { t: 'Cuarto de grabación', g: 'cuarto' }] })
const canales: Pieza[] = [
  { k: 'subtitulo', t: 'Canales' },
  { k: 'tabla', cab: ['Proyecto', 'Pagado', 'Acordado'], filas: [{ c: ['Sencillo de estudio', 'Q 1,500.00', 'Q 3,000.00'], g: 'canal' }, { c: ['Mezcla de tres temas', 'Q 900.00', 'Q 900.00'] }] },
]
const estados: Pieza[] = [
  { k: 'subtitulo', t: 'Proyectos' },
  { k: 'tabla', g: 'estados', cab: ['Proyecto', 'Estado'], filas: [{ c: ['Sencillo de estudio', 'En curso'] }, { c: ['Mezcla de tres temas', 'Entregado'] }] },
]

const estudio: Capitulo = {
  t: '1 · La consola y el cuarto de grabación',
  e0: { etiqueta: 'Resumen · Noviembre 2026', titulo: 'Música', acciones: [{ t: 'Esconder estudio', g: 'esconder' }], piezas: [salas(0), ...canales] },
  tomas: [
    { t: 'En la consola cada fader es un proyecto: sube con lo que te pagan de lo acordado.', en: 'consola', ms: 4600 },
    { t: 'Toca un canal para encenderlo y ver qué sigue.', en: 'canal', clic: true, luego: { piezas: [salas(0), ...canales, { k: 'botones', l: [{ t: 'Registrar pago', g: 'pagar' }, { t: 'Abrir proyecto', g: 'abrir' }] }] } },
    { t: '«Registrar pago» anota lo que te dieron y el fader sube.', en: 'pagar' },
    { t: '«Abrir proyecto» te lleva a su ficha; ahí cambias su estado.', en: 'abrir' },
    { t: 'Pasa al cuarto de grabación para ver en qué va cada proyecto.', en: 'cuarto', clic: true, luego: { piezas: [salas(1), ...estados] } },
    { t: 'El letrero «GRABANDO» se enciende cuando tienes un proyecto en curso.', en: 'estados', ms: 4400 },
    { t: 'Si no lo quieres ver, toca «Esconder estudio». La lista de proyectos se queda.', en: 'esconder', ms: 4400 },
  ],
}

const resto = capsResumen('Música', 'Tus clientes y proyectos de música', 'estudio').map((c, i) => ({ ...c, t: c.t.replace(/^\d+/, String(i + 2)) }))
const guia: GuiaVideo = { ruta: '/musica', menu: 'Resumen', caps: [estudio, ...resto] }

export default guia
