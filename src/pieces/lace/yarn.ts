import { lerp } from '../../lab/motion'

/**
 * Lace units: the triangle's top edge runs from (-1, 0) to (1, 0) and its tip
 * points down to (0, 1). BOUNDS leaves room around it for scallops.
 */
export const BOUNDS = { left: -1.14, right: 1.14, top: -0.05, bottom: 1.17 }

export type Point = [number, number]

/** The hook. Motifs are written with these few stitches and know nothing about pixels. */
export interface Hook {
  /** A single plain thread. */
  strand: (path: Point[], width?: number) => void
  /** Chain stitch: two threads looping around each other. */
  chain: (path: Point[], width?: number) => void
  /** Treble crochet: a tall twisted post with a wrap around its waist. */
  post: (from: Point, to: Point, width?: number) => void
  /** A tiny loop that finishes an edge. */
  picot: (at: Point, radius?: number) => void
  /** Works only inside `area`, leaving out the `holes`. */
  within: (area: Point[], holes: { at: Point; radius: number }[], work: () => void) => void
}

export type Motif = (hook: Hook) => void

export const THREAD = 0.0105

export const arc = (at: Point, radius: number, from: number, to: number, steps = 24): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = lerp(from, to, i / steps)
    return [at[0] + Math.cos(a) * radius, at[1] + Math.sin(a) * radius]
  })

/** Even steps along a path, each with the direction pointing sideways off it. */
function walk(path: Point[], step: number) {
  const out: { p: Point; n: Point; s: number }[] = []
  let total = 0
  for (let i = 1; i < path.length; i++)
    total += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])
  const count = Math.max(2, Math.round(total / step))
  let seg = 1
  let before = 0
  for (let i = 0; i <= count; i++) {
    const s = (i / count) * total
    let len = Math.hypot(path[seg][0] - path[seg - 1][0], path[seg][1] - path[seg - 1][1])
    while (seg < path.length - 1 && s > before + len) {
      before += len
      seg++
      len = Math.hypot(path[seg][0] - path[seg - 1][0], path[seg][1] - path[seg - 1][1])
    }
    const a = path[seg - 1]
    const b = path[seg]
    const t = len ? (s - before) / len : 0
    out.push({
      p: [lerp(a[0], b[0], t), lerp(a[1], b[1], t)],
      n: [-(b[1] - a[1]) / (len || 1), (b[0] - a[0]) / (len || 1)],
      s,
    })
  }
  return { points: out, total }
}

/** Works a motif into two pictures: the coloured thread, and how high it stands off the cloth. */
export function crochet(motif: Motif, width: number) {
  const scale = width / (BOUNDS.right - BOUNDS.left)
  const height = Math.round((BOUNDS.bottom - BOUNDS.top) * scale)
  const make = () => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const c = canvas.getContext('2d', { willReadFrequently: true })!
    c.scale(scale, scale)
    c.translate(-BOUNDS.left, -BOUNDS.top)
    c.lineCap = c.lineJoin = 'round'
    return { canvas, c }
  }
  const colour = make()
  const relief = make()

  const trace = (c: CanvasRenderingContext2D, path: Point[], w: number, style: string) => {
    c.beginPath()
    for (const p of path) c.lineTo(p[0], p[1])
    c.lineWidth = w
    c.strokeStyle = style
    c.stroke()
  }

  const strand = (path: Point[], w = THREAD) => {
    // Shade whatever this thread crosses over, so crossings read as over and under.
    colour.c.globalCompositeOperation = 'source-atop'
    trace(colour.c, path, w * 1.7, 'rgba(96, 72, 48, 0.2)')
    colour.c.globalCompositeOperation = 'source-over'
    trace(colour.c, path, w, '#e9e0d0')
    trace(colour.c, path, w * 0.62, '#fbf6ec')

    relief.c.globalCompositeOperation = 'source-over'
    for (let i = 0; i < 6; i++) {
      const across = 1 - i / 6
      const h = Math.round(255 * (0.25 + 0.75 * Math.sqrt(1 - across * across)))
      trace(relief.c, path, w * across, `rgb(${h}, ${h}, ${h})`)
    }

    // Twist of the plies
    for (const { c, style } of [
      { c: colour.c, style: 'rgba(120, 96, 70, 0.2)' },
      { c: relief.c, style: 'rgba(0, 0, 0, 0.26)' },
    ]) {
      c.lineCap = 'butt'
      c.setLineDash([w * 0.16, w * 0.42])
      trace(c, path, w * 0.9, style)
      c.setLineDash([])
      c.lineCap = 'round'
    }
  }

  const plait = (path: Point[], w: number, spread: number, wave: number) => {
    const { points, total } = walk(path, wave / 8)
    const k = (Math.PI * 2 * Math.max(1, Math.round(total / wave))) / total
    for (const side of [1, -1])
      strand(
        points.map(({ p, n, s }) => {
          const o = side * Math.sin(s * k) * spread
          return [p[0] + n[0] * o, p[1] + n[1] * o]
        }),
        w,
      )
  }

  const hook: Hook = {
    strand,
    chain: (path, w = THREAD) => plait(path, w * 0.82, w * 0.5, w * 3.4),
    post: (from, to, w = THREAD) => {
      plait([from, to], w * 0.72, w * 0.32, Math.hypot(to[0] - from[0], to[1] - from[1]))
      const x = lerp(from[0], to[0], 0.55)
      const y = lerp(from[1], to[1], 0.55)
      const a = Math.atan2(to[1] - from[1], to[0] - from[0]) + 1.05
      const r = w * 0.62
      strand(
        [
          [x - Math.cos(a) * r, y - Math.sin(a) * r],
          [x + Math.cos(a) * r, y + Math.sin(a) * r],
        ],
        w * 0.55,
      )
    },
    picot: (at, radius = THREAD * 0.95) => strand(arc(at, radius, 0, Math.PI * 2, 14), THREAD * 0.72),
    within(area, holes, work) {
      const path = new Path2D()
      area.forEach((p, i) => (i ? path.lineTo(...p) : path.moveTo(...p)))
      path.closePath()
      for (const h of holes) {
        path.moveTo(h.at[0] + h.radius, h.at[1])
        path.arc(h.at[0], h.at[1], h.radius, 0, Math.PI * 2)
      }
      for (const { c } of [colour, relief]) {
        c.save()
        c.clip(path, 'evenodd')
      }
      work()
      for (const { c } of [colour, relief]) c.restore()
    },
  }
  motif(hook)

  // Turn heights into a normal map.
  const src = relief.c.getImageData(0, 0, width, height).data
  const normal = relief.c.createImageData(width, height)
  const at = (x: number, y: number) => {
    const i = (Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4
    return (src[i] * src[i + 3]) / 65025
  }
  const strength = 2.6
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength
      const l = 127.5 / Math.sqrt(dx * dx + dy * dy + 1)
      const i = (y * width + x) * 4
      normal.data[i] = 127.5 + dx * l
      normal.data[i + 1] = 127.5 + dy * l
      normal.data[i + 2] = 127.5 + l
      normal.data[i + 3] = 255
    }
  relief.c.putImageData(normal, 0, 0)

  return { colour: colour.canvas, normal: relief.canvas }
}
