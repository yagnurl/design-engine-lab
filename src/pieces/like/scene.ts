import { clamp, lerp, prefersReducedMotion, runLoop, smooth } from '../../lab/motion'
import { HEART, type Point, RED, drawStitch, heartPoint, heartStitches } from './stitches'

// All lengths are in the post's own pixels unless said otherwise.
const POST = { width: 1097, height: 790 }
const AT: Point = [617, 748] // the middle of the heart
const SIZE = 34 // how wide the heart is
const PAD = 560 // the square the canvas covers, centred on the heart
const CLOSE = 5 // how near the camera comes
const SEW = 2.8 // seconds to fill the heart

/** The post, the needle and the thread. Returns the way to take it all down. */
export function mountEmbroidery(
  stage: HTMLElement,
  post: HTMLElement,
  canvas: HTMLCanvasElement,
  button: HTMLButtonElement,
  onLiked: (liked: boolean) => void,
) {
  const c = canvas.getContext('2d')!
  const calm = prefersReducedMotion()
  const stitches = heartStitches()
  const all = stitches.length

  let fit = 1
  let dirty = true
  let liked = false // what was asked for
  let shown = false // what the count says
  let sewn = 0 // stitches in the heart, fractional while one is pulled through
  let near = 0 // 0 the whole post, 1 up close
  let rest = 0 // seconds to admire it before drawing back
  let following = false // whether the camera goes in for this sewing
  let needle = 0
  let time = 0
  let grip: { x: number; y: number; moved: boolean; to: Point; was: number } | null = null

  const resize = () => {
    fit = Math.max(0.2, Math.min((stage.clientWidth - 48) / POST.width, (stage.clientHeight - 210) / POST.height, 1.15))
    const side = Math.min(3200, Math.round(PAD * fit * CLOSE * Math.min(window.devicePixelRatio, 2)))
    canvas.width = canvas.height = side
    dirty = true
  }

  const tell = (next: boolean) => {
    if (next !== shown) onLiked((shown = next))
  }

  const like = () => {
    liked = true
    // Unpicked stitches go back in where the camera already is.
    following = sewn === 0 && !calm
    if (calm) sewn = all
    dirty = true
  }
  const unlike = () => {
    liked = false
    tell(false)
    if (calm) sewn = 0
    dirty = true
  }

  // --- The hand ------------------------------------------------------------
  const spot = (e: PointerEvent): Point => {
    const r = post.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * POST.width, ((e.clientY - r.top) / r.height) * POST.height]
  }
  const down = (e: PointerEvent) => {
    grip = { x: e.clientX, y: e.clientY, moved: false, to: spot(e), was: sewn }
    button.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    if (!grip || grip.was === 0) return
    const pulled = Math.hypot(e.clientX - grip.x, e.clientY - grip.y)
    grip.moved ||= pulled > 8
    if (!grip.moved) return
    grip.to = spot(e)
    // The further the thread is drawn out, the fewer stitches are left.
    sewn = grip.was * (1 - clamp((pulled - 8) / (240 * fit)))
    dirty = true
  }
  const up = () => {
    if (!grip) return
    const { moved } = grip
    grip = null
    if (!moved) {
      if (liked) unlike()
      else like()
    } else if (sewn < all * 0.55) unlike()
    else like()
    dirty = true
  }
  const cancel = () => (grip = null)
  // A click with no pointer behind it came from the keyboard.
  const click = (e: MouseEvent) => {
    if (e.detail === 0) (liked ? unlike : like)()
  }
  button.addEventListener('pointerdown', down)
  button.addEventListener('pointermove', move)
  button.addEventListener('pointerup', up)
  button.addEventListener('pointercancel', cancel)
  button.addEventListener('click', click)

  // --- Every step ----------------------------------------------------------
  const update = (dt: number) => {
    time += dt
    const sewing = liked && !grip && sewn < all
    // The needle waits for the camera to arrive.
    if (sewing && (!following || near > 0.85)) {
      sewn = Math.min(all, sewn + (all / SEW) * dt)
      if (sewn === all) rest = following ? 0.7 : 0
      dirty = true
    }
    if (!liked && !grip && sewn > 0) {
      sewn = Math.max(0, sewn - (all / 0.7) * dt)
      dirty = true
    }
    if (liked && !grip && sewn === all) {
      tell(true)
      rest -= dt
    }

    const close = following && liked && (sewn < all || rest > 0) ? 1 : 0
    if (near !== close) {
      near = clamp(near + (close ? dt / 0.8 : -dt / 0.9))
      if (near === 0 && !close) following = false
      dirty = true
    }
    const was = needle
    needle = clamp(needle + (sewing ? 5 : -5) * dt)
    if (needle !== was || needle > 0) dirty = true
  }

  const line = (points: Point[], width: number, color: string) => {
    const [a, b, d, e] = points
    c.beginPath()
    c.moveTo(...a)
    c.bezierCurveTo(...b, ...d, ...e)
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  /** A length of floss with its shadow, in post pixels. */
  const floss = (points: Point[]) => {
    line(points.map(([x, y]) => [x + 2, y + 3]), 1.5, 'rgba(15, 20, 25, 0.14)')
    line(points, 1.4, RED.dark)
    line(points, 0.8, RED.body)
  }

  const drawNeedle = (tip: Point) => {
    const lift = (0.5 + 0.5 * Math.sin(time * 24)) * 6 + (1 - needle) * 90
    const x = tip[0] + lift * 0.5
    const y = tip[1] - lift
    const angle = 0.5 + Math.sin(time * 8) * 0.06
    const length = 40
    const eye: Point = [x + Math.sin(angle) * (length - 3), y - Math.cos(angle) * (length - 3)]
    c.globalAlpha = clamp(needle * 1.6)
    const sway = Math.sin(time * 6) * 7
    floss([tip, [tip[0] - 16 + sway, tip[1] - 22], [eye[0] - 26, eye[1] + 12 - sway], eye])
    floss([eye, [eye[0] + 24, eye[1] - 12], [eye[0] + 24 + sway, eye[1] + 34], [eye[0] + 62, eye[1] + 58]])

    c.save()
    c.translate(x, y)
    c.rotate(angle)
    const steel = c.createLinearGradient(-1.4, 0, 1.4, 0)
    steel.addColorStop(0, '#5f6972')
    steel.addColorStop(0.35, '#ffffff')
    steel.addColorStop(0.65, '#a3adb5')
    steel.addColorStop(1, '#3f474f')
    c.fillStyle = steel
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(1.3, -9, 1.3, -length + 4)
    c.quadraticCurveTo(1.3, -length, 0, -length)
    c.quadraticCurveTo(-1.3, -length, -1.3, -length + 4)
    c.quadraticCurveTo(-1.3, -9, 0, 0)
    c.fill()
    c.fillStyle = RED.dark
    c.beginPath()
    c.ellipse(0, -length + 3.5, 0.55, 2.2, 0, 0, Math.PI * 2)
    c.fill()
    c.restore()
    c.globalAlpha = 1
  }

  const k = SIZE / HEART.width
  /** Heart units to post pixels. */
  const place = ([x, y]: Point): Point => [AT[0] + x * k, AT[1] + (y - HEART.middle) * k]

  const render = () => {
    if (!dirty) return
    dirty = false

    const n = smooth(near)
    const zoom = 1 + (CLOSE - 1) * n
    // The post sits centred and scaled to fit; up close, the heart is carried to the middle.
    // With the origin on the heart, these two say where the heart ends up on screen.
    const x = (AT[0] - POST.width / 2) * fit * (1 - n)
    const y = (AT[1] - POST.height / 2) * fit * (1 - n)
    post.style.transformOrigin = `${AT[0]}px ${AT[1]}px`
    post.style.transform = `translate(${x - AT[0]}px, ${y - AT[1]}px) scale(${fit * zoom})`

    const res = canvas.width / PAD
    c.resetTransform()
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.setTransform(res, 0, 0, res, (PAD / 2 - AT[0]) * res, (PAD / 2 - AT[1]) * res)
    c.lineJoin = c.lineCap = 'round'

    // The icon itself: a heart outline, waiting to be filled.
    c.beginPath()
    for (let i = 0; i <= 200; i++) c.lineTo(...place(heartPoint((i / 200) * Math.PI * 2)))
    c.closePath()
    c.lineWidth = 2.5
    c.strokeStyle = sewn > 0 ? 'rgba(217, 26, 54, 0.45)' : '#536471'
    c.stroke()

    const whole = Math.floor(sewn)
    const part = sewn - whole
    c.save()
    c.translate(AT[0], AT[1])
    c.scale(k, k)
    c.translate(0, -HEART.middle)
    for (let i = 0; i < whole; i++) drawStitch(c, stitches[i])
    if (part > 0) drawStitch(c, stitches[whole], part)
    c.restore()

    const s = stitches[Math.min(whole, all - 1)]
    const along = whole < all ? part : 1
    const tip = place([lerp(s.a[0], s.b[0], along), lerp(s.a[1], s.b[1], along)])
    if (grip?.moved) {
      const [x, y] = grip.to
      floss([tip, [lerp(tip[0], x, 0.3), lerp(tip[1], y, 0.3) + 24], [lerp(tip[0], x, 0.7), lerp(tip[1], y, 0.7) + 24], [x, y]])
    } else if (!liked && sewn > 0) {
      const wave = Math.sin(time * 30) * 18
      floss([tip, [tip[0] + 30, tip[1] - 20 + wave], [tip[0] + 55, tip[1] - 70 - wave], [tip[0] + 110, tip[1] - 100]])
    }
    if (needle > 0 && !grip) drawNeedle(tip)
  }

  resize()
  const observer = new ResizeObserver(() => {
    resize()
    render()
  })
  observer.observe(stage)
  const stop = runLoop(update, render)

  return () => {
    stop()
    observer.disconnect()
    button.removeEventListener('pointerdown', down)
    button.removeEventListener('pointermove', move)
    button.removeEventListener('pointerup', up)
    button.removeEventListener('pointercancel', cancel)
    button.removeEventListener('click', click)
  }
}
