import { clamp, lerp, prefersReducedMotion, seeded, runLoop, smooth } from '../../lab/motion'
import { HEART, type Point, RED, drawHole, drawLink, heartLinks, heartPoint } from './stitches'

// All lengths are in the post's own pixels unless said otherwise.
const POST = { width: 1097, height: 790 }
const AT: Point = [617, 748] // the middle of the heart
const SIZE = 34 // how wide the heart is
const PAD = 560 // the square the canvas covers, centred on the heart
const CLOSE = 5 // how near the camera comes
const NEEDLE = 26 // how long the needle is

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
  const links = heartLinks()
  const all = links.length
  // Finished stitches are painted once, onto their own sheet.
  const work = document.createElement('canvas')
  let worked = 0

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
    canvas.width = canvas.height = work.width = work.height = side
    worked = 0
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
      // The first few stitches slowly enough to follow the needle, then quickly.
      sewn = Math.min(all, sewn + lerp(2.4, 58, smooth((sewn - 4) / 22)) * dt)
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

  /** The needle, of which `out` of its length stands clear of the cloth. */
  const drawNeedle = (end: Point, angle: number, out: number, rising: boolean) => {
    if (out <= 0.02) return
    const shown = NEEDLE * out
    // Coming up, the point leads and the hole hides the eye; going down, the other way about.
    const tip: Point = rising ? [end[0] + Math.sin(angle) * shown, end[1] - Math.cos(angle) * shown] : end
    const head = rising ? angle + Math.PI : angle
    c.save()
    c.translate(...tip)
    c.rotate(head)
    c.beginPath()
    c.rect(-4, -shown, 8, shown)
    c.clip()
    const steel = c.createLinearGradient(-1.1, 0, 1.1, 0)
    steel.addColorStop(0, '#5f6972')
    steel.addColorStop(0.35, '#ffffff')
    steel.addColorStop(0.65, '#a3adb5')
    steel.addColorStop(1, '#3f474f')
    c.fillStyle = steel
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(1, -6, 1, -NEEDLE + 3)
    c.quadraticCurveTo(1, -NEEDLE, 0, -NEEDLE)
    c.quadraticCurveTo(-1, -NEEDLE, -1, -NEEDLE + 3)
    c.quadraticCurveTo(-1, -6, 0, 0)
    c.fill()
    c.fillStyle = RED.dark
    c.beginPath()
    c.ellipse(0, -NEEDLE + 2.8, 0.42, 1.7, 0, 0, Math.PI * 2)
    c.fill()
    c.restore()
  }

  /**
   * One stitch of the hand: up through the first hole, over, down through the second.
   * The floss runs from the needle's eye, or into the hole while the eye is under the cloth.
   */
  const drawHand = (from: Point, to: Point, u: number) => {
    const rising = u < 0.22
    const falling = u > 0.68
    const over = smooth((u - 0.22) / 0.46)
    const arc = Math.sin(over * Math.PI) * 12
    const lean = 0.5
    const dx = Math.sin(lean)
    const dy = -Math.cos(lean)
    const out = rising ? smooth(u / 0.22) : falling ? 1 - smooth((u - 0.68) / 0.32) : 1
    let eye: Point
    let tip: Point = to
    let turn = lean
    if (rising) eye = from
    else if (falling) eye = [to[0] + dx * NEEDLE * out * 0.9, to[1] + dy * NEEDLE * out * 0.9]
    else {
      // Over in an arc, the eye leading the thread while the point swings from up to down.
      eye = [
        lerp(from[0] + dx * 3, to[0] + dx * (NEEDLE - 3), over),
        lerp(from[1] + dy * 3, to[1] + dy * (NEEDLE - 3), over) - arc,
      ]
      const point = lean + Math.PI * over
      tip = [eye[0] + Math.sin(point) * (NEEDLE - 3), eye[1] - Math.cos(point) * (NEEDLE - 3)]
      turn = point + Math.PI
    }
    floss([from, [from[0] - 10, from[1] - 14], [eye[0] - 12, eye[1] + 8], eye])
    tail(eye)
    drawNeedle(rising ? from : tip, turn, out, rising)
  }
  /** The rest of the floss, trailing off to the reel. */
  const tail = (eye: Point) => {
    const sway = Math.sin(time * 5) * 5
    floss([eye, [eye[0] + 20, eye[1] - 8], [eye[0] + 18 + sway, eye[1] + 30], [AT[0] + 66, AT[1] + 46]])
  }

  /** A patch of weave, seen only up close: something for the thread to pass through. */
  const cloth = (alpha: number) => {
    if (alpha <= 0) return
    const random = seeded(5)
    const reach = 44
    c.lineWidth = 0.45
    for (let v = -reach; v <= reach; v += 1.3) {
      for (const flat of [true, false]) {
        const half = Math.sqrt(reach * reach - v * v)
        const g = flat
          ? c.createLinearGradient(AT[0] - half, 0, AT[0] + half, 0)
          : c.createLinearGradient(0, AT[1] - half, 0, AT[1] + half)
        const tone = `rgba(120, 112, 100, ${alpha * (0.1 + random() * 0.1) * (1 - (v / reach) ** 2)})`
        g.addColorStop(0, 'rgba(120, 112, 100, 0)')
        g.addColorStop(0.3, tone)
        g.addColorStop(0.7, tone)
        g.addColorStop(1, 'rgba(120, 112, 100, 0)')
        c.strokeStyle = g
        c.beginPath()
        if (flat) (c.moveTo(AT[0] - half, AT[1] + v), c.lineTo(AT[0] + half, AT[1] + v))
        else (c.moveTo(AT[0] + v, AT[1] - half), c.lineTo(AT[0] + v, AT[1] + half))
        c.stroke()
      }
    }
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
    const post2canvas = [res, 0, 0, res, (PAD / 2 - AT[0]) * res, (PAD / 2 - AT[1]) * res] as const
    c.setTransform(...post2canvas)
    c.lineJoin = c.lineCap = 'round'
    cloth(n)

    // The icon itself: a heart outline, waiting to be filled.
    c.beginPath()
    for (let i = 0; i <= 200; i++) c.lineTo(...place(heartPoint((i / 200) * Math.PI * 2)))
    c.closePath()
    c.lineWidth = sewn > 0 ? 0.8 : 2.5
    c.strokeStyle = sewn > 0 ? 'rgba(217, 26, 54, 0.35)' : '#536471'
    c.stroke()

    const whole = Math.floor(sewn)
    const part = sewn - whole
    /** Draws in heart units. */
    const inHeart = (ctx: CanvasRenderingContext2D, draw: () => void) => {
      ctx.save()
      ctx.translate(AT[0], AT[1])
      ctx.scale(k, k)
      ctx.translate(0, -HEART.middle)
      draw()
      ctx.restore()
    }
    const w = work.getContext('2d')!
    if (whole < worked) {
      w.resetTransform()
      w.clearRect(0, 0, work.width, work.height)
      worked = 0
    }
    w.setTransform(...post2canvas)
    inHeart(w, () => {
      while (worked < whole) drawLink(w, links[worked++])
    })
    c.save()
    c.resetTransform()
    c.drawImage(work, 0, 0)
    c.restore()

    const link = links[Math.min(whole, all - 1)]
    // The loop follows the needle across, then the needle takes it down.
    const grown = smooth((part - 0.18) / 0.7)
    if (whole < all && part > 0) inHeart(c, () => drawLink(c, link, grown))
    const last = whole < all ? link.p : link.q
    const tip = place(sewn > 0 ? last : links[0].p)
    if (grip?.moved) {
      const [x, y] = grip.to
      floss([tip, [lerp(tip[0], x, 0.3), lerp(tip[1], y, 0.3) + 24], [lerp(tip[0], x, 0.7), lerp(tip[1], y, 0.7) + 24], [x, y]])
    } else if (!liked && sewn > 0) {
      const wave = Math.sin(time * 30) * 18
      floss([tip, [tip[0] + 30, tip[1] - 20 + wave], [tip[0] + 55, tip[1] - 70 - wave], [tip[0] + 110, tip[1] - 100]])
    }
    if (needle > 0 && !grip && liked && whole < all && (!following || near > 0.85)) {
      c.globalAlpha = 1
      inHeart(c, () => {
        drawHole(c, link.p)
        if (part > 0.68) drawHole(c, link.q)
      })
      drawHand(place(link.p), place(link.q), part)
    }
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
