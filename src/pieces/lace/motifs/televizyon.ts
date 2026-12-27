import { type Motif, type Point, THREAD, arc } from '../yarn'

const S = Math.SQRT1_2
const ROWS = 8 // little squares along each sloping side
const CELL = Math.SQRT2 / ROWS
const W = THREAD * 1.2

const add = (p: Point, dir: Point, by: number): Point => [p[0] + dir[0] * by, p[1] + dir[1] * by]

/** The two directions the sides run, from the tip upwards. */
const LEFT: Point = [-S, -S]
const RIGHT: Point = [S, -S]

/**
 * The white cover off an old television: a triangle built from small joined
 * flowers, open squares between them, and a little scallop on every step of the edge.
 */
export const televisionCover: Motif = (h) => {
  const centre = (i: number, j: number) => add(add([0, 1], LEFT, (i + 0.5) * CELL), RIGHT, (j + 0.5) * CELL)

  /** A ring with four petals that reach for the neighbouring flowers, leaving square holes. */
  const flower = (at: Point) => {
    h.chain(arc(at, CELL * 0.2, 0, Math.PI * 2, 32), W * 1.1)
    for (let k = 0; k < 8; k++) h.picot(add(at, [Math.cos((k / 4) * Math.PI), Math.sin((k / 4) * Math.PI)], CELL * 0.27), W * 0.7)
    for (const dir of [RIGHT, LEFT, [-RIGHT[0], -RIGHT[1]], [-LEFT[0], -LEFT[1]]] as Point[]) {
      const across: Point = [-dir[1], dir[0]]
      const petal = (side: number): Point[] =>
        Array.from({ length: 13 }, (_, k) => {
          const t = k / 12
          return add(add(at, dir, CELL * (0.21 + 0.3 * t)), across, side * CELL * 0.14 * Math.sin(Math.PI * t * 0.85))
        })
      for (const side of [-1, 1]) h.chain(petal(side), W)
      h.post(add(at, dir, CELL * 0.22), add(at, dir, CELL * 0.48), W)
    }
  }

  /** The bumps along the outside edge. */
  const scallop = (at: Point, out: Point, along: Point) => {
    const facing = Math.atan2(out[1], out[0])
    const base = add(at, out, CELL * 0.3)
    h.chain(arc(base, CELL * 0.3, facing - 1.45, facing + 1.45, 20), W)
    for (const k of [-1, 0, 1]) h.picot(add(base, [Math.cos(facing + k * 0.8), Math.sin(facing + k * 0.8)], CELL * 0.35), W)
    h.post(base, add(base, out, CELL * 0.26), W * 0.85)
    for (const side of [-1, 1]) h.post(base, add(add(base, out, CELL * 0.18), along, side * CELL * 0.18), W * 0.85)
  }

  h.within(
    [
      [-1.2, 0],
      [1.2, 0],
      [1.2, 1.2],
      [-1.2, 1.2],
    ],
    [],
    () => {
      for (let i = 0; i < ROWS; i++)
        for (let j = 0; i + j < ROWS; j++) {
          const at = centre(i, j)
          flower(at)
        }
    },
  )

  for (let k = 0; k < ROWS; k++) {
    scallop(centre(k, 0), [-S, S], LEFT)
    scallop(centre(0, k), [S, S], RIGHT)
  }
  h.chain([[-1, 0.006], [1, 0.006]], W * 1.2)
  h.chain([[-0.975, 0.031], [0.975, 0.031]], W)
}
