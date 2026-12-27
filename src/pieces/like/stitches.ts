import { clamp, seeded } from '../../lab/motion'

export type Point = [number, number]
/** One chain stitch: the thread comes up at `p`, loops, and goes back down at `q`. */
export interface Link {
  p: Point
  q: Point
  /** Half the width of the loop. */
  belly: number
  tone: number
}

export const RED = { dark: '#7d0a1c', body: '#d91a36', sheen: '#ff8d92' }
const TONES = [RED, { dark: '#6d0818', body: '#c8142f', sheen: '#fb7a82' }]

// The heart is drawn about 288 units wide, its middle a little below 0,0.
export const HEART = { width: 288, middle: 11 }
const STEP = 31 // from one hole to the next
const RINGS = [1, 0.79, 0.58, 0.37, 0.17] // hearts inside hearts, outermost first

export const heartPoint = (t: number): Point => [
  9 * 16 * Math.sin(t) ** 3,
  -9 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) - 12,
]

/** Chain stitches round one heart after another, each starting at the bottom tip. */
export function heartLinks(): Link[] {
  const random = seeded(12)
  const links: Link[] = []
  for (const size of RINGS) {
    const path: Point[] = []
    const run = [0]
    for (let i = 0; i <= 600; i++) {
      const [x, y] = heartPoint(Math.PI + (i / 600) * Math.PI * 2)
      path.push([x * size, HEART.middle + (y - HEART.middle) * size])
      if (i) run.push(run[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]))
    }
    const length = run[600]
    const at = (d: number): Point => {
      const s = ((d % length) + length) % length
      const i = Math.max(1, run.findIndex((r) => r >= s))
      const u = (s - run[i - 1]) / (run[i] - run[i - 1] || 1)
      return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * u, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * u]
    }
    const count = Math.max(4, Math.round(length / STEP))
    const step = length / count
    for (let k = 0; k < count; k++) {
      // Each loop reaches past the next hole, so the next stitch holds it down.
      links.push({ p: at(k * step), q: at((k + 1.3) * step), belly: 12 + random() * 2, tone: random() > 0.35 ? 0 : 1 })
    }
  }
  return links
}

/** The hole the thread passes through: a dimple in the cloth. */
export function drawHole(c: CanvasRenderingContext2D, [x, y]: Point) {
  const g = c.createRadialGradient(x, y, 1, x, y, 10)
  g.addColorStop(0, 'rgba(45, 20, 24, 0.75)')
  g.addColorStop(0.55, 'rgba(70, 40, 44, 0.3)')
  g.addColorStop(1, 'rgba(70, 40, 44, 0)')
  c.fillStyle = g
  c.beginPath()
  c.arc(x, y, 10, 0, Math.PI * 2)
  c.fill()
}

/** One side of a loop, as points from the hole where it starts. */
function strand({ p, q, belly }: Link, side: 1 | -1): Point[] {
  const dx = q[0] - p[0]
  const dy = q[1] - p[1]
  const len = Math.hypot(dx, dy) || 1
  const nx = (-dy / len) * side
  const ny = (dx / len) * side
  const c1: Point = [p[0] + dx * 0.12 + nx * belly * 1.15, p[1] + dy * 0.12 + ny * belly * 1.15]
  const c2: Point = [q[0] + dx * 0.04 + nx * belly * 1.55, q[1] + dy * 0.04 + ny * belly * 1.55]
  return Array.from({ length: 21 }, (_, i) => {
    const t = i / 20
    const u = 1 - t
    return [0, 1].map((k) => u * u * u * p[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * q[k]) as Point
  })
}

/** Twisted floss: a dark edge, the colour, and slanted glints along the twist. */
function yarn(c: CanvasRenderingContext2D, points: Point[], tone: number) {
  if (points.length < 2) return
  const thread = TONES[tone]
  const line = (dx: number, dy: number, width: number, style: string) => {
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x + dx, y + dy)
    c.lineWidth = width
    c.strokeStyle = style
    c.stroke()
  }
  c.lineCap = c.lineJoin = 'round'
  line(2.5, 4.5, 11, 'rgba(40, 8, 14, 0.2)')
  line(0, 0, 11, thread.dark)
  line(-0.7, -0.9, 7.6, thread.body)
  c.strokeStyle = thread.sheen
  c.lineWidth = 1.7
  for (let i = 1; i < points.length; i += 2) {
    const [x, y] = points[i]
    const [ax, ay] = points[i - 1]
    const a = Math.atan2(y - ay, x - ax) + 0.75
    c.globalAlpha = 0.45 + 0.4 * Math.sin((i / (points.length - 1)) * Math.PI)
    c.beginPath()
    c.moveTo(x - Math.cos(a) * 2.6 - 0.8, y - Math.sin(a) * 2.6 - 1)
    c.lineTo(x + Math.cos(a) * 2.6 - 0.8, y + Math.sin(a) * 2.6 - 1)
    c.stroke()
  }
  c.globalAlpha = 1
}

/** A stitch `grown` of the way: out along one side, then back closed along the other. */
export function drawLink(c: CanvasRenderingContext2D, link: Link, grown = 1) {
  drawHole(c, link.p)
  const out = strand(link, 1)
  const back = strand(link, -1)
  yarn(c, out.slice(0, 1 + Math.round(20 * clamp(grown / 0.65))), link.tone)
  if (grown > 0.65) yarn(c, back.slice(Math.round(20 * (1 - clamp((grown - 0.65) / 0.35)))), link.tone)
  if (grown >= 1) drawHole(c, [link.q[0], link.q[1]])
}
