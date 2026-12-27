// Films the lace piece frame by frame. Start the built app (npm run build && npm run preview -- --port 5199),
// then: node capture.cjs            (add `dry` to shoot only two frames a second while tuning)
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const out = process.env.OUT || path.join(__dirname, 'public/footage')
const dry = process.argv[2] === 'dry'
const FPS = 30
const W = 1920
const H = 1080
const END = 16

// The story: an idle desktop, the lace floats down, a small tug, a pull, and it goes back by itself.
// Keyframes as [seconds, x, y]. Positions are in the frame before any zoom.
const POINTER = [
  [0, 1560, 760], [0.3, 1560, 760], [1.3, 1390, 640], [4.9, 1390, 640], [5.9, 970, 398],
  [6.1, 970, 398], [6.7, 980, 424], [7.0, 980, 424], [7.5, 1000, 420], [7.9, 985, 372],
  [8.1, 985, 372], [10.0, 1120, 790], [10.4, 1120, 790], [11.8, 1450, 690], [END, 1450, 690],
]
// When the button is held down.
const DOWN = [[6.05, 7.0], [8.05, 10.25]]
// The page only feels the mouse in this stretch. Outside it the pointer is just drawn,
// so the piece counts itself as idle.
const TOUCHING = [5.0, 10.35]
// How fast the piece's clock runs from each moment on: slower while the lace floats down,
// faster through the wait in which nothing on screen moves.
const SPEED = [[0, 1], [1.8, 0.75], [5.0, 1], [11.0, 2.2], [12.3, 1]]
// Seconds the piece still counts as busy at the first frame; it covers itself 4 s after a touch.
const BUSY = 2.2
// A gentle push in while the lace is being handled: [seconds, scale].
const ZOOM = [
  [0, 1], [5.2, 1], [6.8, 1.14], [7.8, 1.12], [10.0, 1.22], [10.8, 1.22], [12.6, 1], [END, 1],
]
const FOCUS = [0.52, 0.5]

const ease = (t) => t * t * (3 - 2 * t)
const at = (keys, t) => {
  let i = 0
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++
  const [t0, ...a] = keys[i]
  const [t1, ...b] = keys[i + 1]
  const u = ease(Math.min(1, Math.max(0, (t - t0) / (t1 - t0))))
  return a.map((v, k) => v + (b[k] - v) * u)
}
// Where a point of the unzoomed frame lands once zoomed (matches window.__crop).
const shown = (v, focus, size, scale) =>
  (v - Math.min(size - size / scale, Math.max(0, focus * size - size / scale / 2))) * scale

;(async () => {
  fs.mkdirSync(out, { recursive: true })
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: W, height: H } })
  page.on('pageerror', (e) => console.log('ERR', e.message))
  await page.goto('http://localhost:5199/?capture#lace')
  await page.waitForFunction(() => window.__step)
  await page.addStyleTag({ content: '.stage>nav,.stage>footer,.lace-controls{display:none}' })
  await page.mouse.move(10, 10)
  await page.evaluate((s) => window.__step(s, false), BUSY)

  let down = false
  const track = []
  const log = []
  for (let f = 0; f <= Math.round(END * FPS); f++) {
    const t = f / FPS
    const [scale] = at(ZOOM, t)
    const [px, py] = at(POINTER, t)
    const x = shown(px, FOCUS[0], W, scale)
    const y = shown(py, FOCUS[1], H, scale)
    await page.evaluate(([s, fx, fy]) => window.__crop(s, fx, fy), [scale, ...FOCUS])
    const touching = t >= TOUCHING[0] && t < TOUCHING[1]
    if (touching) await page.mouse.move(x, y)
    const want = DOWN.some(([a, b]) => t >= a && t < b)
    if (want !== down) {
      down = want
      await (down ? page.mouse.down() : page.mouse.up())
    }
    const save = !dry || f % 15 === 0
    const speed = SPEED.findLast(([from]) => t >= from)[1]
    const cursor = await page.evaluate(
      ([seconds, draw]) => {
        window.__step(seconds, draw)
        return document.querySelector('.lace-view').style.cursor
      },
      [speed / FPS, save],
    )
    const icon = down ? 'closed' : touching && cursor === 'grab' ? 'open' : 'arrow'
    track.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, scale, icon })
    if (save) {
      const file = path.join(out, `f${String(f).padStart(4, '0')}.jpg`)
      await page.screenshot({ path: file, type: 'jpeg', quality: dry ? 80 : 95 })
    }
    if (f % 30 === 0) {
      const label = await page.locator('.lace-controls button').first().textContent()
      log.push(`${t}:${icon}:${label === 'Danteli kaldır' ? 'on' : 'off'}`)
    }
  }
  fs.writeFileSync(path.join(out, 'track.json'), JSON.stringify(track))
  console.log(log.join(' '))
  await browser.close()
})()
