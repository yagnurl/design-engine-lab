import * as THREE from 'three'
import { prefersReducedMotion, runLoop, smooth } from '../../lab/motion'
import { type View, createStudio } from '../../lab/studio'
import { PLATTER, SLEEVE, createPlayer } from './player'
import { createTurntableSound } from './tunes'

const FLIGHT = 1.35 // seconds from sleeve to platter
const RISE = 1.4 // how far a record slides up before it is clear of its sleeve
const SPIN = 3.5 // radians a second, about 33 turns a minute
const ARM_REST = 0.56
const ARM_PLAY = 0
const FIRST = 2.5 // seconds before an untouched page starts playing records by itself
const EACH = 7 // and how long each one stays on

interface Flight {
  t: number
  /** Seconds to hold still first, so the one leaving gets out of the way. */
  wait: number
  to: 'platter' | 'sleeve'
  from: THREE.Vector3
  tilt: number
}

export function mountRecords(host: HTMLElement) {
  const calm = prefersReducedMotion()
  let dirty = true
  const studio = createStudio(host, () => (dirty = true))
  const { root, sleeves, deck, arm } = createPlayer()
  studio.scene.add(root)
  studio.scene.environmentIntensity = 0.7

  studio.scene.add(new THREE.HemisphereLight('#ffffff', '#8d939a', 0.9))
  studio.key.color.set('#ffffff')
  studio.key.intensity = 1.8
  studio.key.position.set(-3, 6, 10)
  studio.key.shadow.radius = 6
  studio.key.shadow.blurSamples = 20
  studio.key.shadow.normalBias = 0.02
  Object.assign(studio.key.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6, near: 1, far: 30 })

  const elevation = 0.2
  const view: View = {
    target: new THREE.Vector3(0, -0.35, 0.5),
    from: new THREE.Vector3(0, Math.sin(elevation), Math.cos(elevation)),
    width: 10.8,
    height: 7.4,
    fit: 'contain',
  }

  const sound = createTurntableSound()
  const flights = new Map<number, Flight>()
  /** The record that is on the platter or on its way there. */
  let current: number | null = null
  let playing = false
  let turning = 0 // the platter's speed, radians a second
  let armAt = ARM_REST
  let lift = 0
  let touched = false
  let idle = EACH - FIRST

  // --- Moving records ------------------------------------------------------
  const send = (i: number, to: Flight['to'], wait = 0) => {
    const { record } = sleeves[i]
    flights.set(i, { t: 0, wait, to, from: record.position.clone(), tilt: record.rotation.x })
  }
  const takeOff = () => {
    if (current === null) return 0
    const i = current
    current = null
    const wait = playing ? 0.35 : 0 // the needle lifts first
    playing = false
    sound.stop()
    send(i, 'sleeve', wait)
    return wait + 0.45
  }
  const play = (i: number) => {
    if (current === i) return
    const wait = takeOff()
    current = i
    send(i, 'platter', wait)
  }

  const curve = new THREE.CubicBezierCurve3()
  /** Places a record `u` of the way along its flight. */
  const fly = (i: number, flight: Flight, u: number) => {
    const { record, home } = sleeves[i]
    const mouth = home.clone().setY(home.y + RISE)
    const atHome = flight.from.distanceTo(home) < 0.05
    const atPlatter = flight.from.distanceTo(PLATTER) < 0.05
    const above = PLATTER.clone().add(new THREE.Vector3(0, 1.5, 0))
    const rise = 0.28 // share of the flight spent sliding out of the sleeve
    let tilt: number
    if (flight.to === 'platter') {
      if (atHome && u < rise) record.position.lerpVectors(home, mouth, u / rise)
      else {
        const v = atHome ? (u - rise) / (1 - rise) : u
        const start = atHome ? mouth : flight.from
        const lead = atHome ? mouth.clone().setY(mouth.y + 0.7) : start.clone().lerp(above, 0.3)
        curve.v0.copy(start), curve.v1.copy(lead), curve.v2.copy(above), curve.v3.copy(PLATTER)
        curve.getPoint(v, record.position)
      }
      tilt = THREE.MathUtils.lerp(flight.tilt, -Math.PI / 2, smooth((u - 0.34) / 0.56))
    } else {
      // Home goes the same way backwards: over the mouth of the sleeve, then down into it.
      const fall = 1 - rise
      if (u < fall) {
        curve.v0.copy(flight.from)
        curve.v1.copy(atPlatter ? above : flight.from)
        curve.v2.copy(mouth).setY(mouth.y + 0.7)
        curve.v3.copy(mouth)
        curve.getPoint(u / fall, record.position)
      } else record.position.lerpVectors(mouth, home, (u - fall) / rise)
      tilt = THREE.MathUtils.lerp(flight.tilt, 0, smooth(u / 0.55))
    }
    record.rotation.x = tilt
  }

  // --- The hand ------------------------------------------------------------
  let grip:
    | { kind: 'record'; i: number; x: number; y: number; moved: boolean }
    | { kind: 'scratch'; angle: number; turned: number }
    | null = null
  const reach = new THREE.Vector3()
  const held = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.3)
  const flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), -PLATTER.y)

  const under = (e: PointerEvent) => {
    const ray = studio.ray(e)
    const things = sleeves.flatMap((s) => [s.sleeve, s.record])
    const hit = ray.intersectObjects([...things, deck], true)[0]
    if (!hit) return null
    const i = sleeves.findIndex((s) => s.sleeve === hit.object || s.record === hit.object)
    if (i >= 0) return { i, record: hit.object === sleeves[i].record }
    let part: THREE.Object3D | null = hit.object
    while (part && part !== arm) part = part.parent
    return { i: -1, arm: !!part }
  }
  const bearing = (e: PointerEvent) => {
    const p = studio.ray(e).ray.intersectPlane(flat, reach)
    return p ? Math.atan2(p.x - PLATTER.x, p.z - PLATTER.z) : 0
  }

  const down = (e: PointerEvent) => {
    // Sound may start only now, so a record already turning gets its music here.
    const first = !touched
    touched = true
    sound.wake()
    if (first && playing) sound.play(current!)
    const hit = under(e)
    if (!hit) return
    if (hit.i >= 0) {
      if (hit.i === current && hit.record && playing) grip = { kind: 'scratch', angle: bearing(e), turned: 0 }
      else if (hit.i !== current && !flights.has(hit.i)) grip = { kind: 'record', i: hit.i, x: e.clientX, y: e.clientY, moved: false }
    } else if (hit.arm) takeOff()
    if (grip) host.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    dirty = true
    if (grip?.kind === 'scratch') {
      const angle = bearing(e)
      const turn = Math.atan2(Math.sin(angle - grip.angle), Math.cos(angle - grip.angle))
      grip.angle = angle
      grip.turned += turn
    } else if (grip?.kind === 'record') {
      grip.moved ||= Math.hypot(e.clientX - grip.x, e.clientY - grip.y) > 8
      if (!grip.moved) return
      const p = studio.ray(e).ray.intersectPlane(held, reach)
      if (!p) return
      const { record, home } = sleeves[grip.i]
      record.position.copy(p)
      // It lays itself flatter the closer it gets to the turntable.
      record.rotation.x = (-Math.PI / 2) * 0.8 * smooth((home.y - p.y) / (home.y - PLATTER.y))
    }
    const hit = under(e)
    host.style.cursor = grip ? 'grabbing' : hit && (hit.i >= 0 || hit.arm) ? (hit.i === current ? 'grab' : 'pointer') : ''
  }
  const up = () => {
    if (grip?.kind === 'record') {
      const { i, moved } = grip
      const low = sleeves[i].record.position.y < SLEEVE.y - SLEEVE.size / 2
      if (!moved || low) play(i)
      else send(i, 'sleeve')
    }
    grip = null
    host.style.cursor = ''
  }
  host.addEventListener('pointerdown', down)
  host.addEventListener('pointermove', move)
  host.addEventListener('pointerup', up)
  host.addEventListener('pointercancel', up)

  // --- Every step ----------------------------------------------------------
  const update = (dt: number) => {
    // Until someone touches it, the page shows itself.
    if (!touched && !calm && (idle += dt) >= EACH) {
      idle = 0
      play(current === null ? 1 : (current + 2) % sleeves.length)
    }

    for (const [i, flight] of flights) {
      dirty = true
      if (flight.wait > 0) {
        flight.wait -= dt
        continue
      }
      flight.t = calm ? 1 : Math.min(flight.t + dt / FLIGHT, 1)
      fly(i, flight, smooth(flight.t) * 0.7 + flight.t * 0.3)
      if (flight.t < 1) continue
      flights.delete(i)
      if (flight.to === 'sleeve') sleeves[i].record.rotation.set(0, 0, 0)
    }

    const landed = current !== null && !flights.has(current)
    // Needle over, then down, then the music.
    const armTo = landed ? ARM_PLAY : ARM_REST
    const ease = 1 - Math.exp(-dt * 6)
    armAt += (armTo - armAt) * ease
    lift += ((Math.abs(armTo - armAt) > 0.03 ? 1 : 0) - lift) * (1 - Math.exp(-dt * 10))
    arm.rotation.y = armAt
    arm.position.y = lift * 0.09
    if (landed && !playing && Math.abs(armAt - ARM_PLAY) < 0.02 && lift < 0.08) {
      playing = true
      sound.play(current!)
    }

    if (grip?.kind === 'scratch') {
      turning += (grip.turned / Math.max(dt, 1e-3) - turning) * (1 - Math.exp(-dt * 25))
      grip.turned = 0
    } else turning += ((landed ? SPIN : 0) - turning) * (1 - Math.exp(-dt * (landed ? 3 : 1.6)))
    if (current !== null && landed) sleeves[current].record.rotation.z += turning * dt
    sound.speed(turning / SPIN)

    if (Math.abs(turning) > 0.01 || Math.abs(armTo - armAt) > 0.001 || lift > 0.001) dirty = true
  }

  const render = () => {
    if (!dirty) return
    dirty = false
    studio.look(view, view, 0)
    studio.render()
  }

  const stop = runLoop(update, render)

  return {
    dispose() {
      stop()
      sound.dispose()
      host.removeEventListener('pointerdown', down)
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerup', up)
      host.removeEventListener('pointercancel', up)
      studio.dispose()
    },
  }
}
