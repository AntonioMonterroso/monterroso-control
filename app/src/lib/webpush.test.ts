import { describe, expect, it, vi } from 'vitest'
import { aB64u, cifrar, crearLlavesVapid, deB64u, enviarPush, importarVapid, unir } from '../../../supabase/functions/_shared/webpush.ts'

const t = new TextEncoder()

async function hkdf(sal: Uint8Array, ikm: Uint8Array, info: Uint8Array, largo: number) {
  const k = await crypto.subtle.importKey('raw', ikm as BufferSource, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal as BufferSource, info: info as BufferSource }, k, largo * 8))
}

// Lo que hace el navegador al recibir (RFC 8291, lado del agente de usuario).
async function descifrar(cuerpo: Uint8Array, privada: CryptoKey, uaPublica: Uint8Array, secreto: Uint8Array) {
  const sal = cuerpo.slice(0, 16)
  const rs = new DataView(cuerpo.buffer, cuerpo.byteOffset + 16, 4).getUint32(0)
  const largo = cuerpo[20]
  const asPublica = cuerpo.slice(21, 21 + largo)
  const as = await crypto.subtle.importKey('raw', asPublica as BufferSource, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const compartido = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: as }, privada, 256))
  const ikm = await hkdf(secreto, compartido, unir(t.encode('WebPush: info\0'), uaPublica, asPublica), 32)
  const cek = await hkdf(sal, ikm, t.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(sal, ikm, t.encode('Content-Encoding: nonce\0'), 12)
  const k = await crypto.subtle.importKey('raw', cek as BufferSource, 'AES-GCM', false, ['decrypt'])
  const claro = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce as BufferSource }, k, cuerpo.slice(21 + largo) as BufferSource))
  return { rs, delimitador: claro[claro.length - 1], texto: new TextDecoder().decode(claro.slice(0, -1)) }
}

async function navegador() {
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair
  const publica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))
  const secreto = crypto.getRandomValues(new Uint8Array(16))
  return { par, publica, secreto, sus: { endpoint: 'https://push.ejemplo.com/abc', p256dh: aB64u(publica), auth: aB64u(secreto) } }
}

describe('web push', () => {
  it('base64url ida y vuelta', () => {
    const b = crypto.getRandomValues(new Uint8Array(65))
    expect(deB64u(aB64u(b))).toEqual(b)
  })

  it('el navegador puede descifrar lo que se manda', async () => {
    const n = await navegador()
    const msg = JSON.stringify({ titulo: 'Mensualidades', cuerpo: 'EMTECSA: Q 1,500.00 · ñ' })
    const cuerpo = await cifrar(t.encode(msg), n.sus)
    const r = await descifrar(cuerpo, n.par.privateKey, n.publica, n.secreto)
    expect(r).toEqual({ rs: 4096, delimitador: 2, texto: msg })
  })

  it('crea llaves VAPID y la pública es el punto sin comprimir de 65 bytes', async () => {
    const { jwk, publica } = await crearLlavesVapid()
    expect(deB64u(publica)).toHaveLength(65)
    expect(deB64u(publica)[0]).toBe(4)
    expect((await importarVapid(jwk)).publica).toBe(publica)
    await expect(importarVapid('{"kty":"EC"}')).rejects.toThrow()
  })

  it('manda con la firma VAPID correcta y marca vencidas las suscripciones 410', async () => {
    const n = await navegador()
    const { jwk } = await crearLlavesVapid()
    const llaves = await importarVapid(jwk)
    const pedidos: { url: string; init: RequestInit }[] = []
    const f = vi.fn(async (url: string, init: RequestInit) => { pedidos.push({ url, init }); return new Response('', { status: pedidos.length === 1 ? 201 : 410 }) })
    vi.stubGlobal('fetch', f)
    try {
      expect((await enviarPush(n.sus, 'hola', llaves, 'mailto:yo@ejemplo.com')).ok).toBe(true)
      expect((await enviarPush(n.sus, 'hola', llaves, 'mailto:yo@ejemplo.com')).vencida).toBe(true)
    } finally { vi.unstubAllGlobals() }
    const h = pedidos[0].init.headers as Record<string, string>
    expect(h['Content-Encoding']).toBe('aes128gcm')
    const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(h.Authorization)!
    expect(k).toBe(llaves.publica)
    const [cab, carga, firma] = jwt.split('.')
    expect(JSON.parse(new TextDecoder().decode(deB64u(carga)))).toMatchObject({ aud: 'https://push.ejemplo.com', sub: 'mailto:yo@ejemplo.com' })
    const pub = await crypto.subtle.importKey('raw', deB64u(k) as BufferSource, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, deB64u(firma) as BufferSource, t.encode(`${cab}.${carga}`))).toBe(true)
    expect((await descifrar(pedidos[0].init.body as Uint8Array, n.par.privateKey, n.publica, n.secreto)).texto).toBe('hola')
  })
})
