import * as THREE from 'three'
import { isCapturing, lerp } from './motion'

/** What the camera should frame. */
export interface View {
  target: THREE.Vector3
  /** Unit vector from the target towards the camera. */
  from: THREE.Vector3
  width: number
  height: number
  /** `contain` keeps the whole area visible, `cover` fills the window with it. */
  fit: 'contain' | 'cover'
}

/** Softboxes for metal to reflect, with dark gaps so it reads as metal. */
function softboxes(renderer: THREE.WebGLRenderer) {
  const set = new THREE.Scene()
  set.background = new THREE.Color(0.42, 0.44, 0.47)
  const panel = (w: number, h: number, at: [number, number, number], power: number) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(power, power, power),
        side: THREE.DoubleSide,
      }),
    )
    mesh.position.set(...at)
    mesh.lookAt(0, 0, 0)
    set.add(mesh)
  }
  panel(9, 3, [-2, 8, 5], 7)
  panel(2, 7, [-9, 1, 4], 4)
  panel(2, 7, [9, 0, 3], 2.5)
  panel(12, 2, [0, -6, 7], 0.02)
  panel(12, 1.4, [0, 3, 10], 0.02)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromScene(set, 0.02)
  pmrem.dispose()
  disposeTree(set)
  return target
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    o.geometry.dispose()
    for (const m of [o.material, o.customDepthMaterial].flat() as (THREE.Material | undefined)[]) {
      if (!m) continue
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose()
      m.dispose()
    }
    if (o instanceof THREE.InstancedMesh) o.dispose()
  })
}

/** Renderer, lights and camera for a tabletop shot on a transparent background. */
export function createStudio(host: HTMLElement, onResize: () => void) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: isCapturing(),
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.VSMShadowMap
  renderer.domElement.setAttribute('aria-hidden', 'true')
  host.append(renderer.domElement)

  const scene = new THREE.Scene()
  const env = softboxes(renderer)
  scene.environment = env.texture

  const key = new THREE.DirectionalLight(0xffffff, 2.4)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.bias = -0.0005
  scene.add(key, key.target)

  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 100)
  const raycaster = new THREE.Raycaster()

  const place = (view: View) => {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const forHeight = view.height / (2 * t)
    const forWidth = view.width / (2 * t * camera.aspect)
    const distance = view.fit === 'cover' ? Math.min(forHeight, forWidth) : Math.max(forHeight, forWidth)
    return view.target.clone().addScaledVector(view.from, distance)
  }

  const resize = () => {
    const w = host.clientWidth || 1
    const h = host.clientHeight || 1
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  resize()
  const observer = new ResizeObserver(() => {
    resize()
    onResize()
  })
  observer.observe(host)

  if (isCapturing())
    window.__crop = (scale, x, y) => {
      const w = host.clientWidth
      const h = host.clientHeight
      const at = (f: number, size: number) =>
        Math.min(size - size / scale, Math.max(0, f * size - size / scale / 2))
      // Takes effect on the next __step, and on pointer tests straight away.
      camera.setViewOffset(w, h, at(x, w), at(y, h), w / scale, h / scale)
    }

  return {
    scene,
    key,
    maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
    maxTexture: renderer.capabilities.maxTextureSize,
    /** Points the camera at `a`, at `b`, or anywhere on the way between them. */
    look(a: View, b: View, t: number) {
      camera.position.lerpVectors(place(a), place(b), t)
      camera.up.set(0, 1, 0)
      camera.lookAt(
        lerp(a.target.x, b.target.x, t),
        lerp(a.target.y, b.target.y, t),
        lerp(a.target.z, b.target.z, t),
      )
    },
    /** The line from the eye through a pointer event. */
    ray(e: { clientX: number; clientY: number }) {
      const r = renderer.domElement.getBoundingClientRect()
      camera.updateMatrixWorld()
      raycaster.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          1 - ((e.clientY - r.top) / r.height) * 2,
        ),
        camera,
      )
      return raycaster
    },
    render: () => renderer.render(scene, camera),
    dispose() {
      observer.disconnect()
      delete window.__crop
      disposeTree(scene)
      key.dispose()
      env.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
