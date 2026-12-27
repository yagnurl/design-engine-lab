import { lerp } from '../../../lab/motion'
import { type Hook, type Motif, type Point, THREAD, arc } from '../yarn'

const TAU = Math.PI * 2
const polar = (at: Point, r: number, a: number): Point => [
  at[0] + Math.cos(a) * r,
  at[1] + Math.sin(a) * r,
]

/** A bow between two points, bulging by `rise`. */
const bow = (a: Point, b: Point, rise: Point, steps = 12): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    const h = Math.sin(t * Math.PI)
    return [lerp(a[0], b[0], t) + rise[0] * h, lerp(a[1], b[1], t) + rise[1] * h]
  })

/** Round doily: solid heart, a ring of petals, open arches, then a frill of shells. */
function rosette(h: Hook, at: Point, R: number, petals: number) {
  // Small doilies are worked in finer thread, or their holes would close up.
  const thread = THREAD * Math.min(1, 0.34 + R * 2.4)
  const ring = (r: number) => h.chain(arc(at, R * r, 0, TAU, 96), thread)
  const start = -Math.PI / 2

  for (let i = 0; i < petals * 2; i++) {
    const a = start + (i / (petals * 2)) * TAU
    h.post(polar(at, R * 0.09, a), polar(at, R * 0.22, a), thread)
  }
  ring(0.08)
  ring(0.23)

  // Petals: fans of posts gathered at both ends into a leaf
  for (let i = 0; i < petals; i++) {
    const mid = start + (i / petals) * TAU
    const half = (Math.PI / petals) * 0.86
    const leaf = (t: number, side: number) =>
      polar(at, R * lerp(0.25, 0.6, t), mid + side * half * Math.sin(Math.PI * Math.pow(t, 0.8)))
    for (const side of [-0.55, 0, 0.55])
      h.strand(Array.from({ length: 13 }, (_, k) => leaf(k / 12, side)), thread * 0.95)
    for (let k = 1; k < 7; k++) {
      const t = k / 7
      h.strand([leaf(t - 0.05, -0.9), leaf(t + 0.05, 0), leaf(t - 0.05, 0.9)], thread * 0.7)
    }
    for (const side of [-1, 1])
      h.chain(Array.from({ length: 17 }, (_, k) => leaf(k / 16, side)), thread * 0.9)
    h.picot(polar(at, R * 0.62, mid), thread * 0.95)
  }

  // Two rounds of chain arches, the second hooked into the tops of the first
  const arches = petals * 2
  const loop = (i: number, r0: number, r1: number, shift: number) => {
    const a0 = start + ((i + shift) / arches) * TAU
    const a1 = a0 + TAU / arches
    return Array.from({ length: 13 }, (_, k) => {
      const t = k / 12
      return polar(at, R * lerp(r0, r1, Math.pow(Math.sin(t * Math.PI), 0.7)), lerp(a0, a1, t))
    })
  }
  for (let i = 0; i < arches; i++) h.strand(loop(i, 0.6, 0.7, 0), thread * 0.9)
  for (let i = 0; i < arches; i++) h.strand(loop(i, 0.7, 0.79, 0.5), thread * 0.9)
  ring(0.8)

  // Shells
  for (let i = 0; i < arches; i++) {
    const mid = start + ((i + 0.5) / arches) * TAU
    const base = polar(at, R * 0.815, mid)
    const tip = (k: number) => polar(at, R * (0.955 - 0.018 * k * k), mid + (k * 0.4 * Math.PI) / arches)
    for (let k = -2; k <= 2; k++) h.post(base, tip(k), thread * 0.85)
  }
  ring(0.98)
}

/** One scallop: posts spread from a point, tied together by a chain and tipped with picots. */
function shell(h: Hook, base: Point, facing: number, radius: number, sweep: number, posts: number) {
  for (let i = 0; i < posts; i++) {
    const a = facing + sweep * (i / (posts - 1) - 0.5)
    h.post(polar(base, radius * 0.16, a), polar(base, radius * 0.84, a), THREAD * 0.95)
  }
  h.chain(arc(base, radius * 0.86, facing - sweep / 2 - 0.12, facing + sweep / 2 + 0.12, 24))
  const picots = Math.max(3, Math.round(posts / 2))
  for (let i = 0; i < picots; i++) {
    const a = facing + sweep * 0.8 * (i / (picots - 1) - 0.5)
    h.picot(polar(base, radius * 0.86 + THREAD * 1.5, a))
  }
}

/** Ladder of posts between two chained rails. */
function band(h: Hook, a: Point, b: Point, inward: Point, depth: number) {
  const inner = (p: Point): Point => [p[0] + inward[0] * depth, p[1] + inward[1] * depth]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const count = Math.round(length / 0.021)
  for (let i = 0; i <= count; i++) {
    const p: Point = [lerp(a[0], b[0], i / count), lerp(a[1], b[1], i / count)]
    // Every fourth post is skipped, which makes the row of little windows.
    if (i % 4 !== 3) h.post(p, inner(p), THREAD * 0.9)
  }
  h.chain([a, b], THREAD * 1.1)
  h.chain([inner(a), inner(b)], THREAD * 1.1)
}

/** Diamond net with small solid flowers scattered through it. */
function net(h: Hook) {
  const step = 0.037
  const n = Math.ceil(1 / step) + 1
  // u and v run along the two sloping sides.
  const at = (i: number, j: number): Point => [(i - j) * step, (i + j) * step]
  const half = (p: Point, q: Point, k: number): Point => [
    lerp(p[0], q[0], k),
    lerp(p[1], q[1], k),
  ]
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const p = at(i, j)
      if (p[1] < -0.12 || p[1] > 1.05 || Math.abs(p[0]) + p[1] > 1.1) continue
      const right = at(i + 1, j)
      const left = at(i, j + 1)
      const sag = step * 0.09
      h.strand(bow(p, right, [-sag, sag], 6), THREAD * 0.6)
      h.strand(bow(p, left, [sag, sag], 6), THREAD * 0.6)
      const flower = (((i * 2 + j) % 5) + 5) % 5 === 0
      if (flower)
        for (const k of [0.3, 0.7])
          h.post(half(p, right, k), half(left, at(i + 1, j + 1), k), THREAD * 0.75)
      h.picot(p, THREAD * 0.42)
    }
}

/** Tığ işi köşe örtüsü: one big rosette, three small ones, net between them, scallops all round. */
export const crochetCorner: Motif = (h) => {
  const S = Math.SQRT1_2
  const depth = 0.05
  const rosettes: { at: Point; radius: number; petals: number }[] = [
    { at: [0, 0.4], radius: 0.335, petals: 12 },
    { at: [-0.6, 0.175], radius: 0.118, petals: 6 },
    { at: [0.6, 0.175], radius: 0.118, petals: 6 },
    { at: [0, 0.812], radius: 0.085, petals: 6 },
  ]
  h.within(
    [
      [-1 + depth * 2.2, depth],
      [1 - depth * 2.2, depth],
      [0, 1 - depth * 1.2],
    ],
    rosettes.map((r) => ({ at: r.at, radius: r.radius * 0.985 })),
    () => net(h),
  )
  for (const r of rosettes) rosette(h, r.at, r.radius, r.petals)

  // Scallops along both slopes, with a fuller shell at the tip
  const count = 12
  for (const side of [-1, 1])
    for (let i = 0; i < count; i++) {
      const t = i / count
      shell(h, [side * (1 - t), t], Math.PI / 2 - side * (Math.PI / 4), 0.068, Math.PI * 0.92, 9)
    }
  shell(h, [0, 0.995], Math.PI / 2, 0.115, Math.PI * 1.02, 13)

  band(h, [-1, 0], [0, 1], [S, -S], depth)
  band(h, [1, 0], [0, 1], [-S, -S], depth)
  band(h, [-1, 0], [1, 0], [0, 1], depth)
}
