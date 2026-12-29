import * as T from 'three'

export function sombraSuaveSirve(R: T.WebGLRenderer) {
  const s = new T.Scene()
  const hoja = new T.Mesh(new T.PlaneGeometry(4, 4), new T.MeshLambertMaterial({ color: '#fff' }))
  hoja.receiveShadow = true
  const luz = new T.DirectionalLight('#fff', 3)
  luz.position.set(0, 0, 5)
  luz.castShadow = true
  luz.shadow.mapSize.set(16, 16)
  s.add(hoja, luz)
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
  cam.position.z = 3
  const lienzo = new T.WebGLRenderTarget(1, 1)
  const color = new Uint8Array(4)
  R.shadowMap.needsUpdate = true
  R.setRenderTarget(lienzo)
  R.render(s, cam)
  R.readRenderTargetPixels(lienzo, 0, 0, 1, 1, color)
  R.setRenderTarget(null)
  lienzo.dispose()
  luz.dispose()
  hoja.geometry.dispose()
  hoja.material.dispose()
  return color[0] > 60
}
