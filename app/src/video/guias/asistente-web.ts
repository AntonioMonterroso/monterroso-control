import type { Escena, GuiaVideo } from '../tipos'

const pantalla = (activo: boolean): Escena => ({
  etiqueta: 'Dev Studio',
  titulo: 'Asistente de la página',
  acciones: [{ t: activo ? 'Apagar' : 'Encender', g: 'encender', p: !activo }],
  piezas: [
    { k: 'texto', t: 'Atiende a quien escribe en studiomonterroso.com, hace tus preguntas y te deja aquí sus datos. No da precios ni acuerda días ni horas.' },
    { k: 'subtitulo', t: 'Este mes' },
    { k: 'texto', g: 'mes', t: '12 respuestas del asistente · USD 0.04 gastados de USD 5.00 · 1 prospecto nuevo' },
    { k: 'tabla', g: 'tabla', cab: ['Fecha', 'Quién', 'Contacto', 'Qué necesita', 'Estado'], filas: [
      { c: ['12 dic', 'Ana López · Ferretería en Reu', '5555 0000', 'Llevar el inventario', 'Nuevo'], acc: [{ t: 'Ver la conversación', g: 'ver' }] },
    ] },
    { k: 'subtitulo', t: 'Cómo habla el asistente' },
    { k: 'campos', g: 'form', l: [{ et: 'Nombre', v: 'Asistente Monterroso' }, { et: 'Tope al mes (USD)', v: '5' }, { et: 'Saludo', v: '¡Hola! Soy el asistente virtual…' }, { et: 'Preguntas, una por renglón', v: '¿Qué negocio tiene y en qué ciudad?' }] },
    { k: 'botones', l: [{ t: 'Guardar', g: 'guardar', p: true }] },
  ],
})

const guia: GuiaVideo = {
  ruta: '/asistente-web',
  menu: 'Asistente de la página',
  caps: [
    {
      t: '1 · Encender y ajustar',
      e0: pantalla(false),
      tomas: [
        { t: 'Aquí manejas el chat de tu página: cuánto va del mes y quién dejó sus datos.', en: 'mes' },
        { t: 'Cambia el saludo, las preguntas o el tope del mes.', en: 'form' },
        { t: 'Toca «Guardar».', en: 'guardar', clic: true },
        { t: 'Toca «Encender» para que el chat responda en studiomonterroso.com.', en: 'encender', clic: true, luego: pantalla(true) },
      ],
    },
    {
      t: '2 · Tus prospectos',
      e0: pantalla(true),
      tomas: [
        { t: 'Cada persona que dejó su WhatsApp o teléfono aparece en la tabla.', en: 'tabla' },
        { t: 'Toca el globito para leer la conversación y cambiar su estado.', en: 'ver', clic: true, luego: { hoja: { titulo: 'Prospecto', piezas: [{ k: 'campos', l: [{ et: 'Resumen', v: 'Tiene una ferretería en Reu y quiere ordenar su inventario.' }, { et: 'Contacto', v: '5555 0000' }, { et: 'Estado', v: 'Nuevo' }] }] } } },
      ],
    },
  ],
}

export default guia
