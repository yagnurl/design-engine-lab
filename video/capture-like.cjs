// Films the like piece frame by frame. Start the built app (npm run build && npm run preview -- --port 5199),
// then: node capture-like.cjs
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const out = process.env.OUT || path.join(__dirname, 'public/footage-like')
const FPS = 30
const END = 11.2
const CLICK = 2.3

// The pointer, as [seconds, x from the heart, y from the heart, opacity].
const POINTER = [
  [0, 330, -190, 1], [0.8, 330, -190, 1], [2.05, 4, 6, 1], [2.45, 4, 6, 1], [2.9, 60, 60, 0], [END, 60, 60, 0],
]

;(async () => {
  fs.mkdirSync(out, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.on('pageerror', (e) => console.log('ERR', e.message))
  await page.goto('http://localhost:5199/?capture#like')
  await page.waitForFunction(() => window.__step)
  await page.addStyleTag({ content: '.stage>nav,.stage>footer{display:none}.post-count{transition:none}' })
  await page.evaluate(async () => {
    await document.fonts.ready
    await document.querySelector('.post-frame').decode()
  })
  await page.waitForTimeout(500)
  const heart = await page.locator('.post-heart').boundingBox()
  const cx = heart.x + heart.width / 2
  const cy = heart.y + heart.height / 2

  const ease = (t) => t * t * (3 - 2 * t)
  const at = (t) => {
    let i = 0
    while (i < POINTER.length - 2 && t > POINTER[i + 1][0]) i++
    const [a, b] = [POINTER[i], POINTER[i + 1]]
    const u = ease(Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))))
    return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * u)
  }

  const track = []
  let clicked = false
  for (let f = 0; f < END * FPS; f++) {
    const t = f / FPS
    const [x, y, opacity] = at(t)
    if (!clicked && t >= CLICK) {
      await page.mouse.click(cx, cy)
      clicked = true
    }
    await page.evaluate(() => window.__step(1 / 30))
    await page.screenshot({ path: path.join(out, `f${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 94 })
    track.push({ x: cx + x, y: cy + y, opacity, down: t >= CLICK && t < CLICK + 0.15 })
  }
  fs.writeFileSync(path.join(out, 'track.json'), JSON.stringify(track))
  await browser.close()
})()
