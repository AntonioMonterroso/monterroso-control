import * as T from 'three'
import type { ClaveCiudad } from '../lib/ciudad'

export interface Edificio {
  g: T.Group
  h: number
  foc: number[]
  faro: T.Mesh
  lit: number
  meta: number
  ven: ((k: number) => void)[]
  eq: T.Mesh[]
  obra: T.Object3D[]
}

export const mat = (c: string, r = 0.75, m = 0, x: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...x })
export const mk = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, p?: T.Object3D, s = true) => {
  const o = new T.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = s
  o.receiveShadow = true
  p?.add(o)
  return o
}
const cg: Record<string, T.BufferGeometry> = {}
export function rb(w: number, h: number, d: number, r = 0.05): T.BufferGeometry {
  const k = [w, h, d, r].map((v) => v.toFixed(3)).join()
  if (cg[k]) return cg[k]
  const b = Math.min(r * 0.5, h * 0.2),
    a = w / 2 - b,
    c = d / 2 - b,
    q = Math.max(0.001, Math.min(r, a * 0.98, c * 0.98)),
    s = new T.Shape()
  s.moveTo(-a + q, -c)
  s.lineTo(a - q, -c)
  s.absarc(a - q, -c + q, q, -Math.PI / 2, 0)
  s.lineTo(a, c - q)
  s.absarc(a - q, c - q, q, 0, Math.PI / 2)
  s.lineTo(-a + q, c)
  s.absarc(-a + q, c - q, q, Math.PI / 2, Math.PI)
  s.lineTo(-a, -c + q)
  s.absarc(-a + q, -c + q, q, Math.PI, Math.PI * 1.5)
  const g = new T.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 4 })
  g.rotateX(-Math.PI / 2)
  g.translate(0, b, 0)
  return (cg[k] = g)
}
export const caja = (w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number, p: T.Object3D, r?: number, s?: boolean) => mk(rb(w, h, d, r), m, x, y, z, p, s),
  cil = (a: number, b: number, h: number, m: T.Material, x: number, y: number, z: number, p: T.Object3D, n = 28) => mk(new T.CylinderGeometry(a, b, h, n), m, x, y, z, p)
export function tela(w: number, h: number, f: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  f(c.getContext('2d')!, w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}
export const azar = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647
export function entorno(R: T.WebGLRenderer) {
  const e = new T.Scene()
  e.add(new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color: 0x5c5954, side: T.BackSide })))
  const l = (w: number, h: number, x: number, y: number, z: number, c: number) => {
    const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(1, 0.96, 0.9).multiplyScalar(c), side: T.DoubleSide }))
    o.position.set(x, y, z)
    o.lookAt(0, 0, 0)
    e.add(o)
  }
  l(9, 5, 0, 5.8, 0, 7)
  l(3, 7, -9, 1, 3, 5)
  l(3, 7, 9, 2, -4, 3)
  l(8, 2, 0, 2, -9, 3)
  const p = new T.PMREMGenerator(R),
    t = p.fromScene(e, 0.03).texture
  p.dispose()
  return t
}
export function crearCiudad() {
  const s = new T.Scene(),
    b = {} as Record<ClaveCiudad, Edificio>,
    clic: T.Object3D[] = [],
    suelo = mat('#c3c0ba', 0.95),
    calle = mat('#85827d', 0.95),
    blanco = mat('#efeeea', 0.62),
    gris = mat('#c4c2bd', 0.7),
    oscu = mat('#3a3836', 0.55),
    rojo = mat('#d8431f', 0.55),
    madera = mat('#b98a5c', 0.7),
    vid = mat('#4c5052', 0.12, 0.55),
    hoja = mat('#7f8a5e', 0.9),
    tronco = mat('#7a6552', 0.9)
  const luzV = new T.MeshBasicMaterial({ color: '#ffc873', toneMapped: false })
  s.fog = new T.Fog('#dfdfdc', 24, 46)
  const piso = new T.Mesh(new T.PlaneGeometry(160, 160), mat('#dfdfdc', 1))
  piso.rotation.x = -Math.PI / 2
  piso.position.y = -0.36
  piso.receiveShadow = true
  s.add(piso)
  caja(11.4, 0.34, 10.6, suelo, -1.7, -0.34, 0, s, 0.5)
  caja(4.3, 0.34, 10.6, suelo, 6.75, -0.34, 0, s, 0.5)
  caja(1.15, 0.02, 10.3, calle, -1.2 + 0.0, 0, 0.0, s, 0.02, false)
  caja(11.1, 0.021, 1.15, calle, -1.7, 0, 0.55, s, 0.02, false)
  caja(1, 0.02, 10.3, calle, 4.6 + 0.62, 0, 0, s, 0.02, false)
  const raya = mat('#e9e7e2', 0.9)
  for (let i = 0; i < 11; i++) {
    if (Math.abs(-4.6 + i * 0.95 - 0.55) > 0.8) caja(0.05, 0.012, 0.42, raya, -1.2, 0.021, -4.6 + i * 0.95, s, 0.01, false)
    if (Math.abs(-6.7 + i * 1 - -1.2) > 0.8) caja(0.42, 0.012, 0.05, raya, -6.7 + i, 0.021, 0.55, s, 0.01, false)
    caja(0.05, 0.012, 0.42, raya, 5.22, 0.021, -4.6 + i * 0.95, s, 0.01, false)
  }
  function ven(l: number[][], p: T.Object3D, lit?: number) {
    const n = l.length,
      g = new T.PlaneGeometry(1, 1),
      a = new T.InstancedMesh(g, vid, n),
      z = new T.InstancedMesh(g, luzV, n),
      o = new T.Object3D(),
      ms: T.Matrix4[] = []
    const f = azar(l.length * 13 + 5)
    const ord = l
      .map((_, i) => [f(), i])
      .sort((x, y) => x[0] - y[0])
      .map((x) => x[1])
    l.forEach((v, i) => {
      o.position.set(v[0], v[1], v[2])
      o.rotation.set(0, v[3], 0)
      o.scale.set(v[4], v[5], 1)
      o.updateMatrix()
      a.setMatrixAt(i, o.matrix)
      o.translateZ(0.02)
      o.updateMatrix()
      ms[i] = o.matrix.clone()
    })
    a.receiveShadow = true
    p.add(a, z)
    const cero = new T.Matrix4().makeScale(0, 0, 0)
    let c = -1
    const pon = (k: number) => {
      const m = Math.round(k * n)
      if (m === c) return
      c = m
      ord.forEach((i, j) => z.setMatrixAt(i, j < m ? ms[i] : cero))
      z.instanceMatrix.needsUpdate = true
    }
    pon(lit || 0)
    return pon
  }
  const cara = (w: number, h: number, d: number, co: number, fi: number, y0: number, vw: number, vh: number, ox = 0, oz = 0, cd = co) => {
    const l: number[][] = []
    for (let f = 0; f < fi; f++) {
      const y = y0 + ((f + 0.5) * h) / fi
      for (let c = 0; c < co; c++) {
        const x = ((c - (co - 1) / 2) * w) / co
        l.push([ox + x, y, oz + d / 2 + 0.012, 0, vw, vh], [ox + x, y, oz - d / 2 - 0.012, Math.PI, vw, vh])
      }
      for (let c = 0; c < cd; c++) {
        const z = ((c - (cd - 1) / 2) * d) / cd
        l.push([ox + w / 2 + 0.012, y, oz + z, Math.PI / 2, vw, vh], [ox - w / 2 - 0.012, y, oz + z, -Math.PI / 2, vw, vh])
      }
    }
    return l
  }
  function edi(k: ClaveCiudad, x: number, z: number, h: number, foc: number[]) {
    const g = new T.Group()
    g.position.set(x, 0, z)
    g.userData.k = k
    s.add(g)
    const f = mk(new T.SphereGeometry(0.075, 14, 10), new T.MeshBasicMaterial({ color: '#ff5630' }), 0, h + 0.12, 0, g, false),
      ha = new T.Sprite(new T.SpriteMaterial({ map: halo, color: '#ff5630', transparent: true, opacity: 0.75, depthWrite: false }))
    ha.scale.set(0.9, 0.9, 1)
    f.add(ha)
    b[k] = { g, h, foc, faro: f, lit: 0, meta: 0, ven: [], eq: [], obra: [] }
    clic.push(g)
    return g
  }
  const halo = tela(64, 64, (c) => {
    const q = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    q.addColorStop(0, 'rgba(255,255,255,1)')
    q.addColorStop(0.3, 'rgba(255,255,255,.35)')
    q.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = q
    c.fillRect(0, 0, 64, 64)
  })
  {
    const g = edi('sa', 0.95, -2.75, 5.9, [0, 3.7, 8.6, 11.6])
    caja(2.7, 0.14, 2.7, gris, 0, 0, 0, g, 0.08)
    caja(2.3, 2.1, 2.3, blanco, 0, 0.14, 0, g, 0.06)
    b.sa.ven.push(ven(cara(2.3, 1.9, 2.3, 5, 4, 0.3, 0.27, 0.32), g))
    for (let i = 0; i < 3; i++) {
      const y = 2.24 + i * 1.08
      caja(2.3, 0.1, 2.3, gris, 0, y, 0, g, 0.04)
      for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) if (a || c) caja(0.1, 0.98, 0.1, gris, a * 1, y + 0.1, c * 1, g, 0.02)
    }
    caja(2.3, 0.1, 2.3, gris, 0, 5.48, 0, g, 0.04)
    const an = mat('#d9b48a', 0.6, 0.1)
    for (const [x, z] of [
      [-1.35, 1.35],
      [-0.45, 1.35],
      [0.45, 1.35],
      [1.35, 1.35],
      [1.35, 0.45],
      [1.35, -0.45],
      [1.35, -1.35],
    ])
      cil(0.022, 0.022, 3.5, an, x, 3.9, z, g, 8)
    for (let i = 0; i < 4; i++) {
      const y = 2.5 + i * 0.95
      mk(new T.BoxGeometry(2.72, 0.03, 0.03), an, 0, y, 1.35, g)
      mk(new T.BoxGeometry(0.03, 0.03, 2.72), an, 1.35, y, 0, g)
    }
    const gr = new T.Group()
    gr.position.set(-1.75, 0, -1.1)
    g.add(gr)
    caja(0.5, 0.1, 0.5, gris, 0, 0, 0, gr)
    for (const [x, z] of [
      [-0.11, -0.11],
      [0.11, -0.11],
      [0.11, 0.11],
      [-0.11, 0.11],
    ])
      cil(0.022, 0.022, 6.2, rojo, x, 3.1, z, gr, 6)
    for (let i = 0; i < 15; i++) {
      const q = mk(new T.BoxGeometry(0.31, 0.018, 0.018), rojo, 0, 0.4 + i * 0.4, 0.11 * (i % 2 ? 1 : -1), gr)
      q.rotation.z = 0.75 * (i % 2 ? 1 : -1)
      const w = mk(new T.BoxGeometry(0.018, 0.018, 0.31), rojo, 0.11 * (i % 2 ? 1 : -1), 0.4 + i * 0.4, 0, gr)
      w.rotation.x = 0.75
    }
    const br = new T.Group()
    br.position.y = 6.2
    br.rotation.y = -0.12
    gr.add(br)
    caja(0.34, 0.3, 0.34, blanco, 0.2, -0.1, 0.12, br)
    mk(new T.BoxGeometry(4.2, 0.05, 0.05), rojo, 1.5, 0.3, 0.09, br)
    mk(new T.BoxGeometry(4.2, 0.05, 0.05), rojo, 1.5, 0.3, -0.09, br)
    mk(new T.BoxGeometry(3.6, 0.04, 0.04), rojo, 1.7, 0.52, 0, br)
    for (let i = 0; i < 13; i++) {
      const q = mk(new T.BoxGeometry(0.32, 0.018, 0.018), rojo, 0.1 + i * 0.27, 0.41, 0, br)
      q.rotation.z = (i % 2 ? 1 : -1) * 0.8
    }
    caja(0.5, 0.34, 0.34, oscu, -0.5, 0.02, 0, br)
    cil(0.008, 0.008, 0.5, oscu, 2.9, 0.05, 0, br, 6)
    caja(0.5, 0.14, 0.3, madera, 2.9, -0.34, 0, br)
    b.sa.obra = [gr]
    b.sa.faro.position.set(-1.75, 6.95, -1.1)
  }
  {
    const g = edi('dev', -4.35, -2.7, 4.75, [0, 3, 7.2, 9.8])
    caja(3, 0.14, 2.8, gris, 0, 0, 0, g, 0.08)
    const v = mat('#64696b', 0.1, 0.7)
    for (const [w, h, d, x, y, z] of [
      [2.3, 1.5, 2.1, 0, 0.14, 0],
      [2.1, 1.5, 1.9, 0.2, 1.68, -0.1],
      [1.7, 1.3, 1.6, -0.12, 3.22, 0.05],
    ]) {
      caja(w, h, d, v, x, y, z, g, 0.05)
      caja(w + 0.12, 0.06, d + 0.12, blanco, x, y + h, z, g, 0.04)
      b.dev.ven.push(ven(cara(w, h, d, Math.round(w / 0.24), 4, y, 0.17, 0.27, x, z), g))
    }
    const pan = tela(256, 160, (c, w, h) => {
      c.fillStyle = '#171615'
      c.fillRect(0, 0, w, h)
      const f = azar(9)
      for (let i = 0; i < 9; i++) {
        let x = 14 + (i % 3) * 16
        for (let j = 0; j < 3; j++) {
          const l = 18 + f() * 54
          c.fillStyle = ['#ff8262', '#f4f1ec', '#8d8880', '#ffc873'][Math.floor(f() * 4)]
          c.fillRect(x, 14 + i * 15, l, 6)
          x += l + 8
        }
      }
    })
    caja(1.3, 0.86, 0.06, oscu, 0.2, 0.66, 1.1, g, 0.03)
    mk(new T.PlaneGeometry(1.2, 0.76), new T.MeshBasicMaterial({ map: pan }), 0.2, 1.09, 1.139, g, false)
    cil(0.02, 0.03, 0.75, oscu, 0.3, 4.95, -0.3, g, 8)
    cil(0.02, 0.02, 0.4, oscu, -0.4, 4.8, 0.2, g, 8)
    caja(0.5, 0.2, 0.4, gris, -0.5, 4.58, -0.4, g)
    b.dev.faro.position.set(0.3, 5.38, -0.3)
  }
  {
    const g = edi('musica', -4.3, 3.05, 2.6, [1.2, 1.9, 5.6, 6.4])
    caja(3.7, 0.14, 2.9, gris, 0, 0, 0, g, 0.08)
    const ne = mat('#2a2826', 0.5, 0.1)
    caja(3.2, 1.25, 2.2, ne, 0, 0.14, -0.1, g, 0.08)
    caja(1.5, 0.85, 1.9, ne, -0.8, 1.39, -0.15, g, 0.08)
    caja(1.62, 0.05, 2.02, madera, -0.8, 2.24, -0.15, g, 0.04)
    caja(3.32, 0.05, 2.32, madera, 0, 1.39, -0.1, g, 0.04)
    const ap = mat('#4b4742', 0.6)
    for (let i = 0; i < 18; i++) {
      const x = -1.48 + i * 0.174
      caja(0.1, 1.05, 0.05, ap, x, 0.25, 1.0, g, 0.02)
      const l = new T.Mesh(new T.BoxGeometry(0.1, 1, 0.02), new T.MeshBasicMaterial({ color: '#ffb24d', toneMapped: false }))
      l.geometry.translate(0, 0.5, 0)
      l.position.set(x, 0.25, 1.035)
      l.scale.y = 0.05
      l.userData.b = 0.35 + 0.65 * Math.abs(Math.sin(i * 1.35) * Math.cos(i * 0.53))
      g.add(l)
      b.musica.eq.push(l)
    }
    const dis = cil(0.72, 0.72, 0.05, mat('#121110', 0.22, 0.3), 0.85, 1.86, 0.1, g, 48)
    dis.rotation.x = Math.PI / 2
    for (let i = 0; i < 5; i++) {
      mk(new T.TorusGeometry(0.3 + i * 0.085, 0.006, 6, 48), mat('#4a4744', 0.3, 0.5), 0.85, 1.86, 0.128, g)
    }
    const et = cil(0.2, 0.2, 0.06, rojo, 0.85, 1.86, 0.1, g, 32)
    et.rotation.x = Math.PI / 2
    caja(0.09, 0.5, 0.09, oscu, 0.85, 1.4, -0.0, g)
    b.musica.ven.push(ven(cara(1.5, 0.6, 1.9, 5, 1, 1.5, 0.2, 0.34, -0.8, -0.15), g))
    b.musica.faro.position.set(-0.8, 2.45, -0.15)
  }
  {
    const g = edi('diseno', 1.45, 3.05, 2.5, [0, 1.5, 5.4, 6])
    caja(3.3, 0.14, 2.8, gris, 0, 0, 0, g, 0.08)
    caja(2.8, 1.3, 2.1, blanco, 0, 0.14, 0, g, 0.05)
    const sh = new T.Shape()
    sh.moveTo(0, 0)
    sh.lineTo(0.93, 0)
    sh.lineTo(0.93, 0.12)
    sh.lineTo(0, 0.78)
    sh.closePath()
    const te = new T.ExtrudeGeometry(sh, { depth: 2.1, bevelEnabled: false })
    for (let i = 0; i < 3; i++) {
      mk(te, blanco, -1.4 + i * 0.933, 1.44, -1.05, g)
      const vi = mk(new T.PlaneGeometry(1.9, 0.6), vid, -1.408 + i * 0.933, 1.8, 0, g, false)
      vi.rotation.y = -Math.PI / 2
    }
    b.diseno.ven.push(ven(cara(2.8, 1.1, 2.1, 6, 2, 0.26, 0.32, 0.38), g))
    const lz = new T.Group()
    lz.position.set(1.95, 0, 0.95)
    lz.rotation.z = -0.1
    g.add(lz)
    cil(0.13, 0.13, 2, mat('#e3a72f', 0.5), 0, 1.36, 0, lz, 6)
    cil(0.13, 0.0, 0.34, madera, 0, 0.2, 0, lz, 6)
    cil(0.05, 0.0, 0.12, oscu, 0, 0.08, 0, lz, 6)
    cil(0.133, 0.133, 0.14, mat('#b9b6b0', 0.3, 0.7), 0, 2.42, 0, lz, 16)
    cil(0.12, 0.13, 0.2, rojo, 0, 2.58, 0, lz, 16)
    b.diseno.faro.position.set(0, 2.4, 0)
  }
  {
    const g = edi('canela', 7, 2.75, 2.75, [0, 1.4, 5.4, 6])
    caja(2.5, 0.14, 2.7, gris, 0, 0, 0, g, 0.08)
    const pa = mat('#d9c3a8', 0.8)
    caja(2, 2, 1.9, pa, 0, 0.14, -0.1, g, 0.05)
    caja(2.14, 0.1, 2.04, blanco, 0, 2.14, -0.1, g, 0.04)
    b.canela.ven.push(
      ven(cara(2, 0.85, 1.9, 4, 1, 1.2, 0.28, 0.5, 0, -0.1), g),
      ven(
        [
          [-0.45, 0.62, 0.862, 0, 0.85, 0.72],
          [0.55, 0.55, 0.862, 0, 0.5, 0.85],
        ],
        g,
      ),
    )
    for (let i = 0; i < 9; i++) {
      const q = caja(0.235, 0.03, 0.55, i % 2 ? blanco : rojo, -0.94 + i * 0.235, 1.12, 1.08, g, 0.01)
      q.rotation.x = 0.42
    }
    const bx = mat('#b28a5f', 0.85)
    caja(0.34, 0.3, 0.3, bx, 0.95, 0.14, 1.12, g, 0.02)
    caja(0.26, 0.22, 0.26, bx, 0.92, 0.44, 1.1, g, 0.02)
    caja(0.24, 0.2, 0.24, bx, -0.98, 0.14, 1.1, g, 0.02)
    const fu = new T.Group()
    fu.position.set(5.22, 0.02, 1.1)
    s.add(fu)
    caja(0.46, 0.52, 0.78, blanco, 0, 0.1, 0, fu, 0.05)
    caja(0.44, 0.36, 0.32, rojo, 0, 0.1, 0.54, fu, 0.06)
    for (const [x, z] of [
      [-0.22, -0.25],
      [0.22, -0.25],
      [-0.22, 0.5],
      [0.22, 0.5],
    ]) {
      const q = cil(0.09, 0.09, 0.06, oscu, x, 0.09, z, fu, 16)
      q.rotation.z = Math.PI / 2
    }
    b.canela.obra = [fu]
  }
  {
    const g = edi('salario', 7, -2.75, 3, [0, 1.6, 5.6, 6.4])
    caja(2.6, 0.14, 2.7, gris, 0, 0, 0, g, 0.05)
    caja(2.4, 0.12, 2.4, blanco, 0, 0.14, 0, g, 0.03)
    caja(2.2, 0.12, 2.2, blanco, 0, 0.26, 0, g, 0.03)
    caja(1.8, 1.5, 1.5, blanco, 0, 0.38, -0.2, g, 0.03)
    b.salario.ven.push(ven([...cara(1.8, 1.3, 1.5, 4, 2, 0.5, 0.24, 0.4, 0, -0.2)], g))
    for (let i = 0; i < 5; i++) {
      cil(0.085, 0.1, 1.42, blanco, -0.8 + i * 0.4, 1.15, 0.8, g, 18)
      caja(0.26, 0.07, 0.26, blanco, -0.8 + i * 0.4, 1.83, 0.8, g, 0.02)
      caja(0.26, 0.07, 0.26, blanco, -0.8 + i * 0.4, 0.38, 0.8, g, 0.02)
    }
    caja(2.1, 0.16, 2.1, blanco, 0, 1.9, -0.05, g, 0.03)
    const f = new T.Shape()
    f.moveTo(-1.05, 0)
    f.lineTo(1.05, 0)
    f.lineTo(0, 0.6)
    f.closePath()
    mk(new T.ExtrudeGeometry(f, { depth: 2.1, bevelEnabled: false }), blanco, 0, 2.06, -1.1, g)
    const m = cil(0.17, 0.17, 0.04, mat('#d8a53c', 0.45, 0.15), 0, 2.27, 1.01, g, 28)
    m.rotation.x = Math.PI / 2
    b.salario.faro.position.set(0, 2.8, 0)
  }
  const arb = (x: number, z: number, k = 1) => {
    cil(0.035 * k, 0.05 * k, 0.4 * k, tronco, x, 0.2 * k, z, s, 7)
    const o = mk(new T.IcosahedronGeometry(0.31 * k, 2), hoja, x, 0.62 * k, z, s)
    o.scale.y = 1.18
  }
  ;[
    [-6.9, 1.6],
    [-6.9, -0.6],
    [-2.2, 1.55],
    [-2.2, -0.55],
    [-0.2, 1.5],
    [3.5, 1.55],
    [3.6, -0.6],
    [3.55, -4.6],
    [-6.9, 4.8, 0.9],
    [-1.9, 4.8],
    [-0.4, 4.8, 0.85],
    [3.6, 4.7],
    [8.5, 0.4, 0.9],
    [8.5, -0.4],
    [5.9, 0.2, 0.85],
    [-6.9, -4.8],
    [-2, -4.8, 0.9],
    [8.5, 4.8],
    [8.5, -4.9, 0.9],
  ].forEach(([x, z, k]) => arb(x, z, k))
  const farol: T.Sprite[] = []
  for (const [x, z] of [
    [-2, 2.4],
    [-2, -1.4],
    [-0.4, -4],
    [2.8, 1.35],
    [-5.6, 1.4],
    [6.05, 0.9],
    [6.05, -4.6],
  ]) {
    cil(0.018, 0.025, 0.85, oscu, x, 0.42, z, s, 8)
    const f = mk(new T.SphereGeometry(0.06, 12, 8), new T.MeshBasicMaterial({ color: '#ffd9a0' }), x, 0.88, z, s, false),
      h = new T.Sprite(new T.SpriteMaterial({ map: halo, color: '#ffbf70', transparent: true, opacity: 0.6, depthWrite: false }))
    h.scale.set(1, 1, 1)
    f.add(h)
    farol.push(h)
  }
  const hemi = new T.HemisphereLight('#fff', '#b5aca0', 1),
    sol = new T.DirectionalLight('#fff', 3)
  sol.position.set(-7, 12, 8)
  sol.castShadow = true
  sol.shadow.mapSize.set(2048, 2048)
  Object.assign(sol.shadow.camera, { left: -12, right: 12, top: 12, bottom: -10, far: 40 })
  sol.shadow.bias = -0.0004
  sol.shadow.normalBias = 0.03
  sol.shadow.radius = 5
  s.add(hemi, sol, sol.target)

  return { s, b, clic, piso, hemi, sol, farol, luzV, halo }
}
