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
const END = 17.5

// Keyframes as [seconds, x, y]. Positions are in the frame before any zoom.
const POINTER = [
  [0, 1500, 900], [1.2, 1500, 900], [2.8, 985, 372], [3.3, 985, 372], [4.6, 1010, 480],
  [6.4, 1120, 790], [6.9, 1120, 790], [8.0, 1330, 700], [8.9, 1320, 705], [10.0, 1062, 774],
  [10.5, 1062, 774], [12.0, 1030, 500], [13.2, 962, 262], [13.7, 962, 262], [15.4, 1400, 600],
  [END, 1440, 640],
]
// When the button is held down.
const DOWN = [[3.1, 6.75], [10.35, 13.5]]
// A gentle push in while the lace is being handled: [seconds, scale].
const ZOOM = [
  [0, 1], [2.8, 1], [6.2, 1.22], [7.0, 1.22], [8.8, 1.04], [10.3, 1.04], [13.3, 1.15], [13.8, 1.15],
  [16.2, 1], [END, 1],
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
  await page.evaluate(() => window.__step(7))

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
    await page.mouse.move(x, y)
    const want = DOWN.some(([a, b]) => t >= a && t < b)
    if (want !== down) {
      down = want
      await (down ? page.mouse.down() : page.mouse.up())
    }
    const save = !dry || f % 15 === 0
    const cursor = await page.evaluate((draw) => {
      window.__step(1 / 30, draw)
      return document.querySelector('.lace-view').style.cursor
    }, save)
    const icon = down ? 'closed' : cursor === 'grab' ? 'open' : 'arrow'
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
