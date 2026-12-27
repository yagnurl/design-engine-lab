// Films the wiper piece frame by frame. Start the built app (npm run build && npm run preview -- --port 5199),
// then: node capture-wiper.cjs            (add `dry` to shoot only two frames a second while tuning)
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const out = process.env.OUT || path.join(__dirname, 'public/footage-wiper')
const dry = process.argv[2] === 'dry'
const FPS = 30
const W = 1920
const H = 1080
const END = 15.2

// The story: notifications arrive, one is swiped away as usual, then Clear calls the wiper
// and the update comes back to say it will wait. Everything runs at its real speed.
// The finger, as [seconds, x, y, opacity] in the points of the phone's screen.
const FINGER = [
  [0, 440, 640, 0], [2.9, 440, 640, 0], [3.6, 320, 384, 1], [3.75, 320, 384, 1], [4.35, 60, 384, 1],
  [4.6, 100, 390, 1], [5.2, 361, 235, 1], [5.95, 361, 235, 1], [6.25, 350, 235, 1], [6.8, 440, 420, 0],
  [12.9, 440, 560, 0], [13.7, 285, 345, 1], [14.2, 285, 345, 1], [15, 420, 600, 0], [END, 440, 640, 0],
]
// When the finger is on the glass.
const DOWN = [[3.7, 4.4], [5.3, 5.5], [5.9, 6.1]]

;(async () => {
  fs.mkdirSync(out, { recursive: true })
  const browser = await chromium.launch()
  // Twice the pixels, so the push in stays sharp.
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })
  page.on('pageerror', (e) => console.log('ERR', e.message))
  await page.goto('http://localhost:5199/?capture#wiper')
  await page.waitForFunction(() => window.__step)
  await page.evaluate(() => document.fonts.ready)
  await page.addStyleTag({ content: '.stage>nav,.stage>footer,.wiper-controls{display:none}' })
  const box = await page.locator('.screen').boundingBox()
  const k = box.width / 390

  const ease = (t) => t * t * (3 - 2 * t)
  const at = (t) => {
    let i = 0
    while (i < FINGER.length - 2 && t > FINGER[i + 1][0]) i++
    const [t0, ...a] = FINGER[i]
    const [t1, ...b] = FINGER[i + 1]
    const u = ease(Math.min(1, Math.max(0, (t - t0) / (t1 - t0))))
    return a.map((v, n) => v + (b[n] - v) * u)
  }

  let down = false
  const track = []
  const log = []
  for (let f = 0; f <= Math.round(END * FPS); f++) {
    const t = f / FPS
    const [lx, ly, opacity] = at(t)
    const x = box.x + lx * k
    const y = box.y + ly * k
    const want = DOWN.some(([a, b]) => t >= a && t < b)
    if (want || down) await page.mouse.move(x, y)
    if (want !== down) {
      down = want
      if (down) await page.mouse.move(x, y)
      await (down ? page.mouse.down() : page.mouse.up())
    }
    const save = !dry || f % 15 === 0
    await page.evaluate(([s, draw]) => window.__step(s, draw), [1 / FPS, save])
    track.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, opacity, down })
    if (save) {
      const file = path.join(out, `f${String(f).padStart(4, '0')}.jpg`)
      await page.screenshot({ path: file, type: 'jpeg', quality: dry ? 80 : 93 })
    }
    if (f % 15 === 0) {
      const cards = await page.locator('.card strong').allTextContents()
      log.push(`${t}:${cards.length}${cards[0] === 'Software Update' ? 'U' : ''}`)
    }
  }
  fs.writeFileSync(path.join(out, 'track.json'), JSON.stringify(track))
  console.log(log.join(' '))
  await browser.close()
})()
