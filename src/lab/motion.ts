export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Eases in and out with no jolt at either end. */
export const smooth = (t: number) => {
  const x = clamp(t)
  return x * x * x * (x * (x * 6 - 15) + 10)
}

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Repeatable random numbers, so handmade details land in the same place every time. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

declare global {
  interface Window {
    /** Present with `?capture` in the URL: advances the piece by hand, for frame-exact recording. */
    __step?: (seconds: number, draw?: boolean) => void
    /** Zooms the shot by `scale` around a point given as fractions of the frame. */
    __crop?: (scale: number, x: number, y: number) => void
  }
}

export const isCapturing = () => new URLSearchParams(location.search).has('capture')

/** Runs a piece. With `?capture` in the URL nothing moves until `window.__step` is called. */
export function runLoop(update: (dt: number) => void, render: () => void) {
  if (isCapturing()) {
    window.__step = (seconds, draw = true) => {
      const n = Math.max(1, Math.round(seconds * 60))
      for (let i = 0; i < n; i++) update(seconds / n)
      if (draw) render()
    }
    render()
    return () => {
      delete window.__step
    }
  }
  let last = performance.now()
  let id = requestAnimationFrame(function tick(now) {
    // A long gap means the tab was hidden; don't try to catch up.
    update(clamp((now - last) / 1000, 0, 1 / 20))
    last = now
    render()
    id = requestAnimationFrame(tick)
  })
  return () => cancelAnimationFrame(id)
}
