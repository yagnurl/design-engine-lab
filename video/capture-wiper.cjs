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
const END = 13.3

// The story: notifications arrive, one is swiped away as usual, then Clear calls the wiper,
// and the update comes back to say it will wait.
// The finger, as [seconds, x, y, opacity] in the points of the phone's screen.
const FINGER = [
  [0, 440, 640, 0], [3.0, 440, 640, 0], [3.7, 320, 384, 1], [3.9, 320, 384, 1], [4.5, 60, 384, 1],
  [4.7, 100, 390, 1], [5.3, 361, 235, 1], [5.95, 361, 235, 1], [6.3, 350, 235, 1], [6.9, 440, 420, 0],
  [10.8, 440, 560, 0], [11.6, 285, 345, 1], [12.1, 285, 345, 1], [12.9, 420, 600, 0], [END, 440, 640, 0],
]
// When the finger is on the glass.
const DOWN = [[3.85, 4.55], [5.35, 5.55], [5.8, 6.0]]
// The wiper's way home happens off the glass, so that wait runs a little fast.
const HURRY = { from: 7.9, to: 9.6, speed: 1.7 }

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
    const speed = t >= HURRY.from && t < HURRY.to ? HURRY.speed : 1
    await page.evaluate(([s, draw]) => window.__step(s, draw), [speed / FPS, save])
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
