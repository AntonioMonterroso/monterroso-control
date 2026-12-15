// Crea las dos cosas secretas de los recordatorios. Córrelo una sola vez:
//   node supabase/functions/recordar-mensualidades/crear-llaves.mjs
// y pega cada valor en Supabase › Edge Functions › Secrets. No los guardes en ningún archivo.
const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const j = await crypto.subtle.exportKey('jwk', par.privateKey)
const secreto = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
console.log('VAPID_JWK =')
console.log(JSON.stringify({ kty: 'EC', crv: 'P-256', x: j.x, y: j.y, d: j.d }))
console.log('\nRECORDATORIO_SECRETO =')
console.log(secreto)
console.log('\nEl RECORDATORIO_SECRETO también va en supabase/programar-recordatorios.sql (paso 4 del LEEME).')
