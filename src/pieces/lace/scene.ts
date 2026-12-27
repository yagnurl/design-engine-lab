import * as THREE from 'three'
import { clamp, prefersReducedMotion, runLoop, smooth } from '../../lab/motion'
import { type View, createStudio } from '../../lab/studio'
import { Cloth } from './cloth'
import { DECK, HINGE, LID, SCREEN, createLaptop } from './laptop'
import { BOUNDS, type Motif, crochet } from './yarn'

const SIZE = 1.55 // world size of one lace unit
const COLS = 36
const PITCH = ((BOUNDS.right - BOUNDS.left) * SIZE) / COLS
const ROWS = Math.ceil(((BOUNDS.bottom - BOUNDS.top) * SIZE) / PITCH)
const GATHER = 0.935 // the top edge is laid slightly loose, which makes the folds
const IDLE = 4 // seconds without a touch before the screen is covered again
const SLIP = 1.6 // how far a thread stretches before it slides off the lid

export interface LaceScene {
  setFullscreen: (on: boolean) => void
  /** Lets the lace slide off if it is on the lid, lays it back if it isn't. */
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
    new THREE.ShadowMaterial({ color: '#4a463f', opacity: 0.09 }),
  )
  table.receiveShadow = true
  studio.scene.add(table)

  studio.key.position.set(-3.6, 7.2, 7.5)
  studio.key.target.position.set(0, 1.6, 0.6)
  studio.key.shadow.radius = 5
  studio.key.shadow.blurSamples = 14
  studio.key.shadow.normalBias = 0.012
  Object.assign(studio.key.shadow.camera, { left: -3.9, right: 3.9, top: 3.4, bottom: -3.4, near: 2, far: 18 })

  // --- Views ---------------------------------------------------------------
  const elevation = 0.12
  const desk: View = {
    target: new THREE.Vector3(0, 1.45, 0.7),
    from: new THREE.Vector3(0, Math.sin(elevation), Math.cos(elevation)),
    width: 7.4,
    height: 7.6,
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
    return x + y < 1.15
  }
  const cloth = new Cloth(COLS, ROWS, PITCH, inside, {
    top: LID.height,
    depth: LID.depth,
    halfWidth: LID.width / 2,
    lean: LID.tilt,
    lift: HINGE,
    deck: DECK,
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
  // The cloth moves all the time; one generous sphere keeps pointer tests cheap and right.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 1), 20)
  const cotton = new THREE.MeshPhysicalMaterial({
    map,
    color: new THREE.Color(1.06, 1.06, 1.06),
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

  // --- Laying it down ------------------------------------------------------
  // Each column of the top edge travels from wherever it is, up and over, to its place on the lid.
  const top = LID.height + 0.022
  const home = Array.from({ length: COLS + 1 }, (_, c) => {
    const u = c / COLS
    return new THREE.Vector3(
      (u - 0.5) * COLS * PITCH * GATHER,
      top,
      -LID.depth * 0.55 + 0.05 * (1 + Math.sin(u * Math.PI * 13 + 0.6 * Math.sin(u * 9))),
    )
  })
  const start = home.map(() => new THREE.Vector3())
  const over = new THREE.Vector3()
  const edge = (c: number) => cloth.index(c, 0)

  const carry = (seconds: number) => {
    for (let c = 0; c <= COLS; c++) {
      // The left corner arrives first, as if one hand led the other.
      const t = smooth((seconds - (0.28 * c) / COLS) / 1.85)
      const to = home[c]
      over.set(to.x * 0.96, Math.max(to.y + 0.7, start[c].y * 0.4 + to.y * 0.6), 1.15)
      const a = (1 - t) * (1 - t)
      const b = 2 * t * (1 - t)
      const d = t * t
      cloth.pin(
        edge(c),
        start[c].x * a + over.x * b + to.x * d,
        start[c].y * a + over.y * b + to.y * d,
        start[c].z * a + over.z * b + to.z * d,
      )
    }
  }

  /** away: out of sight. laying: on its way. draped: hooked over the lid. loose: off the lid. */
  let state: 'away' | 'laying' | 'draped' | 'loose' = 'away'
  let phase = 0 // seconds since the state changed
  let quiet = IDLE - 1.3 // seconds since anybody touched anything
  let hooked = 0 // columns still holding on to the lid
  const attached = home.map(() => false)
  let awake = 1
  let sleeping = false // nothing moves, so nothing needs drawing
  let drawn = false
  lace.visible = false

  const enter = (next: typeof state) => {
    const was = state === 'laying' || state === 'draped'
    const is = next === 'laying' || next === 'draped'
    state = next
    phase = 0
    sleeping = false
    if (was !== is) onCover(is)
  }

  const lay = () => {
    drop()
    if (state === 'away') {
      cloth.reset(-0.5 * COLS * PITCH, top + 4.4, 0.4)
      lace.visible = true
    }
    home.forEach((_, c) => start[c].fromArray(cloth.pos, edge(c) * 3))
    attached.fill(true)
    hooked = COLS + 1
    enter('laying')
    if (!calm) return
    // No flight: work out where the lace comes to rest, then just fade it in.
    cloth.reset(-0.5 * COLS * PITCH, top, 0.05)
    carry(9)
    for (let i = 0; i < 360; i++) cloth.step(H)
    cotton.opacity = 0
  }

  const unhook = (c: number) => {
    if (!attached[c]) return
    attached[c] = false
    hooked--
    if (!held.has(edge(c))) cloth.release(edge(c))
  }

  /** Lets the whole thing slide off the lid. */
  const slip = () => {
    home.forEach((_, c) => unhook(c))
    enter('loose')
  }

  // --- The hand ------------------------------------------------------------
  const HOLD = 0.17 // radius of cloth gathered between the fingers
  /** Points in the hand, with where each sits relative to the fingertips. */
  const held = new Map<number, THREE.Vector3>()
  const hand = new THREE.Vector3()
  const reach = new THREE.Vector3()
  const plane = new THREE.Plane()

  /** Where the pointer meets a sheet of air `z` in front of the screen, in the lid's frame. */
  const pointAt = (e: PointerEvent, z: number, out: THREE.Vector3) => {
    const { ray } = studio.ray(e)
    plane.setFromNormalAndCoplanarPoint(saver.from, lid.localToWorld(new THREE.Vector3(0, 0, z)))
    return ray.intersectPlane(plane, out) ? lid.worldToLocal(out) : null
  }
  const touching = (e: PointerEvent) =>
    lace.visible && state !== 'away' ? studio.ray(e).intersectObject(lace)[0] : undefined

  const grab = (e: PointerEvent) => {
    const hit = touching(e)
    if (!hit || (e.pointerType === 'mouse' && e.button !== 0)) return
    quiet = 0
    sleeping = false
    if (state === 'laying') enter('draped')
    hand.copy(lid.worldToLocal(hit.point))
    reach.copy(hand)
    for (let i = 0; i < cloth.pos.length / 3; i++) {
      const offset = new THREE.Vector3().fromArray(cloth.pos, i * 3).sub(hand)
      if (offset.length() < HOLD) held.set(i, offset)
    }
    host.setPointerCapture(e.pointerId)
    host.style.cursor = 'grabbing'
  }

  const drop = () => {
    if (!held.size) return
    for (const i of held.keys()) cloth.release(i)
    held.clear()
    host.style.cursor = ''
    if (state !== 'draped') return
    // Barely moved: the hands put the edge straight again.
    if (hooked < COLS + 1) lay()
  }

  /** Let go at the top of the lid and it is laid back; anywhere else it falls. */
  const letGo = () => {
    if (!held.size) return
    quiet = 0
    const back = state === 'loose' && hand.y > top - 0.4 && Math.abs(hand.x) < LID.width / 2
    drop()
    if (back) lay()
  }

  const move = (e: PointerEvent) => {
    quiet = 0
    if (held.size) {
      pointAt(e, 0.38, reach)
      return
    }
    const hit = touching(e)
    host.style.cursor = hit ? 'grab' : ''
    if (!hit) return
    const at = lid.worldToLocal(hit.point)
    const scale = 0.00016
    cloth.brush(
      at.x,
      at.y,
      clamp(e.movementX, -30, 30) * scale,
      clamp(-e.movementY, -30, 30) * scale,
      0.28,
    )
    sleeping = false
  }
  host.addEventListener('pointerdown', grab)
  host.addEventListener('pointermove', move)
  host.addEventListener('pointerup', letGo)
  host.addEventListener('pointercancel', letGo)

  // --- Every step ----------------------------------------------------------
  const H = 1 / 120
  let owed = 0
  const advance = () => {
    if (state === 'laying') {
      if (!calm) carry(phase - owed)
      cloth.wind = Math.max(cloth.wind * Math.pow(0.12, H), phase < 1.9 && !calm ? 1.1 : 0)
      if (phase > 2.3) enter('draped')
    } else cloth.wind *= Math.pow(0.12, H)

    if (held.size) {
      hand.lerp(reach, 1 - Math.exp(-H * 26))
      for (const [i, offset] of held) {
        // Fingers pinch the cloth together a little.
        offset.multiplyScalar(offset.length() > HOLD * 0.6 ? 1 - H * 3 : 1)
        const y = Math.max(hand.y + offset.y, 0.1)
        cloth.pin(i, hand.x + offset.x, y, hand.z + offset.z)
      }
    }
    cloth.step(H)

    if (state !== 'draped' || !held.size) return
    // Threads pulled too hard slide off the lid, which passes the load to their neighbours.
    // Only the tightest one goes at a time, so the edge peels away instead of dropping at once.
    let tightest = -1
    let most = SLIP
    for (let c = 0; c <= COLS; c++) {
      if (!attached[c]) continue
      if (held.has(edge(c))) unhook(c)
      const pull = cloth.strain(edge(c), cloth.index(c, 1))
      if (pull > most) [most, tightest] = [pull, c]
    }
    if (tightest >= 0) unhook(tightest)
    if (hooked < (COLS + 1) * 0.45) slip()
  }

  const update = (dt: number) => {
    phase += dt
    if (!held.size) quiet += dt
    if ((state === 'away' || state === 'loose') && quiet > IDLE) lay()

    const covered = state === 'laying' || state === 'draped'
    const before = awake + zoom
    awake = clamp(awake + (covered ? -dt / 1.6 : dt / 0.35))
    zoom = calm ? zoomTarget : clamp(zoom + (Math.sign(zoomTarget - zoom) * dt) / 1.1)
    if (awake + zoom !== before) drawn = false
    if (calm && cotton.opacity < 1) {
      cotton.opacity = clamp(cotton.opacity + dt / 0.4)
      drawn = false
    }

    if (sleeping || !lace.visible) return
    owed = Math.min(owed + dt, 0.05)
    while (owed >= H) {
      owed -= H
      advance()
    }
    geometry.attributes.position.needsUpdate = true
    geometry.computeVertexNormals()
    drawn = false
    sleeping =
      !held.size && state !== 'laying' && phase > 1.5 && cloth.wind < 0.02 && cloth.motion() < 5e-5
  }

  const draw = (now = false) => {
    if (drawn && !now) return
    drawn = true
    setAwake(smooth(awake))
    studio.look(desk, saver, smooth(zoom))
    studio.render()
  }

  const stop = runLoop(update, () => draw())

  return {
    setFullscreen(on) {
      zoomTarget = on ? 1 : 0
    },
    toggle() {
      quiet = 0
      if (state === 'laying' || state === 'draped') slip()
      else lay()
    },
    dispose() {
      stop()
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerdown', grab)
      host.removeEventListener('pointerup', letGo)
      host.removeEventListener('pointercancel', letGo)
      studio.dispose()
    },
  }
}
