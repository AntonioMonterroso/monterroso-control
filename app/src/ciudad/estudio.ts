import * as T from 'three'
import { TIRAS, type Canal } from '../lib/consola'
import { azar, caja, cil, mat, mk, rb, tela } from './escena'

interface Tira {
  x: number
  fd: T.Group
  tapa: T.MeshStandardMaterial
  marca: T.MeshStandardMaterial
  boton: T.MeshStandardMaterial
  hit: T.Mesh
  placa: T.MeshBasicMaterial
  luz: T.MeshBasicMaterial
  s0: number
  niv: number
  meta: number
  id: string | null
  vencido: boolean
  texto: string
}
export interface DatosConsola {
  canales: Pick<Canal, 'id' | 'nombre' | 'parte' | 'acordado' | 'vencido'>[]
  cobrado: number
  gastado: number
  grabando: boolean
}

export function crearEstudio() {
  const s = new T.Scene()
  s.background = new T.Color('#0d0b0a')
  s.fog = new T.Fog('#0d0b0a', 9, 20)
  const nogal = mat('#6d452a', 0.5),
    nogal2 = mat('#8a5c38', 0.55),
    neg = mat('#191817', 0.5, 0.2),
    neg2 = mat('#262422', 0.6, 0.1),
    metal = mat('#b7b2aa', 0.28, 0.9),
    oro = mat('#d2a14a', 0.25, 0.95),
    tel = mat('#3a3431', 1),
    tela2 = mat('#a4402a', 1),
    blan = mat('#e9e4da', 0.5),
    cromo = mat('#e8e5df', 0.12, 1),
    cue = mat('#3d2219', 0.45, 0.05)
  const lam = (w: number, h: number, a: string, b: string, n: number, k: number) => {
    const t = tela(w, h, (c) => {
      const f = azar(k)
      for (let i = 0; i < n; i++) {
        const y = (i * h) / n
        c.fillStyle = f() > 0.5 ? a : b
        c.fillRect(0, y, w, h / n)
        c.globalAlpha = 0.13
        for (let j = 0; j < 16; j++) {
          c.fillStyle = f() > 0.5 ? '#000' : '#fff'
          c.fillRect(0, y + (f() * h) / n, w, 1)
        }
        c.globalAlpha = 0.6
        c.fillStyle = '#120c08'
        c.fillRect(0, y, w, 1.5)
        c.fillRect((i * 197 + f() * 90) % w, y, 2, h / n)
        c.globalAlpha = 1
      }
    })
    t.wrapS = t.wrapT = T.RepeatWrapping
    return t
  }
  const plano = (w: number, h: number, m: T.Material, x: number, y: number, z: number, rx = 0, ry = 0) => {
    const o = mk(new T.PlaneGeometry(w, h), m, x, y, z, s, false)
    o.rotation.set(rx, ry, 0)
    return o
  }
  const p1 = lam(1024, 1024, '#4a2f20', '#573726', 12, 3),
    p2 = lam(1024, 1024, '#a87749', '#b68555', 12, 8)
  p1.repeat.set(1, 1)
  p2.repeat.set(1.2, 1)
  plano(9, 6, mat('#fff', 0.45, 0, { map: p1 }), 0, 0, 2.2, -Math.PI / 2)
  plano(9, 7.2, mat('#fff', 0.42, 0, { map: p2 }), 0, 0.02, -4.4, -Math.PI / 2)
  plano(9, 14, mat('#181513', 1), 0, 3.6, -1, Math.PI / 2)
  plano(9, 3.6, tel, 0, 1.8, -7.9)
  plano(14, 3.6, tel, -4.4, 1.8, -1, 0, Math.PI / 2)
  plano(14, 3.6, tel, 4.4, 1.8, -1, 0, -Math.PI / 2)
  const lis = new T.InstancedMesh(rb(0.07, 3.3, 0.09, 0.02), nogal2, 150),
    o = new T.Object3D()
  let n = 0
  const pon = (x: number, z: number, r: number) => {
    o.position.set(x, 0.1, z)
    o.rotation.y = r
    o.updateMatrix()
    lis.setMatrixAt(n++, o.matrix)
  }
  for (let i = 0; i < 54; i++) pon(-4.3 + i * 0.162, -7.82, 0)
  for (let i = 0; i < 28; i++) {
    pon(-4.33, -2 + i * -0.2, Math.PI / 2)
    pon(4.33, -2 + i * -0.2, Math.PI / 2)
  }
  for (let i = 0; i < 20; i++) {
    pon(-4.33, -1.1 + i * 0.17, Math.PI / 2)
    pon(4.33, -1.1 + i * 0.17, Math.PI / 2)
  }
  lis.count = n
  lis.castShadow = lis.receiveShadow = true
  s.add(lis)
  for (const [x, c] of [
    [-2.6, tela2],
    [-0.9, mat('#c99a4e', 1)],
    [0.9, mat('#77513d', 1)],
    [2.6, tela2],
  ] as [number, T.Material][])
    caja(1.3, 1.5, 0.12, c, x, 1.15, -7.74, s, 0.05)
  const mu = mat('#2b2522', 0.95)
  caja(9, 1.12, 0.24, mu, 0, 0, -1.55, s, 0.02)
  caja(9, 0.75, 0.24, mu, 0, 2.86, -1.55, s, 0.02)
  caja(1.45, 1.8, 0.24, mu, -3.75, 1.1, -1.55, s, 0.02)
  caja(1.45, 1.8, 0.24, mu, 3.75, 1.1, -1.55, s, 0.02)
  caja(6.2, 0.1, 0.36, nogal, 0, 1.08, -1.55, s, 0.02)
  caja(6.2, 0.1, 0.36, nogal, 0, 2.8, -1.55, s, 0.02)
  caja(0.1, 1.8, 0.36, nogal, -3.05, 1.08, -1.55, s, 0.02)
  caja(0.1, 1.8, 0.36, nogal, 3.05, 1.08, -1.55, s, 0.02)
  const crist = new T.MeshPhysicalMaterial({ color: '#fff', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.09, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false })
  mk(new T.PlaneGeometry(6, 1.7), crist, 0, 1.96, -1.5, s, false)
  const ref = tela(512, 160, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h)
      g.addColorStop(0.2, 'rgba(255,255,255,0)')
      g.addColorStop(0.3, 'rgba(255,255,255,.55)')
      g.addColorStop(0.38, 'rgba(255,255,255,0)')
      g.addColorStop(0.44, 'rgba(255,255,255,.25)')
      g.addColorStop(0.48, 'rgba(255,255,255,0)')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
    }),
    refl = mk(new T.PlaneGeometry(6, 1.7), new T.MeshBasicMaterial({ map: ref, transparent: true, opacity: 0.13, depthWrite: false }), 0, 1.96, -1.49, s, false)
  const rec = tela(512, 128, (c, w, h) => {
      c.fillStyle = '#2a0a04'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#ffe3d8'
      c.font = '700 74px "Instrument Sans",sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('GRABANDO', w / 2, h / 2 + 4)
    }),
    recM = new T.MeshBasicMaterial({ map: rec, color: '#6b3a30' })
  caja(1.16, 0.34, 0.1, neg, 0, 3.02, -1.4, s, 0.03)
  mk(new T.PlaneGeometry(1.06, 0.25), recM, 0, 3.19, -1.345, s, false)
  const con = new T.Group()
  con.position.set(0, 0.0, 0.95)
  s.add(con)
  caja(6.2, 0.72, 1.2, neg2, 0, 0, 0, con, 0.05)
  caja(0.16, 1.36, 2, nogal, -3.08, 0, 0.1, con, 0.06)
  caja(0.16, 1.36, 2, nogal, 3.08, 0, 0.1, con, 0.06)
  caja(6, 0.09, 0.24, cue, 0, 0.76, 1.03, con, 0.04)
  const sup = new T.Group()
  sup.position.set(0, 0.98, 0.12)
  sup.rotation.x = 0.27
  con.add(sup)
  caja(6, 0.08, 1.66, mat('#2d2b29', 0.42, 0.35), 0, -0.08, 0, sup, 0.02)
  const pu = new T.Group()
  pu.position.set(0, 1.17, -0.72)
  pu.rotation.x = -0.2
  con.add(pu)
  caja(6, 0.62, 0.2, neg, 0, 0, 0, pu, 0.04)
  const A = 0.46,
    X = (i: number) => -2.53 + i * A,
    tiras: Tira[] = [],
    linea = mat('#171614', 0.8)
  const PERILLAS = 12 * 12,
    LUCES = 18
  const per = new T.InstancedMesh(new T.CylinderGeometry(0.034, 0.042, 0.06, 18), mat('#fff', 0.4, 0.1), PERILLAS),
    ray = new T.InstancedMesh(new T.BoxGeometry(0.008, 0.004, 0.03), new T.MeshBasicMaterial({ color: '#fff' }), PERILLAS),
    seg = new T.InstancedMesh(new T.PlaneGeometry(0.1, 0.021), new T.MeshBasicMaterial(), TIRAS * 2 * LUCES),
    col = new T.Color()
  const CO = ['#d9d4ca', '#45413d', '#d8431f', '#8f8a82'],
    f = azar(21)
  let kn = 0,
    sg = 0
  const placa = (a: string, b2: string) =>
    tela(256, 120, (c, w, h) => {
      c.fillStyle = a ? '#f1ead9' : '#35322f'
      c.fillRect(0, 0, w, h)
      if (!a) return
      c.fillStyle = '#1a1918'
      c.textAlign = 'center'
      let p = 52
      const pon = (n: number) => {
        c.font = `700 ${n}px "Instrument Sans",sans-serif`
      }
      pon(p)
      while (c.measureText(a).width > w - 18 && p > 30) pon(--p)
      let s = a
      while (c.measureText(s).width > w - 18 && s.length > 3) s = s.slice(0, -1)
      c.fillText(s, w / 2, 54)
      pon(38)
      c.fillText(b2, w / 2, 99)
    })
  const tinta = (i: number, on: boolean) => {
    for (let j = 0; j < 12; j++) per.setColorAt(i * 12 + j, col.set(CO[(Math.floor(j / 2) + (i % 2)) % 4]).multiplyScalar(on ? 1 : 0.45))
  }
  for (let i = 0; i < TIRAS; i++) {
    const x = X(i)
    if (i) caja(0.008, 0.004, 1.6, linea, x - A / 2, 0, 0, sup, 0.001, false)
    for (let j = 0; j < 6; j++)
      for (const d of [-0.09, 0.09]) {
        o.position.set(x + d, 0.03, -0.74 + j * 0.105)
        o.rotation.set(0, 0, 0)
        o.scale.setScalar(1)
        o.updateMatrix()
        per.setMatrixAt(kn, o.matrix)
        o.rotation.y = (f() - 0.5) * 4
        o.translateZ(-0.02)
        o.position.y = 0.062
        o.updateMatrix()
        ray.setMatrixAt(kn++, o.matrix)
      }
    tinta(i, false)
    const pm = new T.MeshBasicMaterial({ map: placa('', '') }),
      pl = mk(new T.PlaneGeometry(0.4, 0.187), pm, x, 0.005, 0, sup, false)
    pl.rotation.x = -Math.PI / 2
    caja(0.02, 0.006, 0.52, mat('#070606', 1), x, 0, 0.53, sup, 0.002, false)
    for (let j = 0; j < 9; j++) caja(0.09, 0.002, 0.004, mat('#8f8a82', 0.8), x + 0.1, 0.001, 0.33 + j * 0.054, sup, 0.001, false)
    const tapa = mat('#262422', 0.35, 0.1),
      marca = mat('#191817', 0.4),
      fd = new T.Group()
    fd.position.set(x, 0, 0.76)
    sup.add(fd)
    caja(0.105, 0.055, 0.15, tapa, 0, 0.012, 0, fd, 0.02)
    caja(0.1, 0.004, 0.008, marca, 0, 0.068, 0, fd, 0.001, false)
    const boton = mat('#4a4642', 0.5)
    caja(0.07, 0.02, 0.045, boton, x - 0.14, 0, 0.2, sup, 0.008)
    const hit = mk(new T.BoxGeometry(A, 0.3, 1.7), new T.MeshBasicMaterial({ visible: false }), x, 0.1, 0, sup, false)
    const lm = new T.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0, depthWrite: false }),
      luz = mk(new T.PlaneGeometry(A - 0.02, 1.62), lm, x, 0.004, 0, sup, false)
    luz.rotation.x = -Math.PI / 2
    tiras.push({ x, fd, tapa, marca, boton, hit, placa: pm, luz: lm, s0: sg, niv: 0, meta: 0, id: null, vencido: false, texto: '' })
    for (const d of [-0.062, 0.062])
      for (let k = 0; k < LUCES; k++) {
        o.position.set(x + d, 0.07 + k * 0.028, 0.105)
        o.rotation.set(0, 0, 0)
        o.scale.setScalar(1)
        o.updateMatrix()
        seg.setMatrixAt(sg, o.matrix)
        seg.setColorAt(sg++, col.set('#1a1817'))
      }
  }
  per.castShadow = true
  sup.add(per, ray)
  pu.add(seg)
  const vus = (
    [
      ['COBRADO', -1.96],
      ['GASTOS', 1.96],
    ] as [string, number][]
  ).map(([t, x]) => {
    const g = new T.Group()
    g.position.set(x * 1.0, 0.06, 0.125)
    const e = tela(512, 300, (c, w, h) => {
      const q = c.createRadialGradient(w / 2, h, 40, w / 2, h / 2, w * 0.6)
      q.addColorStop(0, '#ffe9b8')
      q.addColorStop(1, '#f0b95c')
      c.fillStyle = q
      c.fillRect(0, 0, w, h)
      c.translate(w / 2, h * 1.02)
      for (let i = 0; i <= 20; i++) {
        const a = -Math.PI * 0.82 + (i / 20) * Math.PI * 0.64
        c.strokeStyle = i > 15 ? '#c02a10' : '#2a1a0c'
        c.lineWidth = i % 5 ? 4 : 8
        c.beginPath()
        c.moveTo(Math.cos(a) * 205, Math.sin(a) * 205)
        c.lineTo(Math.cos(a) * (i % 5 ? 228 : 240), Math.sin(a) * (i % 5 ? 228 : 240))
        c.stroke()
      }
      c.fillStyle = '#2a1a0c'
      c.font = '700 36px "Instrument Sans",sans-serif'
      c.textAlign = 'center'
      c.fillText(t, 0, -82)
    })
    caja(1.0, 0.6, 0.05, neg, 0, -0.05, -0.02, g, 0.03)
    mk(new T.PlaneGeometry(0.9, 0.5), new T.MeshBasicMaterial({ map: e }), 0, 0.25, 0.034, g, false)
    const a = new T.Group()
    a.position.set(0, 0.02, 0.04)
    g.add(a)
    mk(new T.BoxGeometry(0.01, 0.4, 0.003), new T.MeshBasicMaterial({ color: '#1a0f08' }), 0, 0.2, 0, a, false)
    pu.add(g)
    return { a, v: 0, m: 0 }
  })
  for (const x of [-3.45, 3.45]) {
    const g = new T.Group()
    g.position.set(x, 0, -0.55)
    g.rotation.y = x > 0 ? -0.42 : 0.42
    s.add(g)
    cil(0.06, 0.06, 1.3, neg, 0, 0.65, 0, g)
    cil(0.26, 0.28, 0.04, neg, 0, 0.02, 0, g)
    caja(0.62, 0.98, 0.5, neg, 0, 1.3, 0, g, 0.04)
    const w = cil(0.215, 0.17, 0.05, blan, 0, 1.62, 0.255, g, 40)
    w.rotation.x = Math.PI / 2
    const ce = mk(new T.SphereGeometry(0.075, 20, 12), blan, 0, 1.62, 0.27, g)
    ce.scale.z = 0.6
    mk(new T.TorusGeometry(0.222, 0.022, 10, 40), neg2, 0, 1.62, 0.26, g)
    const t = cil(0.075, 0.075, 0.04, metal, 0, 2.04, 0.255, g, 28)
    t.rotation.x = Math.PI / 2
  }
  const ra = new T.Group()
  ra.position.set(-3.75, 0, 1.55)
  ra.rotation.y = 1.0
  s.add(ra)
  caja(0.95, 1.7, 0.6, nogal, 0, 0, 0, ra, 0.03)
  const lu = new T.MeshBasicMaterial({ color: '#ffb347' })
  for (let i = 0; i < 6; i++) {
    caja(0.83, 0.22, 0.05, i % 2 ? neg2 : mat('#4a4642', 0.4, 0.5), 0, 0.12 + i * 0.25, 0.3, ra, 0.015)
    for (let j = 0; j < 5; j++) {
      const k = cil(0.03, 0.03, 0.04, metal, -0.3 + j * 0.12, 0.23 + i * 0.25, 0.345, ra, 14)
      k.rotation.x = Math.PI / 2
    }
    mk(new T.PlaneGeometry(0.12, 0.03), lu, 0.3, 0.23 + i * 0.25, 0.33, ra, false)
  }
  const car: T.Group[] = []
  const ci = new T.Group()
  ci.position.set(3.7, 0, 1.55)
  ci.rotation.y = -1
  s.add(ci)
  caja(1.1, 1.02, 0.62, nogal, 0, 0, 0, ci, 0.03)
  const ta = caja(1.04, 0.9, 0.08, mat('#8f8a82', 0.35, 0.7), 0, 1.02, 0.0, ci, 0.03)
  ta.rotation.x = -0.12
  for (const x of [-0.25, 0.25]) {
    const g = new T.Group()
    g.position.set(x, 1.6, 0.03)
    g.rotation.x = -0.12
    ci.add(g)
    const d = cil(0.21, 0.21, 0.03, cromo, 0, 0, 0, g, 40)
    d.rotation.x = Math.PI / 2
    for (let i = 0; i < 3; i++) {
      const q = mk(new T.BoxGeometry(0.05, 0.16, 0.012), neg, 0, 0, 0.018, g, false)
      q.position.set(Math.sin(i * 2.094) * 0.11, Math.cos(i * 2.094) * 0.11, 0.018)
      q.rotation.z = -i * 2.094
    }
    car.push(g)
  }
  const cu = new T.Group()
  cu.position.set(0, 0, -4.6)
  s.add(cu)
  const alf = tela(700, 460, (c, w, h) => {
      c.fillStyle = '#7d2418'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#e3c08a'
      for (const [m, l] of [
        [14, 8],
        [34, 3],
        [78, 5],
      ]) {
        c.lineWidth = l
        c.strokeRect(m, m, w - 2 * m, h - 2 * m)
      }
      for (let x = 50; x < w - 40; x += 34)
        for (const y of [56, h - 56]) {
          c.fillStyle = '#1f1512'
          c.beginPath()
          c.moveTo(x, y - 14)
          c.lineTo(x + 13, y)
          c.lineTo(x, y + 14)
          c.lineTo(x - 13, y)
          c.fill()
        }
      c.translate(w / 2, h / 2)
      for (let i = 6; i > 0; i--) {
        c.fillStyle = ['#e3c08a', '#7d2418', '#1f1512'][i % 3]
        c.beginPath()
        c.moveTo(0, -i * 23)
        c.lineTo(i * 42, 0)
        c.lineTo(0, i * 23)
        c.lineTo(-i * 42, 0)
        c.fill()
      }
    }),
    al = mk(new T.PlaneGeometry(4.6, 3), mat('#fff', 1, 0, { map: alf }), 0.1, 0.032, -0.4, cu, false)
  al.rotation.x = -Math.PI / 2
  const dr = new T.Group()
  dr.position.set(0.55, 0.03, -1.15)
  cu.add(dr)
  const ca = mat('#b3341b', 0.18, 0.25),
    pi = mat('#f0ebe0', 0.6),
    tam = (r: number, h: number, x: number, y: number, z: number, rx = 0, rz = 0) => {
      const g = new T.Group()
      g.position.set(x, y, z)
      g.rotation.set(rx, 0, rz)
      dr.add(g)
      cil(r, r, h, ca, 0, 0, 0, g, 40)
      cil(r * 0.98, r * 0.98, 0.012, pi, 0, h / 2 + 0.004, 0, g, 40)
      for (const k of [1, -1]) {
        const a = mk(new T.TorusGeometry(r + 0.006, 0.014, 8, 44), cromo, 0, (k * h) / 2, 0, g)
        a.rotation.x = Math.PI / 2
      }
      for (let i = 0; i < 8; i++) cil(0.007, 0.007, h, cromo, Math.cos(i * 0.785) * (r + 0.02), 0, Math.sin(i * 0.785) * (r + 0.02), g, 6)
      return g
    }
  tam(0.44, 0.46, 0, 0.46, 0.1, Math.PI / 2)
  const lg = tela(256, 256, (c) => {
    c.fillStyle = '#f0ebe0'
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = '#1a1918'
    c.textAlign = 'center'
    c.font = '700 58px "Instrument Sans",sans-serif'
    c.fillText('MÚSICA', 128, 148)
  })
  mk(new T.CircleGeometry(0.425, 40), mat('#fff', 0.6, 0, { map: lg }), 0, 0.46, 0.343, dr, false)
  tam(0.2, 0.2, -0.27, 1.02, 0.0, 0.35, 0.1)
  tam(0.22, 0.22, 0.27, 1.02, 0.0, 0.35, -0.1)
  tam(0.27, 0.38, 0.86, 0.42, -0.2)
  tam(0.24, 0.14, -0.74, 0.62, -0.12, 0.12)
  const pla = (r: number, x: number, y: number, z: number, a: number, c: number) => {
    cil(0.014, 0.014, y, cromo, x, y / 2, z, dr, 8)
    const q = mk(new T.CylinderGeometry(0.02, r, 0.035, 44), oro, x, y, z, dr)
    q.rotation.set(a, 0, c)
    for (let i = 0; i < 3; i++) {
      const p = cil(0.01, 0.01, 0.36, cromo, x + Math.cos(i * 2.1) * 0.13, 0.1, z + Math.sin(i * 2.1) * 0.13, dr, 6)
      p.rotation.set(Math.sin(i * 2.1) * -0.9, 0, Math.cos(i * 2.1) * 0.9)
    }
  }
  pla(0.38, -1.02, 1.4, -0.35, 0.2, 0.18)
  pla(0.42, 1.05, 1.48, -0.45, 0.2, -0.2)
  pla(0.27, -1.12, 0.92, 0.15, 0, 0)
  cil(0.17, 0.17, 0.08, neg, 0, 0.6, -0.75, dr)
  cil(0.03, 0.03, 0.56, cromo, 0, 0.3, -0.75, dr)
  const pn = new T.Group()
  pn.position.set(-3.1, 0, -1.5)
  pn.rotation.y = 0.85
  cu.add(pn)
  const la = mat('#141210', 0.14, 0.2)
  caja(1.7, 1.24, 0.42, la, 0, 0, -0.1, pn, 0.03)
  caja(1.74, 0.05, 0.48, la, 0, 1.24, -0.1, pn, 0.02)
  caja(1.7, 0.09, 0.34, la, 0, 0.66, 0.24, pn, 0.02)
  caja(1.52, 0.03, 0.2, mat('#f4f0e6', 0.3), 0, 0.75, 0.29, pn, 0.005)
  for (let i = 0; i < 36; i++) if (![2, 6].includes(i % 7)) caja(0.022, 0.022, 0.12, neg, -0.73 + i * 0.0425, 0.775, 0.25, pn, 0.004)
  for (const x of [-0.78, 0.78]) caja(0.08, 0.66, 0.08, la, x, 0, 0.36, pn, 0.02)
  caja(0.9, 0.03, 0.34, cue, 0, 0.44, 0.8, pn, 0.03)
  for (const x of [-0.38, 0.38]) for (const z of [0.68, 0.92]) caja(0.04, 0.44, 0.04, la, x, 0, z, pn, 0.01)
  const pa = mk(new T.PlaneGeometry(0.55, 0.34), mat('#f6f1e4', 0.9), 0, 1.06, 0.13, pn, false)
  pa.rotation.x = -0.12
  const am = new T.Group()
  am.position.set(3.05, 0.03, -1.3)
  am.rotation.y = -0.6
  cu.add(am)
  caja(0.9, 0.78, 0.42, mat('#2a2420', 0.9), 0, 0, 0, am, 0.05)
  const rej = tela(128, 128, (c) => {
    c.fillStyle = '#7a6646'
    c.fillRect(0, 0, 128, 128)
    c.strokeStyle = '#4b3c28'
    for (let i = -128; i < 128; i += 8) {
      c.beginPath()
      c.moveTo(i, 0)
      c.lineTo(i + 128, 128)
      c.stroke()
    }
  })
  mk(new T.PlaneGeometry(0.8, 0.5), mat('#fff', 1, 0, { map: rej }), 0, 0.32, 0.216, am, false)
  for (let i = 0; i < 6; i++) {
    const k = cil(0.02, 0.02, 0.03, blan, -0.28 + i * 0.1, 0.68, 0.22, am, 12)
    k.rotation.x = Math.PI / 2
  }
  const gu = new T.Group()
  gu.position.set(2.25, 0.62, -0.75)
  gu.rotation.set(-0.2, -0.5, 0.06)
  cu.add(gu)
  const gs = new T.Shape()
  gs.moveTo(0, -0.34)
  gs.bezierCurveTo(0.32, -0.36, 0.36, -0.02, 0.2, 0.06)
  gs.bezierCurveTo(0.16, 0.14, 0.3, 0.2, 0.2, 0.34)
  gs.bezierCurveTo(0.1, 0.36, 0.08, 0.24, 0, 0.24)
  gs.bezierCurveTo(-0.08, 0.24, -0.06, 0.42, -0.2, 0.38)
  gs.bezierCurveTo(-0.3, 0.2, -0.16, 0.14, -0.2, 0.06)
  gs.bezierCurveTo(-0.36, -0.02, -0.32, -0.36, 0, -0.34)
  mk(new T.ExtrudeGeometry(gs, { depth: 0.05, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 }), mat('#d98a2b', 0.16, 0.1), 0, 0, 0, gu)
  caja(0.05, 0.82, 0.03, nogal2, 0, 0.18, 0.07, gu, 0.01)
  caja(0.09, 0.17, 0.025, nogal2, 0, 1, 0.07, gu, 0.02)
  caja(0.17, 0.05, 0.02, neg, 0, 0.06, 0.065, gu, 0.01)
  caja(0.17, 0.05, 0.02, neg, 0, -0.08, 0.065, gu, 0.01)
  for (const x of [-0.16, 0.16]) {
    const q = cil(0.012, 0.012, 0.6, cromo, x, -0.42, 0.05, gu, 8)
    q.rotation.z = x
  }
  const mi = new T.Group()
  mi.position.set(-1.15, 0.03, 1.0)
  cu.add(mi)
  cil(0.17, 0.19, 0.03, neg, 0, 0.015, 0, mi)
  cil(0.013, 0.013, 1.5, cromo, 0, 0.76, 0, mi, 10)
  const bz = cil(0.01, 0.01, 0.62, cromo, 0.22, 1.55, 0, mi, 8)
  bz.rotation.z = -1.15
  const mc = new T.Group()
  mc.position.set(0.5, 1.52, 0)
  mi.add(mc)
  cil(0.055, 0.055, 0.17, cromo, 0, -0.02, 0, mc, 28)
  mk(new T.CapsuleGeometry(0.055, 0.06, 8, 24), mat('#9b968e', 0.35, 0.85), 0, 0.1, 0, mc)
  mk(new T.TorusGeometry(0.1, 0.007, 8, 36), neg, 0, 0.03, 0, mc).rotation.x = Math.PI / 2
  mk(new T.TorusGeometry(0.12, 0.008, 8, 40), neg, 0, 0.08, 0.2, mc)
  mk(new T.CircleGeometry(0.12, 36), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, side: T.DoubleSide }), 0, 0.08, 0.2, mc, false)
  const cab = (pts: number[][], c: T.Material) => mk(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))), 48, 0.014, 6), c, 0, 0, 0, cu)
  cab(
    [
      [-1.1, 0.05, 1],
      [-0.6, 0.045, 1.6],
      [0.4, 0.045, 1.3],
      [1.2, 0.045, 2],
      [2.2, 0.045, 2.6],
    ],
    neg,
  )
  cab(
    [
      [2.3, 0.2, -0.6],
      [1.8, 0.05, 0.1],
      [2.6, 0.05, 0.4],
      [3.1, 0.05, -0.6],
      [3.05, 0.4, -1.05],
    ],
    mat('#c03a1c', 0.6),
  )
  const foco = (x: number, y: number, z: number, c: string, i: number, d: number, som = false) => {
      const l = new T.PointLight(c, i, d, 1.8)
      l.position.set(x, y, z)
      if (som) {
        l.castShadow = true
        l.shadow.mapSize.set(1024, 1024)
        l.shadow.bias = -0.003
        l.shadow.radius = 4
      }
      s.add(l)
      return l
    },
    bom = new T.MeshBasicMaterial({ color: '#ffd79c' })
  const hal = tela(128, 128, (c) => {
    const q = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    q.addColorStop(0, 'rgba(255,214,150,.9)')
    q.addColorStop(0.25, 'rgba(255,180,90,.28)')
    q.addColorStop(1, 'rgba(255,170,80,0)')
    c.fillStyle = q
    c.fillRect(0, 0, 128, 128)
  })
  for (const [x, y, z] of [
    [-1.9, 2.6, -4.6],
    [0.55, 2.8, -5.2],
    [2.6, 2.55, -4.4],
  ]) {
    cil(0.006, 0.006, 3.6 - y, neg, x, (3.6 + y) / 2, z, s, 6)
    mk(new T.SphereGeometry(0.07, 18, 12), bom, x, y - 0.03, z, s, false)
    const h = new T.Sprite(new T.SpriteMaterial({ map: hal, transparent: true, depthWrite: false }))
    h.scale.set(1.3, 1.3, 1)
    h.position.set(x, y - 0.03, z)
    s.add(h)
  }
  ;(foco(-1.9, 2.5, -4.4, '#ffb870', 9, 7),
    foco(0.6, 2.7, -4.4, '#ffc58a', 13, 8, true),
    foco(2.6, 2.45, -4.2, '#ffb06a', 8, 7),
    foco(-2.6, 3.1, 1.6, '#ffc894', 7, 7),
    foco(2.6, 3.1, 1.6, '#ffc894', 7, 7))
  const sp = new T.SpotLight('#fff0dc', 46, 9, 0.72, 0.8, 1.7)
  sp.position.set(0, 3.5, 2.7)
  sp.target.position.set(0, 0.9, 0.8)
  sp.castShadow = true
  sp.shadow.mapSize.set(2048, 2048)
  sp.shadow.bias = -0.0006
  s.add(sp, sp.target, new T.HemisphereLight('#ffe6cc', '#3a2a20', 0.5))
  for (const x of [-1, 1]) {
    mk(new T.BoxGeometry(0.05, 0.03, 4.6), new T.MeshBasicMaterial({ color: '#ffcf94' }), x * 3.4, 3.5, -4.8, s, false)
  }
  caja(3.4, 0.1, 1.8, tela2, 0, 3.3, 0.9, s, 0.06)
  s.traverse((m) => {
    const x = (m as T.Mesh).material
    if (x instanceof T.MeshStandardMaterial) x.envMapIntensity = 0.38
  })
  crist.envMapIntensity = 1.2
  let t = 0,
    elegido: string | null = null
  const Z = (k: number) => 0.76 - k * 0.43
  const alumbra = () =>
    tiras.forEach((c) => {
      const si = !!c.id && c.id === elegido
      c.luz.color.set(c.vencido && !si ? '#ff3a16' : '#ffb347')
      c.luz.opacity = si ? 0.22 : c.id && c.vencido ? 0.16 : 0
    })
  return {
    s,
    crist,
    refl,
    hits: () => tiras.filter((c) => c.id).map((c) => c.hit),
    datos(d: DatosConsola) {
      const l = d.canales.slice(0, TIRAS),
        ini = Math.floor((TIRAS - l.length) / 2)
      tiras.forEach((c, i) => {
        const m = l[i - ini] ?? null,
          id = m?.id ?? null
        if (c.id !== id) {
          c.id = id
          c.niv = 0
          c.hit.userData.c = id
          c.tapa.color.set(m ? '#eceae5' : '#262422')
          c.marca.color.set(m ? '#e24a26' : '#191817')
          tinta(i, !!m)
          per.instanceColor!.needsUpdate = true
        }
        c.meta = m?.parte ?? 0
        c.vencido = !!m?.vencido
        c.boton.color.set(!m ? '#4a4642' : c.vencido ? '#b01606' : '#8a7244')
        c.boton.emissive.set(c.vencido ? '#ff1c06' : '#ff9a2a')
        const tx = m ? `${m.nombre}|${m.acordado > 0 ? `${Math.floor(m.parte * 100 + 1e-6)}%` : '—'}` : ''
        if (tx !== c.texto) {
          c.texto = tx
          c.placa.map?.dispose()
          const [a, b] = tx ? [m!.nombre, tx.slice(tx.lastIndexOf('|') + 1)] : ['', '']
          c.placa.map = placa(a, b)
        }
      })
      vus[0].m = d.cobrado
      vus[1].m = d.gastado
      recM.color.set(d.grabando ? '#ff6a48' : '#6b3a30')
      alumbra()
    },
    elige(id: string | null) {
      elegido = id
      alumbra()
    },
    paso(dt: number, fuerza: number, ya: boolean) {
      t += dt
      let mueve = false
      for (const c of tiras) {
        if (ya || Math.abs(c.meta - c.niv) < 0.001) c.niv = c.meta
        else {
          c.niv += (c.meta - c.niv) * Math.min(1, dt * 3.2)
          mueve = true
        }
        c.fd.position.z = Z(c.niv)
        if (!c.id) c.boton.emissiveIntensity = 0
        else c.boton.emissiveIntensity = c.vencido || c.niv > 0.995 ? 1.6 : 0
        for (const l of [0, 1]) {
          const vi = c.id && c.niv >= 0.02 ? (Math.sin(t * 7.3 + c.x * 9 + l) + Math.sin(t * 11.7 + c.x * 5)) * 0.035 * fuerza : 0,
            k = c.id ? Math.max(0, Math.min(1, c.niv * 0.94 + vi)) * LUCES : 0
          for (let i = 0; i < LUCES; i++) seg.setColorAt(c.s0 + l * LUCES + i, col.set(i < k ? (i > 15 ? '#ff4a24' : i > 12 ? '#ffbe3d' : '#7ddb6a') : c.id ? '#24211f' : '#1a1817'))
        }
      }
      seg.instanceColor!.needsUpdate = true
      vus.forEach((v, i) => {
        if (ya || Math.abs(v.m - v.v) < 0.002) v.v = v.m
        else {
          v.v += (v.m - v.v) * Math.min(1, dt * 4)
          mueve = true
        }
        v.a.rotation.z = (0.5 - Math.min(1, v.v)) * Math.PI * 0.64 + Math.sin(t * 5 + i * 2) * 0.018 * fuerza
      })
      car.forEach((c) => {
        c.rotation.z -= dt * 0.9 * fuerza
      })
      return mueve
    },
  }
}
