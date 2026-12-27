import * as THREE from 'three'
import { clamp, prefersReducedMotion, runLoop, smooth } from '../../lab/motion'
import { type View, createStudio } from '../../lab/studio'
import { PLATTER, createPlayer } from './player'
import { createTurntableSound } from './tunes'

const FLIGHT = 1.35 // seconds from sleeve to platter
const RISE = 1.25 // how far a record slides up before it is clear of its sleeve
const SPIN = 3.5 // radians a second, about 33 turns a minute
const ARM_REST = 0.56
const ARM_PLAY = 0
const FIRST = 2.5 // seconds before an untouched page starts playing records by itself
const EACH = 8 // and how long each one stays on

interface Flight {
  t: number
  /** Seconds to hold still first, so the one leaving gets out of the way. */
  wait: number
  to: 'platter' | 'sleeve'
  from: THREE.Vector3
  tilt: number
  yaw: number
}

export function mountRecords(host: HTMLElement) {
  const calm = prefersReducedMotion()
  let dirty = true
  const studio = createStudio(host, () => (dirty = true))
  const { root, sleeves, deck, arm, arrange, home } = createPlayer()
  studio.scene.add(root)
  studio.scene.environmentIntensity = 0.7

  studio.scene.add(new THREE.HemisphereLight('#ffffff', '#8d939a', 0.9))
  studio.key.color.set('#ffffff')
  studio.key.intensity = 1.8
  studio.key.position.set(-3, 6, 10)
  studio.key.shadow.radius = 6
  studio.key.shadow.blurSamples = 20
  studio.key.shadow.normalBias = 0.02
  Object.assign(studio.key.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, near: 1, far: 32 })

  const elevation = 0.24
  const view: View = {
    target: new THREE.Vector3(0, -0.45, 0),
    from: new THREE.Vector3(0, Math.sin(elevation), Math.cos(elevation)),
    width: 9.8,
    height: 7,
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
  const count = sleeves.length
  let at = 0 // where the carousel is, in sleeves; fractions are between two
  let goal = 0 // where it is heading
  let due = false // the front record still has to be put on
  let wheeled = 0
  const front = () => ((Math.round(at) % count) + count) % count

  // --- Moving records ------------------------------------------------------
  const send = (i: number, to: Flight['to'], wait = 0) => {
    const { record } = sleeves[i]
    flights.set(i, { t: 0, wait, to, from: record.position.clone(), tilt: record.rotation.x, yaw: record.rotation.y })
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
  /** Turns the carousel to `to`; whatever stops in front gets played. */
  const turnTo = (to: number) => {
    goal = to
    due = true
  }

  const curve = new THREE.CubicBezierCurve3()
  const house = new THREE.Vector3()
  /** Places a record `u` of the way along its flight. Its sleeve may be moving meanwhile. */
  const fly = (i: number, flight: Flight, u: number) => {
    const { record, holder } = sleeves[i]
    home(i, house)
    const mouth = house.clone().setY(house.y + RISE)
    const above = PLATTER.clone().add(new THREE.Vector3(0, 1.5, 0))
    const atPlatter = flight.from.distanceTo(PLATTER) < 0.05
    const rise = 0.28 // share of the flight spent in the sleeve's mouth
    let tilt: number
    let yaw: number
    if (flight.to === 'platter') {
      const tucked = flight.from.distanceTo(house) < 0.2
      if (tucked && u < rise) record.position.lerpVectors(house, mouth, u / rise)
      else {
        const v = tucked ? (u - rise) / (1 - rise) : u
        const start = tucked ? mouth : flight.from
        const lead = tucked ? mouth.clone().setY(mouth.y + 0.6) : start.clone().lerp(above, 0.3)
        curve.v0.copy(start), curve.v1.copy(lead), curve.v2.copy(above), curve.v3.copy(PLATTER)
        curve.getPoint(v, record.position)
      }
      tilt = THREE.MathUtils.lerp(flight.tilt, -Math.PI / 2, smooth((u - 0.34) / 0.56))
      yaw = THREE.MathUtils.lerp(flight.yaw, 0, smooth((u - 0.2) / 0.5))
    } else {
      const fall = 1 - rise
      if (u < fall) {
        curve.v0.copy(flight.from)
        curve.v1.copy(atPlatter ? above : flight.from)
        curve.v2.copy(mouth).setY(mouth.y + 0.6)
        curve.v3.copy(mouth)
        curve.getPoint(u / fall, record.position)
      } else record.position.lerpVectors(mouth, house, (u - fall) / rise)
      tilt = THREE.MathUtils.lerp(flight.tilt, 0, smooth(u / 0.55))
      yaw = THREE.MathUtils.lerp(flight.yaw, holder.rotation.y, smooth((u - 0.4) / 0.4))
    }
    record.rotation.x = tilt
    record.rotation.y = yaw
  }

  // --- The hand ------------------------------------------------------------
  let grip:
    | { kind: 'turn'; x: number; from: number; moved: boolean; speed: number; last: number; time: number; hit: number }
    | { kind: 'scratch'; angle: number; turned: number }
    | null = null
  const reach = new THREE.Vector3()
  const flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), -PLATTER.y)

  const under = (e: PointerEvent) => {
    const ray = studio.ray(e)
    const things = sleeves.flatMap((s) => [s.plate, s.record])
    const hit = ray.intersectObjects([...things, deck], true)[0]
    if (!hit) return { sleeve: -1, record: -1, arm: false }
    const record = sleeves.findIndex((s) => s.record === hit.object)
    const sleeve = sleeves.findIndex((s) => s.plate === hit.object)
    let part: THREE.Object3D | null = hit.object
    while (part && part !== arm) part = part.parent
    return { sleeve: sleeve >= 0 ? sleeve : record, record, arm: !!part }
  }
  const bearing = (e: PointerEvent) => {
    const p = studio.ray(e).ray.intersectPlane(flat, reach)
    return p ? Math.atan2(p.x - PLATTER.x, p.z - PLATTER.z) : 0
  }
  /** A drag this wide turns the carousel by one record. */
  const stride = () => Math.max(90, host.clientWidth * 0.16)

  /** The first touch hands the page over, and allows sound. */
  const take = () => {
    const first = !touched
    touched = true
    sound.wake()
    if (first && playing) sound.play(current!)
  }
  const down = (e: PointerEvent) => {
    take()
    const hit = under(e)
    if (hit.arm) {
      due = false
      takeOff()
      return
    }
    if (hit.record >= 0 && hit.record === current && playing) grip = { kind: 'scratch', angle: bearing(e), turned: 0 }
    else grip = { kind: 'turn', x: e.clientX, from: at, moved: false, speed: 0, last: at, time: e.timeStamp, hit: hit.sleeve }
    host.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    if (grip?.kind === 'scratch') {
      const angle = bearing(e)
      grip.turned += Math.atan2(Math.sin(angle - grip.angle), Math.cos(angle - grip.angle))
      grip.angle = angle
    } else if (grip) {
      grip.moved ||= Math.abs(e.clientX - grip.x) > 6
      if (grip.moved) {
        at = goal = grip.from - (e.clientX - grip.x) / stride()
        const dt = Math.max(e.timeStamp - grip.time, 8) / 1000
        grip.speed = (at - grip.last) / dt
        grip.last = at
        grip.time = e.timeStamp
        dirty = true
      }
    }
    const hit = under(e)
    host.style.cursor = grip ? 'grabbing' : hit.arm || (hit.sleeve >= 0 && hit.sleeve !== front()) ? 'pointer' : 'grab'
  }
  const up = (e: PointerEvent) => {
    if (grip?.kind === 'turn') {
      if (grip.moved) {
        // A flick carries it on a little, unless the hand had already stopped.
        const carry = e.timeStamp - grip.time < 80 ? clamp(grip.speed * 0.18, -1.5, 1.5) : 0
        turnTo(Math.round(at + carry))
      } else if (grip.hit >= 0) {
        // The shortest way round to the sleeve that was touched.
        let by = (((grip.hit - front()) % count) + count) % count
        if (by > count / 2) by -= count
        turnTo(Math.round(at) + by)
      }
    }
    grip = null
    host.style.cursor = ''
  }
  const wheel = (e: WheelEvent) => {
    e.preventDefault()
    take()
    wheeled += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
    if (Math.abs(wheeled) < 60) return
    turnTo(Math.round(goal) + Math.sign(wheeled))
    wheeled = 0
  }
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    take()
    turnTo(Math.round(goal) + (e.key === 'ArrowRight' ? 1 : -1))
  }
  host.addEventListener('pointerdown', down)
  host.addEventListener('pointermove', move)
  host.addEventListener('pointerup', up)
  host.addEventListener('pointercancel', up)
  host.addEventListener('wheel', wheel, { passive: false })
  window.addEventListener('keydown', key)

  // --- Every step ----------------------------------------------------------
  const update = (dt: number) => {
    // Until someone touches it, the page shows itself.
    if (!touched && !calm && (idle += dt) >= EACH) {
      idle = 0
      turnTo(current === null ? Math.round(goal) : Math.round(goal) + 1)
    }

    // The carousel eases toward its goal; a record that leaves the front goes home.
    if (grip?.kind !== 'turn' && at !== goal) {
      at = calm || Math.abs(goal - at) < 0.002 ? goal : at + (goal - at) * (1 - Math.exp(-dt * 7))
      dirty = true
    }
    arrange(at)
    if (current !== null && Math.abs(Math.round(at) - at) < 0.5 && front() !== current) takeOff()
    if (due && grip?.kind !== 'turn' && Math.abs(goal - at) < 0.06) {
      due = false
      play(front())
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
      if (flight.to === 'sleeve') sleeves[i].record.rotation.z = 0
    }
    // Records at rest ride along with their sleeves.
    sleeves.forEach(({ holder, record }, i) => {
      if (i === current || flights.has(i)) return
      home(i, record.position)
      record.rotation.set(0, holder.rotation.y, 0)
    })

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
      host.removeEventListener('wheel', wheel)
      window.removeEventListener('keydown', key)
      studio.dispose()
    },
  }
}
