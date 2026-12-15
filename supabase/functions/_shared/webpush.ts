// Envío de notificaciones Web Push sin librerías: solo WebCrypto (sirve en Deno, Node 20+ y el navegador).
// Cifrado: RFC 8291 (aes128gcm, RFC 8188). Firma del servidor: VAPID, RFC 8292.

export interface Suscripcion { endpoint: string; p256dh: string; auth: string }
export interface LlavesVapid { publica: string; privada: CryptoKey }

const texto = new TextEncoder()

export function aB64u(b: Uint8Array): string {
  let s = ''
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function deB64u(s: string): Uint8Array {
  const t = s.replace(/-/g, '+').replace(/_/g, '/')
  const b = atob(t + '='.repeat((4 - (t.length % 4)) % 4))
  const out = new Uint8Array(b.length)
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i)
  return out
}

export function unir(...partes: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(partes.reduce((s, p) => s + p.length, 0))
  let i = 0
  for (const p of partes) { out.set(p, i); i += p.length }
  return out
}

/** Lee la llave privada VAPID guardada como JWK (`{"kty":"EC","crv":"P-256","x":…,"y":…,"d":…}`). */
export async function importarVapid(jwkTexto: string): Promise<LlavesVapid> {
  const j = JSON.parse(jwkTexto) as { kty?: string; crv?: string; x?: string; y?: string; d?: string }
  if (j.kty !== 'EC' || j.crv !== 'P-256' || !j.x || !j.y || !j.d) throw new Error('La llave VAPID no es una JWK P-256 con x, y y d.')
  const privada = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: j.x, y: j.y, d: j.d, ext: false }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  return { publica: aB64u(unir(new Uint8Array([4]), deB64u(j.x), deB64u(j.y))), privada }
}

/** Crea un par de llaves VAPID nuevo. Devuelve la JWK privada (para el secreto) y la pública (para el navegador). */
export async function crearLlavesVapid(): Promise<{ jwk: string; publica: string }> {
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair
  const j = await crypto.subtle.exportKey('jwk', par.privateKey)
  const jwk = JSON.stringify({ kty: 'EC', crv: 'P-256', x: j.x, y: j.y, d: j.d })
  return { jwk, publica: (await importarVapid(jwk)).publica }
}

async function firmaVapid(endpoint: string, llaves: LlavesVapid, contacto: string, ahora: number): Promise<string> {
  const cab = aB64u(texto.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const cuerpo = aB64u(texto.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(ahora / 1000) + 12 * 3600, sub: contacto })))
  const firma = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, llaves.privada, texto.encode(`${cab}.${cuerpo}`)))
  return `${cab}.${cuerpo}.${aB64u(firma)}`
}

async function hkdf(sal: Uint8Array, ikm: Uint8Array, info: Uint8Array, largo: number): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', ikm as BufferSource, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal as BufferSource, info: info as BufferSource }, k, largo * 8))
}

/** Cifra el mensaje para una suscripción (un solo registro aes128gcm). */
export async function cifrar(mensaje: Uint8Array, s: Pick<Suscripcion, 'p256dh' | 'auth'>, sal = crypto.getRandomValues(new Uint8Array(16))): Promise<Uint8Array> {
  const uaPublica = deB64u(s.p256dh)
  const secreto = deB64u(s.auth)
  if (uaPublica.length !== 65 || secreto.length !== 16) throw new Error('La suscripción no trae llaves válidas.')
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair
  const asPublica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))
  const ua = await crypto.subtle.importKey('raw', uaPublica as BufferSource, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const compartido = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: ua }, par.privateKey, 256))
  const ikm = await hkdf(secreto, compartido, unir(texto.encode('WebPush: info\0'), uaPublica, asPublica), 32)
  const cek = await hkdf(sal, ikm, texto.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(sal, ikm, texto.encode('Content-Encoding: nonce\0'), 12)
  const llave = await crypto.subtle.importKey('raw', cek as BufferSource, 'AES-GCM', false, ['encrypt'])
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce as BufferSource }, llave, unir(mensaje, new Uint8Array([2])) as BufferSource))
  const rs = new Uint8Array(4)
  new DataView(rs.buffer).setUint32(0, 4096)
  return unir(sal, rs, new Uint8Array([asPublica.length]), asPublica, cifrado)
}

export interface Resultado { ok: boolean; estado: number; vencida: boolean; detalle?: string }

/** Manda un mensaje (texto, normalmente JSON) a una suscripción. `vencida` = hay que borrar la suscripción. */
export async function enviarPush(s: Suscripcion, mensaje: string, llaves: LlavesVapid, contacto: string, opciones: { ttl?: number; urgencia?: 'low' | 'normal' | 'high'; tema?: string } = {}): Promise<Resultado> {
  const url = new URL(s.endpoint)
  if (url.protocol !== 'https:') return { ok: false, estado: 0, vencida: true, detalle: 'El destino no es https.' }
  const cuerpo = await cifrar(texto.encode(mensaje), s)
  const cab: Record<string, string> = {
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: String(opciones.ttl ?? 86400),
    Urgency: opciones.urgencia ?? 'normal',
    Authorization: `vapid t=${await firmaVapid(s.endpoint, llaves, contacto, Date.now())}, k=${llaves.publica}`,
  }
  if (opciones.tema) cab.Topic = opciones.tema.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32)
  const r = await fetch(s.endpoint, { method: 'POST', headers: cab, body: cuerpo as BodyInit })
  const detalle = r.ok ? undefined : (await r.text().catch(() => '')).slice(0, 300)
  return { ok: r.ok, estado: r.status, vencida: r.status === 404 || r.status === 410, detalle }
}
