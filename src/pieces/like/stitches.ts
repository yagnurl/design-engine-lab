import { clamp, lerp, seeded } from '../../lab/motion'

export type Point = [number, number]
export interface Stitch {
  a: Point
  b: Point
  width: number
  thread: Thread
  sheenAt: number
}
export interface Thread {
  dark: string
  body: string
  sheen: string
}

export const RED: Thread = { dark: '#7d0a1c', body: '#d91a36', sheen: '#ff8d92' }
const RED_DEEP: Thread = { dark: '#6d0818', body: '#c8142f', sheen: '#fb7a82' }

// The heart is drawn about 288 units wide, its middle a little below 0,0.
export const HEART = { width: 288, middle: 11 }
const SLANT = (-32 * Math.PI) / 180
const PITCH = 11

export const heartPoint = (t: number): Point => [
  9 * 16 * Math.sin(t) ** 3,
  -9 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) - 12,
]

/** Lays parallel satin stitches across one half of the heart, tip to lobe. */
function satin(side: 1 | -1, random: () => number): Stitch[] {
  const slant = side * SLANT
  const cos = Math.cos(slant)
  const sin = Math.sin(slant)
  // Turn the outline so every stitch becomes a horizontal line, then scan it.
  const outline: Point[] = []
  for (let i = 0; i <= 240; i++) {
    const [x, y] = heartPoint((i / 240) * Math.PI * side)
    outline.push([x * cos + y * sin, -x * sin + y * cos])
  }
  const ys = outline.map((p) => p[1])
  const top = Math.min(...ys)
  const bottom = Math.max(...ys)
  const stitches: Stitch[] = []
  for (let v = bottom - 5; v > top + 3; v -= PITCH) {
    const hits: number[] = []
    outline.forEach((p, i) => {
      const n = outline[(i + 1) % outline.length]
      if (p[1] > v !== n[1] > v) hits.push(p[0] + ((v - p[1]) / (n[1] - p[1])) * (n[0] - p[0]))
    })
    hits.sort((a, b) => a - b)
    for (let i = 0; i + 1 < hits.length; i += 2) {
      const from = hits[i] - 1.5 - random() * 4
      const to = hits[i + 1] + 1.5 + random() * 4
      const back = (u: number): Point => [u * cos - v * sin, u * sin + v * cos]
      const ends: [Point, Point] = [back(from), back(to)]
      if (stitches.length % 2) ends.reverse()
      stitches.push({
        a: ends[0],
        b: ends[1],
        width: 14 + random() * 1.5,
        thread: random() > 0.35 ? RED : RED_DEEP,
        sheenAt: 0.44 + random() * 0.12,
      })
    }
  }
  return stitches
}

export function heartStitches(): Stitch[] {
  const random = seeded(12)
  return [...satin(-1, random), ...satin(1, random).reverse()]
}

export function drawStitch(c: CanvasRenderingContext2D, s: Stitch, grown = 1) {
  const [ax, ay] = s.a
  const bx = lerp(ax, s.b[0], grown)
  const by = lerp(ay, s.b[1], grown)
  const len = Math.hypot(bx - ax, by - ay) || 1
  const nx = -(by - ay) / len
  const ny = (bx - ax) / len
  const up = ny > 0 ? -1 : 1 // towards the light
  const line = (off: number, width: number, style: string | CanvasGradient) => {
    c.beginPath()
    c.moveTo(ax + nx * off, ay + ny * off)
    c.lineTo(bx + nx * off, by + ny * off)
    c.lineWidth = width
    c.strokeStyle = style
    c.stroke()
  }
  c.lineCap = 'round'
  line(-up * 4, s.width + 3, 'rgba(40, 8, 14, 0.22)')
  line(0, s.width, s.thread.dark)
  // Satin floss is brightest where it arches highest off the cloth.
  const g = c.createLinearGradient(ax, ay, bx, by)
  g.addColorStop(0, s.thread.dark)
  g.addColorStop(0.14, s.thread.body)
  g.addColorStop(clamp(s.sheenAt - 0.16), s.thread.body)
  g.addColorStop(s.sheenAt, s.thread.sheen)
  g.addColorStop(clamp(s.sheenAt + 0.18), s.thread.body)
  g.addColorStop(0.88, s.thread.body)
  g.addColorStop(1, s.thread.dark)
  line(up, s.width - 4, g)
  line(up * 3, 1.8, 'rgba(255, 235, 225, 0.35)')
}
