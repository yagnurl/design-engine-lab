import { clamp, seeded } from '../../lab/motion'

/** What the cloth can lie on: the lid, with its front face at z = 0, and the desk below. */
export interface Surroundings {
  top: number
  depth: number
  halfWidth: number
  /** How far the lid leans back, and how high its hinge sits above the desk. */
  lean: number
  lift: number
  deck: { length: number; height: number }
}

/**
 * Cloth as a net of points held together by threads that refuse to stretch.
 * Points are laid out on a grid; `keep` decides which ones exist.
 */
export class Cloth {
  readonly pos: Float32Array
  private readonly prev: Float32Array
  private readonly pinned: Uint8Array
  private readonly pinX: Float32Array
  private readonly pinY: Float32Array
  private readonly pinZ: Float32Array
  /** A pile of cloth has thickness, so points settle at slightly different heights. */
  private readonly bulk: Float32Array
  private readonly links: { a: number; b: number; rest: number; stiff: number }[] = []
  private time = 0
  wind = 0

  constructor(
    readonly cols: number,
    readonly rows: number,
    readonly pitch: number,
    readonly keep: (col: number, row: number) => boolean,
    private readonly around: Surroundings,
  ) {
    const count = (cols + 1) * (rows + 1)
    this.pos = new Float32Array(count * 3)
    this.prev = new Float32Array(count * 3)
    this.pinned = new Uint8Array(count)
    this.pinX = new Float32Array(count)
    this.pinY = new Float32Array(count)
    this.pinZ = new Float32Array(count)
    const random = seeded(9)
    this.bulk = Float32Array.from({ length: count }, () => 0.025 + random() * 0.05)
    const link = (c: number, r: number, dc: number, dr: number, stiff: number) => {
      const c2 = c + dc
      const r2 = r + dr
      if (c2 < 0 || c2 > cols || r2 > rows || !keep(c, r) || !keep(c2, r2)) return
      this.links.push({
        a: this.index(c, r),
        b: this.index(c2, r2),
        rest: Math.hypot(dc, dr) * pitch,
        stiff,
      })
    }
    for (let r = 0; r <= rows; r++)
      for (let c = 0; c <= cols; c++) {
        link(c, r, 1, 0, 1)
        link(c, r, 0, 1, 1)
        // Lace gives a little on the diagonal and folds softly.
        link(c, r, 1, 1, 0.35)
        link(c, r, -1, 1, 0.35)
        link(c, r, 2, 0, 0.12)
        link(c, r, 0, 2, 0.12)
      }
  }

  index(col: number, row: number) {
    return row * (this.cols + 1) + col
  }

  /** Holds a point at a place, moving it there on the next step. */
  pin(i: number, x: number, y: number, z: number) {
    this.pinned[i] = 1
    this.pinX[i] = x
    this.pinY[i] = y
    this.pinZ[i] = z
  }

  /** Lets go. The point keeps the speed it was moving at. */
  release(i: number) {
    this.pinned[i] = 0
  }

  /** How far the thread between two neighbours is pulled, 1 being relaxed. */
  strain(a: number, b: number) {
    const { pos } = this
    const i = a * 3
    const j = b * 3
    return Math.hypot(pos[i] - pos[j], pos[i + 1] - pos[j + 1], pos[i + 2] - pos[j + 2]) / this.pitch
  }

  /** Lays the cloth out hanging straight down, at rest. */
  reset(x0: number, y0: number, z0: number) {
    const random = seeded(5)
    for (let r = 0; r <= this.rows; r++)
      for (let c = 0; c <= this.cols; c++) {
        const i = this.index(c, r) * 3
        this.pos[i] = x0 + c * this.pitch
        this.pos[i + 1] = y0 - r * this.pitch
        this.pos[i + 2] = z0 + (random() - 0.5) * 0.02
      }
    this.prev.set(this.pos)
  }

  step(h: number) {
    const { pos, prev, pinned, links, around } = this
    this.time += h
    const drag = Math.pow(0.2, h)
    const gravity = -17 * h * h
    // The laptop lid leans back, so in its frame things also fall towards the glass.
    const lean = -3.4 * h * h
    const t = this.time
    for (let p = 0, i = 0; p < pinned.length; p++, i += 3) {
      if (pinned[p]) {
        prev[i] = pos[i]
        prev[i + 1] = pos[i + 1]
        prev[i + 2] = pos[i + 2]
        pos[i] = this.pinX[p]
        pos[i + 1] = this.pinY[p]
        pos[i + 2] = this.pinZ[p]
        continue
      }
      const gust =
        this.wind * h * h * (Math.sin(pos[i] * 1.7 + t * 3.1) + 0.6 * Math.sin(pos[i + 1] * 2.9 - t * 4.3) + 0.5)
      const vx = clamp(pos[i] - prev[i], -0.14, 0.14) * drag
      const vy = clamp(pos[i + 1] - prev[i + 1], -0.14, 0.14) * drag
      const vz = clamp(pos[i + 2] - prev[i + 2], -0.14, 0.14) * drag
      prev[i] = pos[i]
      prev[i + 1] = pos[i + 1]
      prev[i + 2] = pos[i + 2]
      pos[i] += vx + gust * 0.25
      pos[i + 1] += vy + gravity
      pos[i + 2] += vz + lean + gust
    }

    for (let pass = 0; pass < 14; pass++) {
      for (const { a, b, rest, stiff } of links) {
        const wa = pinned[a] ? 0 : 1
        const wb = pinned[b] ? 0 : 1
        if (wa + wb === 0) continue
        const i = a * 3
        const j = b * 3
        const dx = pos[j] - pos[i]
        const dy = pos[j + 1] - pos[i + 1]
        const dz = pos[j + 2] - pos[i + 2]
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6
        const k = (((d - rest) / d) * stiff) / (wa + wb)
        pos[i] += dx * k * wa
        pos[i + 1] += dy * k * wa
        pos[i + 2] += dz * k * wa
        pos[j] -= dx * k * wb
        pos[j + 1] -= dy * k * wb
        pos[j + 2] -= dz * k * wb
      }
      if (pass % 3 === 2) this.collide(around)
    }
    this.collide(around)
  }

  /** Stirs the points near a place, the way a passing hand would. */
  brush(x: number, y: number, dx: number, dy: number, reach: number) {
    const { pos, prev, pinned } = this
    for (let p = 0, i = 0; p < pinned.length; p++, i += 3) {
      if (pinned[p]) continue
      const near = 1 - Math.hypot(pos[i] - x, pos[i + 1] - y) / reach
      if (near <= 0) continue
      prev[i] -= dx * near
      prev[i + 1] -= dy * near
      prev[i + 2] -= Math.hypot(dx, dy) * near * 0.9
    }
  }

  /** Keeps points out of the lid and above the desk, and lets friction hold them. */
  private collide({ top, depth, halfWidth, lean, lift, deck }: Surroundings) {
    const { pos, prev, pinned, bulk } = this
    const skin = 0.018
    const cos = Math.cos(lean)
    const sin = Math.sin(lean)
    for (let p = 0, i = 0; p < pinned.length; p++, i += 3) {
      if (pinned[p]) continue
      const overLaptop = Math.abs(pos[i]) < halfWidth

      const below = top + skin - pos[i + 1]
      const behind = skin - pos[i + 2]
      if (overLaptop && below > 0 && behind > 0 && pos[i + 2] > -depth - skin && pos[i + 1] > 0) {
        if (below < behind && below < 0.12) pos[i + 1] += below
        else pos[i + 2] += behind
        prev[i] += (pos[i] - prev[i]) * 0.12
        prev[i + 1] += (pos[i + 1] - prev[i + 1]) * 0.12
        prev[i + 2] = pos[i + 2]
      }

      // The desk is level, so measure height in the room rather than along the lid.
      const height = pos[i + 1] * cos + pos[i + 2] * sin + lift
      const forward = pos[i + 2] * cos - pos[i + 1] * sin
      const ground = (overLaptop && forward > -0.1 && forward < deck.length ? deck.height : 0) + bulk[p]
      const sunk = ground - height
      if (sunk <= 0) continue
      pos[i + 1] += sunk * cos
      pos[i + 2] += sunk * sin
      for (let k = i; k < i + 3; k++) prev[k] += (pos[k] - prev[k]) * 0.45
    }
  }

  /** Fastest point, in units per step. */
  motion() {
    let m = 0
    for (let i = 0; i < this.pos.length; i++) m = Math.max(m, Math.abs(this.pos[i] - this.prev[i]))
    return clamp(m, 0, 10)
  }
}
