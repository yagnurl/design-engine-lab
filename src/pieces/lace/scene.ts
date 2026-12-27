import * as THREE from 'three'
import { clamp, lerp, prefersReducedMotion, runLoop, smooth } from '../../lab/motion'
import { type View, createStudio } from '../../lab/studio'
import { Cloth } from './cloth'
import { LID, SCREEN, createLaptop } from './laptop'
import { BOUNDS, type Motif, crochet } from './yarn'

const SIZE = 2.18 // world size of one lace unit
const COLS = 46
const PITCH = ((BOUNDS.right - BOUNDS.left) * SIZE) / COLS
const ROWS = Math.ceil(((BOUNDS.bottom - BOUNDS.top) * SIZE) / PITCH)
const GATHER = 0.935 // the top edge is laid slightly loose, which makes the folds
const IDLE = 2.6 // seconds without a touch before the screen is covered again

export interface LaceScene {
  setFullscreen: (on: boolean) => void
  /** Lifts the lace if it is down, lays it if it is up. */
  toggle: () => void
  dispose: () => void
}

export function mountLace(
  host: HTMLElement,
  motif: Motif,
  onCover: (covered: boolean) => void,
): LaceScene {
  const calm = prefersReducedMotion()
  const studio = createStudio(host, () => draw(true))
  studio.scene.environmentIntensity = 0.7

  const { root, lid, setAwake } = createLaptop()
  studio.scene.add(root)
  root.updateMatrixWorld(true)

  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ color: '#2b0610', opacity: 0.4 }),
  )
  table.receiveShadow = true
  studio.scene.add(table)

  studio.key.position.set(-3.6, 7.2, 7.5)
  studio.key.target.position.set(0, 1.6, 0.6)
  studio.key.shadow.radius = 3.2
  studio.key.shadow.blurSamples = 14
  studio.key.shadow.normalBias = 0.012
  Object.assign(studio.key.shadow.camera, { left: -3.9, right: 3.9, top: 3.4, bottom: -3.4, near: 2, far: 18 })

  // --- Views ---------------------------------------------------------------
  const elevation = 0.12
  const desk: View = {
    target: new THREE.Vector3(0, 1.28, 0.7),
    from: new THREE.Vector3(0, Math.sin(elevation), Math.cos(elevation)),
    width: 6.5,
    height: 6,
    fit: 'contain',
  }
  const saver: View = {
    target: lid.localToWorld(new THREE.Vector3(0, SCREEN.y, 0)),
    from: new THREE.Vector3(0, Math.sin(LID.tilt), Math.cos(LID.tilt)),
    width: SCREEN.width,
    height: SCREEN.height,
    fit: 'cover',
  }
  let zoom = 0
  let zoomTarget = 0

  // --- Lace ----------------------------------------------------------------
  const width = Math.min(3072, studio.maxTexture)
  const { colour, normal } = crochet(motif, width)
  const texture = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(canvas)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = studio.maxAnisotropy
    return t
  }
  const map = texture(colour, true)
  const inside = (c: number, r: number) => {
    const x = Math.abs(BOUNDS.left + (c * PITCH) / SIZE)
    const y = BOUNDS.top + (r * PITCH) / SIZE
    return x + y < 1.24
  }
  const cloth = new Cloth(COLS, ROWS, PITCH, inside, {
    top: LID.height,
    depth: LID.depth,
    halfWidth: LID.width / 2,
  })
  const geometry = new THREE.BufferGeometry()
  const uv: number[] = []
  const index: number[] = []
  for (let r = 0; r <= ROWS; r++)
    for (let c = 0; c <= COLS; c++) {
      uv.push(c / COLS, 1 - (r * PITCH) / SIZE / (BOUNDS.bottom - BOUNDS.top))
      if (c === COLS || r === ROWS) continue
      const [a, b, d, e] = [
        cloth.index(c, r),
        cloth.index(c + 1, r),
        cloth.index(c, r + 1),
        cloth.index(c + 1, r + 1),
      ]
      const [ka, kb, kd, ke] = [inside(c, r), inside(c + 1, r), inside(c, r + 1), inside(c + 1, r + 1)]
      if (ka && kb && kd) index.push(a, d, b)
      if (kb && kd && ke) index.push(b, d, e)
    }
  geometry.setAttribute('position', new THREE.BufferAttribute(cloth.pos, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  const cotton = new THREE.MeshPhysicalMaterial({
    map,
    color: new THREE.Color(1.14, 1.13, 1.12),
    normalMap: texture(normal, false),
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.92,
    sheen: 0.25,
    sheenRoughness: 0.6,
    side: THREE.DoubleSide,
    transparent: true,
    alphaTest: 0.03,
  })
  const lace = new THREE.Mesh(geometry, cotton)
  lace.customDepthMaterial = new THREE.MeshDepthMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide })
  lace.castShadow = lace.receiveShadow = true
  lace.frustumCulled = false
  lace.renderOrder = 2
  lid.add(lace)

  // --- The hands that lay it down and take it away -------------------------
  const top = LID.height + 0.022
  /** `down` runs 0 (out of sight) to 1 (on the lid), separately for each corner. */
  const hold = (left: number, right: number, leaving: boolean) => {
    for (let c = 0; c <= COLS; c++) {
      const u = c / COLS
      const down = lerp(left, right, u)
      const x = (u - 0.5) * COLS * PITCH * GATHER
      const away = 1 - down
      // Held in front of the lid on the way down, set back onto its edge at the end.
      const forward = 0.75 * Math.sin(Math.PI * clamp(down)) * (leaving ? 1.3 : 1) + away * 0.4
      const droop = Math.sin(u * Math.PI) * 0.16 * smooth(away * 5)
      cloth.pin(
        cloth.index(c, 0),
        x * (1 - 0.05 * smooth(away * 4)),
        top + away * 4.4 - droop,
        -LID.depth * 0.55 + forward + 0.05 * (1 + Math.sin(u * Math.PI * 13 + 0.6 * Math.sin(u * 9))),
      )
    }
  }

  let time = 0
  let phase = 1 // progress of the current move, in seconds
  let covered = false
  let quiet = IDLE - 1.3 // how long nobody has touched anything
  let awake = 1
  let sleeping = false // nothing moves, so nothing needs drawing
  let force = false

  hold(0, 0, true)
  cloth.reset(-0.5 * COLS * PITCH, top + 4.4, 0.4)
  lace.visible = false

  const cover = (next: boolean) => {
    if (next === covered) return
    covered = next
    phase = 0
    sleeping = false
    if (next && !calm) {
      hold(0, 0, false)
      cloth.reset(-0.5 * COLS * PITCH, top + 4.4, 0.4)
    }
    if (next) lace.visible = true
    if (calm && next) {
      // No drop: work out where the lace comes to rest, then just fade it in.
      hold(1, 1, false)
      cloth.reset(-0.5 * COLS * PITCH, top, 0.05)
      for (let i = 0; i < 360; i++) cloth.step(1 / 120)
    }
    onCover(next)
  }

  const H = 1 / 120
  let owed = 0
  const update = (dt: number) => {
    time += dt
    quiet += dt
    phase += dt
    if (!covered && quiet > IDLE) cover(true)

    const wasAwake = awake
    awake = clamp(awake + (covered ? -dt / 1.6 : dt / 0.35))
    if (awake !== wasAwake) sleeping = false
    const wasZoom = zoom
    zoom = calm ? zoomTarget : clamp(zoom + (Math.sign(zoomTarget - zoom) * dt) / 1.1)
    if (zoom !== wasZoom) sleeping = false

    if (sleeping || !lace.visible) return
    if (calm) {
      cotton.opacity = clamp(cotton.opacity + (covered ? dt : -dt) / 0.4)
      if (!covered && cotton.opacity === 0) lace.visible = false
      return
    }
    owed = Math.min(owed + dt, 0.05)
    while (owed >= H) {
      owed -= H
      const p = phase - owed
      if (covered) hold(smooth(p / 1.75), smooth((p - 0.28) / 1.75), false)
      // Pulled off by the right corner, the left one following.
      else hold(1 - Math.pow(clamp((p - 0.17) / 0.72), 2), 1 - Math.pow(clamp(p / 0.72), 2), true)
      // Air stirs it while it travels, and dies away once it is down.
      cloth.wind = Math.max(cloth.wind * Math.pow(0.12, H), covered && p < 1.9 ? 1.1 : 0)
      cloth.step(H)
    }
    if (!covered && phase > 1.15) lace.visible = false
    geometry.attributes.position.needsUpdate = true
    geometry.computeVertexNormals()
    if (covered && phase > 3.5 && cloth.wind < 0.02 && cloth.motion() < 4e-5) {
      sleeping = true
      force = true
    }
  }

  const draw = (now = false) => {
    if (!now && !force && (sleeping || !lace.visible) && awake === (covered ? 0 : 1) && zoom === zoomTarget && idleDrawn)
      return
    idleDrawn = true
    force = false
    setAwake(smooth(awake))
    studio.look(desk, saver, smooth(zoom))
    studio.render()
  }
  let idleDrawn = false

  // --- Waking up -----------------------------------------------------------
  let nudge = 0
  let last: { x: number; y: number; t: number } | null = null
  const wake = () => {
    quiet = 0
    if (covered && phase > 1.2) cover(false)
  }
  const move = (e: PointerEvent) => {
    const from = last
    last = { x: e.clientX, y: e.clientY, t: e.timeStamp }
    if (!from) return
    const far = Math.hypot(e.clientX - from.x, e.clientY - from.y)
    nudge = nudge * Math.exp(-(e.timeStamp - from.t) / 600) + far
    if (!covered) quiet = 0
    // A small stir only makes the lace sway. A real move takes it off.
    else if (nudge > 90) wake()
    else if (far > 0) {
      cloth.wind = Math.min(3.2, cloth.wind + far * 0.09)
      sleeping = false
    }
  }
  const key = (e: KeyboardEvent) => {
    if (!['Tab', 'Shift', 'Enter', ' ', 'Escape'].includes(e.key)) wake()
  }
  host.addEventListener('pointermove', move)
  host.addEventListener('pointerdown', wake)
  window.addEventListener('keydown', key)

  if (calm) cotton.opacity = 0
  const stop = runLoop(update, () => draw())

  return {
    setFullscreen(on) {
      zoomTarget = on ? 1 : 0
    },
    toggle() {
      quiet = covered ? 0 : IDLE
      cover(!covered)
    },
    dispose() {
      stop()
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', key)
      studio.dispose()
    },
  }
}
