import * as T from 'three'
import type { ClaveCiudad, DatosCiudad } from '../lib/ciudad'
import { CLAVES_CIUDAD } from '../lib/ciudad'
import { crearCiudad, entorno, type Edificio } from './escena'
import { crearEstudio, type DatosConsola } from './estudio'
import { sombraSuaveSirve } from './sombra'

export interface Lugar { caja: HTMLElement; etiquetas: Map<ClaveCiudad, HTMLElement>; onElegir: ((k: ClaveCiudad) => void) | null; onCanal?: (id: string) => void }
export type Sala = 'consola' | 'cuarto'

const quieto = window.matchMedia('(prefers-reduced-motion: reduce)')
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z)

function crearMundo() {
  const cv = document.createElement('canvas')
  const R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' })
  R.outputColorSpace = T.SRGBColorSpace
  R.toneMapping = T.ACESFilmicToneMapping
  R.shadowMap.enabled = true
  R.shadowMap.type = T.PCFShadowMap
  R.shadowMap.autoUpdate = false
  if (!sombraSuaveSirve(R)) R.shadowMap.type = T.BasicShadowMap
  cv.dataset.sombra = R.shadowMap.type === T.PCFShadowMap ? 'suave' : 'simple'
  const C = crearCiudad()
  const ambiente = entorno(R)
  C.s.environment = ambiente
  let E: ReturnType<typeof crearEstudio> | null = null
  let sala: Sala = 'consola'
  let vivo = 0
  let firmaConsola = ''
  let tope = 2
  let lentos = 0
  const cam = new T.PerspectiveCamera(30, 1, 2, 90)
  const pos = V(0, 0, 0), mir = V(0, 0, 0), pM = V(0, 0, 0), mM = V(0, 0, 0), pV = V(0, 0, 0), mV = V(0, 0, 0)
  const vv = V(0, 0, 0)
  const pulsos: { m: T.Sprite; a: T.Vector3; z: T.Vector3; t: number }[] = []
  const rayo = new T.Raycaster()
  const punto = new T.Vector2()
  let W = 0, H = 0, cuadroId = 0, t0 = 0, ohm = 2.2, az = 0, azV = 0, azM = 0, el = 0, elM = 0
  let lugar: Lugar | null = null
  let foco: ClaveCiudad | null = null
  let primera = true
  let escenaVista: 'ciudad' | 'estudio' | null = null
  let conDatos = false
  let arrastre: { x: number; y: number; a: number; l: number; movio: boolean } | null = null

  const enEstudio = () => !!lugar?.onCanal
  const estudio = () => {
    if (!E) {
      E = crearEstudio()
      E.s.environment = ambiente
    }
    return E
  }
  const anima = () => { vivo = performance.now() + 9000 }

  const oscuro = () => document.documentElement.dataset.modo === 'oscuro'
  const sitio = (e: Edificio) => e.g.position

  function luz() {
    const o = oscuro()
    const fondo = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || (o ? '#121110' : '#dfdfdc')
    C.s.background = new T.Color(fondo)
    C.s.fog?.color.set(fondo)
    ;(C.piso.material as T.MeshStandardMaterial).color.set(o ? '#1b1a18' : '#dcdcd9')
    C.hemi.intensity = o ? 0.22 : 0.5
    C.hemi.color.set(o ? '#c9b9a8' : '#fff')
    C.sol.intensity = o ? 0.5 : 2.5
    C.sol.color.set(o ? '#ffdcc0' : '#fff3e2')
    C.s.environmentIntensity = o ? 0.16 : 0.27
    C.farol.forEach((h) => { h.material.opacity = o ? 0.7 : 0 })
    for (const k of CLAVES_CIUDAD) (C.b[k].faro.children[0] as T.Sprite).material.opacity = o ? 0.9 : 0.6
    C.luzV.color.set(o ? '#ffbe5e' : '#ffb640')
    R.shadowMap.needsUpdate = true
    pide()
  }

  function meta() {
    const w = W / H
    if (enEstudio()) {
      const lejos = (w < 1.1 ? 1 + (1.1 - w) * 0.62 : 1) * (estudio().hits().length > 8 ? Math.max(1, Math.min(1.24, 1.9 / w)) : 1)
      if (sala === 'consola') {
        mM.set(0, 1.3, -0.35)
        pM.set(0, 2.75 + (lejos - 1) * 0.6, 4.75 * lejos)
      } else {
        mM.set(0.05, 0.98, -6)
        pM.set(-0.35, 1.5, -1.85)
      }
      return
    }
    const niebla = C.s.fog as T.Fog
    if (!foco) {
      const d = Math.max(27, 31.5 / Math.max(0.55, w))
      mM.set(0.95, 1.6, 0.2)
      pM.copy(mM).add(V(-0.42, 0.56, 0.8).normalize().multiplyScalar(d))
      niebla.near = d + 7
      niebla.far = d + 34
      return
    }
    const e = C.b[foco]
    const k = Math.max(1.45, 1.62 / Math.max(0.62, Math.min(w, 1.2)))
    mM.copy(sitio(e)).add(V(0, e.h * 0.52, 0))
    if (w > 1.6) mM.x -= sitio(e).x * 0.4
    pM.copy(mM).add(V(-e.foc[3] * 0.42, e.foc[2] * 0.52, e.foc[3] * 0.86).multiplyScalar(k))
  }

  const campo = () => (!enEstudio() ? 30 : sala === 'consola' ? 44 : W / H < 1.1 ? 66 : 62)

  function salta() {
    pos.copy(pM)
    mir.copy(mM)
    pV.set(0, 0, 0)
    mV.set(0, 0, 0)
  }

  function mide() {
    if (!lugar) return
    W = Math.round(lugar.caja.clientWidth)
    H = Math.round(lugar.caja.clientHeight)
    if (!W || !H) return
    R.setPixelRatio(Math.min(tope, window.devicePixelRatio || 1))
    R.setSize(W, H, false)
    cam.aspect = W / H
    cam.near = enEstudio() ? 0.1 : 2
    if (primera || quieto.matches) cam.fov = campo()
    cam.updateProjectionMatrix()
    meta()
    if (primera) {
      primera = false
      salta()
      if (!quieto.matches && enEstudio()) pos.add(V(0, 0.5, 1.9))
      else if (!quieto.matches) pos.copy(mM).add(pM.clone().sub(mM).applyAxisAngle(V(0, 1, 0), -0.55).multiplyScalar(1.22))
    } else if (quieto.matches) salta()
    pide()
  }

  function muelle(p: T.Vector3, v: T.Vector3, m: T.Vector3, dt: number) {
    for (const k of ['x', 'y', 'z'] as const) {
      v[k] += (ohm * ohm * (m[k] - p[k]) - 2 * ohm * v[k]) * dt
      p[k] += v[k] * dt
    }
  }

  function etiquetas() {
    if (!lugar) return
    const l = lugar.etiquetas
    if (foco) return
    const puestas: { x: number; y: number; w: number; h: number }[] = []
    for (const k of CLAVES_CIUDAD) {
      const n = l.get(k)
      if (!n) continue
      const e = C.b[k]
      vv.set(sitio(e).x, k === 'sa' ? 5.75 : e.h + 0.42, sitio(e).z).project(cam)
      const w = n.offsetWidth
      const h = n.offsetHeight
      let x = Math.max(4, Math.min(W - w - 4, (vv.x * 0.5 + 0.5) * W - w / 2))
      let y = Math.max(4, Math.min(H - h - 4, (-0.5 * vv.y + 0.5) * H - h))
      for (const p of puestas) {
        if (x >= p.x + p.w + 2 || x + w + 2 <= p.x || y >= p.y + p.h || y + h <= p.y) continue
        const aDerecha = p.x + p.w + 2 - x
        const aIzquierda = x + w + 2 - p.x
        if (aDerecha <= 24 && x + aDerecha + w <= W - 4) x += aDerecha
        else if (aIzquierda <= 24 && x - aIzquierda >= 4) x -= aIzquierda
        else y = Math.min(H - h - 4, p.y + p.h)
      }
      puestas.push({ x, y, w, h })
      n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
    }
  }

  function vida(dt: number): boolean {
    let v = false
    for (const k of CLAVES_CIUDAD) {
      const e = C.b[k]
      if (Math.abs(e.lit - e.meta) > 0.002 && !quieto.matches) {
        e.lit += (e.meta - e.lit) * Math.min(1, dt * 3)
        v = true
      } else e.lit = e.meta
      e.ven.forEach((f) => f(e.lit))
      e.eq.forEach((l) => { l.scale.y = Math.max(0.03, e.lit * 1.15 * (l.userData.b as number)) })
    }
    for (let i = pulsos.length - 1; i >= 0; i--) {
      const p = pulsos[i]
      p.t += dt / 1.1
      v = true
      const t = Math.min(1, p.t)
      const q = 1 - (1 - t) ** 3
      p.m.position.lerpVectors(p.a, p.z, q)
      p.m.position.y += Math.sin(q * Math.PI) * 2.2
      p.m.material.opacity = t > 0.8 ? (1 - t) * 5 : 1
      if (t >= 1) {
        C.s.remove(p.m)
        p.m.material.dispose()
        pulsos.splice(i, 1)
      }
    }
    return v
  }

  function cuadro(t: number) {
    const dt = Math.min(0.05, Math.max(0.001, (t - t0) / 1000))
    lentos = t - t0 > 30 ? lentos + 1 : Math.max(0, lentos - 1)
    if (lentos > 24 && tope > 1) {
      tope = tope > 1.5 ? 1.5 : 1
      lentos = 0
      R.setPixelRatio(Math.min(tope, window.devicePixelRatio || 1))
    }
    t0 = t
    const n = Math.ceil(dt / 0.012)
    for (let i = 0; i < n; i++) {
      muelle(pos, pV, pM, dt / n)
      muelle(mir, mV, mM, dt / n)
      azV += ((140 * (azM - az) - 22 * azV) * dt) / n
      az += (azV * dt) / n
      el += (elM - el) * Math.min(1, (dt / n) * 9)
    }
    const v = pos.clone().sub(mir)
    const s = new T.Spherical().setFromVector3(v)
    s.theta += az
    s.phi = Math.max(0.35, Math.min(1.5, s.phi + el))
    v.setFromSpherical(s)
    cam.position.copy(mir).add(v)
    cam.lookAt(mir)
    let viva = false
    const f = campo()
    if (cam.fov !== f) {
      cam.fov = quieto.matches || Math.abs(cam.fov - f) < 0.05 ? f : cam.fov + (f - cam.fov) * Math.min(1, dt * 4)
      cam.updateProjectionMatrix()
      viva = true
    }
    if (enEstudio()) {
      const e = estudio()
      const queda = quieto.matches ? 0 : vivo - performance.now()
      if (e.paso(dt, Math.max(0, Math.min(1, queda / 1600)), quieto.matches)) {
        R.shadowMap.needsUpdate = true
        viva = true
      }
      viva ||= queda > 0
      e.crist.opacity = Math.max(0, Math.min(0.09, (cam.position.z + 1.6) * 0.08))
      e.refl.material.opacity = Math.max(0, Math.min(0.13, (cam.position.z + 1.2) * 0.1))
      R.render(e.s, cam)
    } else {
      viva = vida(dt) || viva
      R.render(C.s, cam)
      etiquetas()
    }
    const mv = pos.distanceTo(pM) + mir.distanceTo(mM) + pV.length() * 0.2 + Math.abs(azM - az) + Math.abs(azV) * 0.1 + Math.abs(elM - el)
    cuadroId = (mv > 0.012 || viva || arrastre) && lugar && W && !document.hidden ? requestAnimationFrame(cuadro) : 0
  }

  function pide() {
    if (cuadroId || !W || !lugar) return
    t0 = performance.now()
    cuadroId = requestAnimationFrame(cuadro)
  }

  function apunta(e: PointerEvent) {
    const r = cv.getBoundingClientRect()
    punto.set(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1)
    rayo.setFromCamera(punto, cam)
  }

  function canal(e: PointerEvent): string | null {
    if (!E || !enEstudio() || sala !== 'consola') return null
    apunta(e)
    return (rayo.intersectObjects(E.hits(), false)[0]?.object.userData.c as string | undefined) ?? null
  }

  function toca(e: PointerEvent): ClaveCiudad | null {
    apunta(e)
    let o: T.Object3D | null = rayo.intersectObjects(C.clic, true)[0]?.object ?? null
    while (o && !o.userData.k) o = o.parent
    return (o?.userData.k as ClaveCiudad | undefined) ?? null
  }

  const elegible = (e: PointerEvent) => {
    if (!lugar?.onElegir) return null
    const k = toca(e)
    return k && k !== foco && lugar.etiquetas.has(k) ? k : null
  }

  cv.addEventListener('pointerdown', (e) => {
    if (e.button) return
    anima()
    arrastre = { x: e.clientX, y: e.clientY, a: azM, l: elM, movio: false }
    cv.setPointerCapture(e.pointerId)
  })
  cv.addEventListener('pointermove', (e) => {
    if (!arrastre) {
      if (e.pointerType === 'mouse') cv.style.cursor = canal(e) || elegible(e) ? 'pointer' : 'grab'
      return
    }
    const dx = e.clientX - arrastre.x
    const dy = e.clientY - arrastre.y
    if (Math.hypot(dx, dy) > 6) arrastre.movio = true
    if (!arrastre.movio) return
    const g = (v: number, l: number) => l * Math.tanh(v / l)
    azM = g(arrastre.a - dx * 0.0052, enEstudio() ? 0.42 : 0.95)
    elM = g(arrastre.l - dy * 0.003, enEstudio() ? 0.16 : 0.32)
    pide()
  })
  const suelta = (e: PointerEvent) => {
    const a = arrastre
    arrastre = null
    if (!a || a.movio || e.type !== 'pointerup') return
    const c = canal(e)
    if (c) return lugar?.onCanal?.(c)
    const k = elegible(e)
    if (k) lugar?.onElegir?.(k)
  }
  cv.addEventListener('pointerup', suelta)
  cv.addEventListener('pointercancel', suelta)
  cv.addEventListener('webglcontextrestored', () => { C.s.environment = entorno(R); if (E) E.s.environment = C.s.environment; luz() })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pide() })
  new MutationObserver(luz).observe(document.documentElement, { attributes: true, attributeFilter: ['data-modo', 'data-tema'] })
  const tamano = new ResizeObserver(mide)
  luz()

  return {
    entrar(l: Lugar) {
      const antes = escenaVista
      lugar = l
      escenaVista = enEstudio() ? 'estudio' : 'ciudad'
      if (antes !== escenaVista) {
        primera = true
        R.shadowMap.needsUpdate = true
      }
      if (enEstudio()) ohm = 2.8
      anima()
      arrastre = null
      azM = elM = 0
      l.caja.prepend(cv)
      tamano.observe(l.caja)
      mide()
      return () => {
        tamano.unobserve(l.caja)
        if (lugar !== l) return
        lugar = null
        cancelAnimationFrame(cuadroId)
        cuadroId = 0
        cv.remove()
      }
    },
    enfocar(k: ClaveCiudad | null) {
      if (k === foco) return
      foco = k
      azM = elM = 0
      ohm = 3.4
      if (!W || !H) return
      meta()
      if (quieto.matches) salta()
      pide()
    },
    datos(d: DatosCiudad) {
      for (const k of CLAVES_CIUDAD) {
        const e = C.b[k]
        e.meta = d[k].luz
        if (!conDatos) e.lit = e.meta
        e.faro.visible = d[k].faro
        e.obra.forEach((o) => { o.visible = d[k].obra })
      }
      conDatos = true
      R.shadowMap.needsUpdate = true
      pide()
    },
    consola(d: DatosConsola) {
      const firma = JSON.stringify([d.canales.map((c) => [c.id, c.nombre, c.parte, c.acordado, c.vencido]), d.cobrado, d.gastado, d.grabando])
      if (firma === firmaConsola) return
      firmaConsola = firma
      estudio().datos(d)
      if (enEstudio() && W && H) meta()
      R.shadowMap.needsUpdate = true
      anima()
      pide()
    },
    canal(id: string | null) {
      estudio().elige(id)
      anima()
      pide()
    },
    sala(x: Sala) {
      if (x === sala) return
      sala = x
      azM = elM = 0
      ohm = 2.6
      anima()
      if (!enEstudio() || !W || !H) return
      meta()
      if (quieto.matches) salta()
      pide()
    },
    pulso(k: ClaveCiudad) {
      if (quieto.matches || !lugar) return
      const propio = k === 'canela' || k === 'salario'
      const m = new T.Sprite(new T.SpriteMaterial({ map: C.halo, color: '#ffb347', transparent: true, depthWrite: false, depthTest: false }))
      m.scale.set(1.6, 1.6, 1)
      C.s.add(m)
      pulsos.push({ m, a: sitio(C.b[k]).clone().setY(0.6), z: sitio(C.b[propio ? k : 'sa']).clone().setY(propio ? 3.6 : 4), t: 0 })
      pide()
    },
    estado: () => ({ dibujando: !!cuadroId, triangulos: R.info.render.triangles, llamadas: R.info.render.calls, foco, escena: escenaVista, sala }),
  }
}

export type Mundo = ReturnType<typeof crearMundo>
let unico: Mundo | null = null
export const elMundo = (): Mundo => (unico ??= crearMundo())
