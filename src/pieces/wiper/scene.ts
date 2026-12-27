import { clamp, isCapturing, prefersReducedMotion, runLoop, smooth } from '../../lab/motion'
import { ICONS, INBOX, type Note, UPDATES } from './notes'

// Everything is measured in the points of a 390 × 844 screen and scaled to fit afterwards.
const W = 390
const H = 844
const BEZEL = 13
const CARD = { x: 12, w: W - 24, h: 76, gap: 8, top: 262 }

// The wiper turns about a point under the screen. Angles are in degrees from straight up.
const PIVOT = { x: W / 2, y: H + 62 }
const BLADE = { from: 92, to: 690, half: 7 }
const REST = -112
const FAR = 104
// One Clear is a few strokes, like the real thing: [where to, seconds]. The first throws
// everything off; the two short ones stay where the narrow glass can show the whole blade.
const STROKES: [number, number][] = [
  [52, 1.4],
  [-34, 1],
  [34, 0.9],
  [REST, 1.3],
]

interface Card {
  note: Note
  el: HTMLDivElement
  glass: HTMLDivElement
  actions: HTMLDivElement
  /** Where the middle of the card is, and how it is turned. */
  x: number
  y: number
  angle: number
  vx: number
  vy: number
  turn: number
  /** How far it has been swiped to the left, and where it is heading. */
  slide: number
  slideTo: number
  slideSpeed: number
  age: number
  mode: 'list' | 'swept' | 'leaving'
}

export interface WiperScene {
  restart: () => void
  dispose: () => void
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, html = '') => {
  const node = document.createElement(tag)
  node.className = className
  node.innerHTML = html
  return node
}

export function mountWiper(host: HTMLElement): WiperScene {
  const calm = prefersReducedMotion()

  // --- The phone -----------------------------------------------------------
  const phone = el('div', 'phone', '<i class="key a"></i><i class="key b"></i><i class="key c"></i>')
  const screen = el(
    'div',
    'screen',
    `<div class="status"><span class="signal"><b></b><b></b><b></b><b></b></span><span class="battery"></span></div>
     <div class="island"></div>
     <div class="date">Sunday, 27 December</div>
     <div class="clock">16:24</div>
     <div class="round left"><svg viewBox="0 0 24 24"><path d="M9 4h6l-1 5v10a2 2 0 0 1-4 0V9Z"/></svg></div>
     <div class="round right"><svg viewBox="0 0 24 24"><path d="M5 8h3l1.500-2h5L16 8h3v10H5Z"/><circle cx="12" cy="13" r="3"/></svg></div>
     <div class="home"></div>`,
  )
  const header = el('div', 'header', '<span>Notification Center</span>')
  const clear = el('button', 'clear', '✕')
  clear.type = 'button'
  clear.setAttribute('aria-label', 'Clear all notifications')
  header.append(clear)
  const list = el('div', 'list')
  const streak = el('div', 'streak')
  const wiper = el('div', 'wiper', '<i class="arm"></i><i class="yoke"></i><i class="blade"></i>')
  screen.append(header, list, streak, wiper)
  phone.append(screen)
  host.append(phone)

  const fit = () => {
    const scale = Math.min(
      (host.clientHeight * (host.clientWidth < 900 ? 0.66 : 0.76)) / (H + BEZEL * 2),
      (host.clientWidth * 0.88) / (W + BEZEL * 2),
    )
    phone.style.transform = `translate(-50%, -50%) scale(${scale})`
  }
  const observer = new ResizeObserver(fit)
  observer.observe(host)
  fit()

  // --- Notifications -------------------------------------------------------
  /** Newest first, the way they are stacked. */
  let cards: Card[] = []
  let queue: { at: number; note: Note }[] = []
  let clock = 0
  let updates = 0
  let emptyFor = 0

  const slot = (i: number) => CARD.top + i * (CARD.h + CARD.gap) + CARD.h / 2

  const add = (note: Note) => {
    const [from, to, icon] = ICONS[note.app]
    const node = el('div', 'card')
    const glass = el(
      'div',
      'glass',
      `<i class="icon" style="background:linear-gradient(${from},${to})">${icon}</i>
       <p><strong>${note.title}</strong><span>${note.body}</span></p><time>${note.time}</time>`,
    )
    const actions = el('div', 'actions', '<span>Options</span><button type="button">Clear</button>')
    node.append(actions, glass)
    list.prepend(node)
    const card: Card = {
      note,
      el: node,
      glass,
      actions,
      x: W / 2,
      y: slot(0) - 34,
      angle: 0,
      vx: 0,
      vy: 0,
      turn: 0,
      slide: 0,
      slideTo: 0,
      slideSpeed: 0,
      age: 0,
      mode: 'list',
    }
    actions.querySelector('button')!.addEventListener('click', () => dismiss(card))
    cards.unshift(card)
  }

  const remove = (card: Card) => {
    card.el.remove()
    cards = cards.filter((c) => c !== card)
  }

  const dismiss = (card: Card) => {
    card.mode = 'leaving'
    card.slideSpeed = -1500
  }

  const restart = () => {
    cards.forEach((c) => c.el.remove())
    cards = []
    updates = 0
    emptyFor = 0
    const waits = [0.5, 1.3, 1.95, 2.45, 2.85, 3.2]
    queue = INBOX.map((note, i) => ({ at: clock + waits[i], note }))
  }

  // --- The wiper -----------------------------------------------------------
  let angle = REST
  let speed = 0 // degrees a second
  let drive: 'rest' | 'auto' | 'held' = 'rest'
  let leg = { from: REST, to: REST, seconds: 1, t: 0 }
  let armed = false

  const arm = (on: boolean) => {
    armed = on
    clear.textContent = on ? 'Clear' : '✕'
    clear.classList.toggle('armed', on)
  }
  /** Strokes still to come after the current one. */
  let next: [number, number][] = []
  const go = (strokes: [number, number][]) => {
    const [[to, seconds], ...rest] = strokes
    next = rest
    leg = { from: angle, to, seconds, t: 0 }
    drive = 'auto'
  }
  clear.addEventListener('click', () => {
    if (!armed) return arm(true)
    arm(false)
    if (drive === 'rest') go(STROKES)
  })

  /** Shoves a card out of the blade's way, turning it as a real push would. */
  const sweep = (card: Card, turned: number, dt: number) => {
    const way = Math.sign(turned)
    const a = (angle * Math.PI) / 180
    const dir = { x: Math.sin(a), y: -Math.cos(a) }
    const n = { x: Math.cos(a) * way, y: Math.sin(a) * way }
    const r = (card.angle * Math.PI) / 180
    const cos = Math.cos(r)
    const sin = Math.sin(r)
    let deepest = 0
    let lever = 0
    let radius = 0
    let touches = 0
    for (let i = 0; i <= 12; i++)
      for (const side of [-1, 0, 1]) {
        const u = (i / 12 - 0.5) * CARD.w
        const v = (side * CARD.h) / 2
        const dx = u * cos - v * sin
        const dy = u * sin + v * cos
        const px = card.x + dx - PIVOT.x
        const py = card.y + dy - PIVOT.y
        const along = px * dir.x + py * dir.y
        if (along < BLADE.from || along > BLADE.to) continue
        const depth = BLADE.half - (px * n.x + py * n.y)
        // Far behind the blade means it was never in its way.
        if (depth <= 0 || depth > 70) continue
        deepest = Math.max(deepest, depth)
        lever += dx * n.y - dy * n.x
        radius += along
        touches++
      }
    if (!touches) return
    if (card.mode !== 'swept') {
      card.mode = 'swept'
      card.el.classList.add('swept')
    }
    card.x += n.x * deepest
    card.y += n.y * deepest
    const spin = clamp((lever / touches) * deepest * 0.0022, -5, 5)
    card.angle += spin * 0.5
    // The card takes on the rubber's own speed, never the size of this one nudge, so it
    // rides along smoothly instead of being kicked on every other step.
    const rubber = (((Math.abs(turned) * Math.PI) / 180) * (radius / touches)) / dt
    const short = Math.max(0, rubber - (card.vx * n.x + card.vy * n.y))
    card.vx += n.x * short
    card.vy += n.y * short
    card.turn += ((spin * 0.5) / dt - card.turn) * (1 - Math.exp(-dt * 12))
  }

  // --- The hand ------------------------------------------------------------
  let grip: { kind: 'wiper' } | { kind: 'card'; card: Card; x: number; from: number } | null = null

  const point = (e: PointerEvent) => {
    const box = screen.getBoundingClientRect()
    return { x: ((e.clientX - box.left) / box.width) * W, y: ((e.clientY - box.top) / box.height) * H }
  }
  const bearing = (p: { x: number; y: number }) =>
    (Math.atan2(p.x - PIVOT.x, PIVOT.y - p.y) * 180) / Math.PI
  const onBlade = (p: { x: number; y: number }) => {
    if (drive === 'rest') return false
    const a = (angle * Math.PI) / 180
    const px = p.x - PIVOT.x
    const py = p.y - PIVOT.y
    const along = px * Math.sin(a) - py * Math.cos(a)
    const off = Math.abs(px * Math.cos(a) + py * Math.sin(a))
    return along > 60 && along < BLADE.to && off < 34
  }
  const cardAt = (target: EventTarget | null) =>
    cards.find((c) => c.mode === 'list' && c.el.contains(target as Node))

  const down = (e: PointerEvent) => {
    if ((e.target as Element).closest('button')) return
    if (armed) arm(false)
    const p = point(e)
    if (onBlade(p)) {
      grip = { kind: 'wiper' }
      drive = 'held'
    } else {
      const card = cardAt(e.target)
      if (!card) return
      grip = { kind: 'card', card, x: p.x, from: card.slide }
    }
    screen.setPointerCapture(e.pointerId)
  }
  let target = REST
  const move = (e: PointerEvent) => {
    const p = point(e)
    if (grip?.kind === 'wiper') target = clamp(bearing(p), REST, FAR)
    if (grip?.kind === 'card') {
      const dx = grip.from + p.x - grip.x
      // Pulling to the right only gives a little.
      grip.card.slide = grip.card.slideTo = dx > 0 ? dx * 0.18 : dx
    }
    screen.style.cursor = grip ? 'grabbing' : onBlade(p) || cardAt(e.target) ? 'grab' : ''
  }
  const up = () => {
    if (grip?.kind === 'wiper') {
      // Finish the stroke if anything is left in the way, otherwise park.
      go(cards.length ? STROKES : STROKES.slice(-1))
    }
    if (grip?.kind === 'card' && cards.includes(grip.card) && grip.card.mode === 'list') {
      const { card } = grip
      if (card.slide < -210) dismiss(card)
      else card.slideTo = card.slide < -70 ? -148 : 0
    }
    grip = null
    screen.style.cursor = ''
  }
  screen.addEventListener('pointerdown', down)
  screen.addEventListener('pointermove', move)
  screen.addEventListener('pointerup', up)
  screen.addEventListener('pointercancel', up)

  // --- Every step ----------------------------------------------------------
  const update = (dt: number) => {
    clock += dt
    while (queue.length && queue[0].at <= clock) add(queue.shift()!.note)

    const before = angle
    if (drive === 'held') angle += (target - angle) * (1 - Math.exp(-dt * 30))
    else if (drive === 'auto') {
      leg.t = Math.min(leg.t + dt / leg.seconds, 1)
      // Half way between linear and eased, the way a motor pulls a blade.
      angle = leg.from + (leg.to - leg.from) * (leg.t * 0.35 + smooth(leg.t) * 0.65)
      if (leg.t === 1) {
        if (next.length) go(next)
        else drive = 'rest'
      }
    } else target = angle
    speed = (angle - before) / dt

    let row = 0
    for (const card of [...cards]) {
      card.age += dt
      if (Math.abs(angle - before) > 0.01) sweep(card, angle - before, dt)
      if (card.mode === 'swept') {
        card.vy += 2300 * dt
        card.vx *= Math.pow(0.35, dt)
        card.x += card.vx * dt
        card.y += card.vy * dt
        card.angle += card.turn * dt
        if (card.y > H + 140 || card.x < -230 || card.x > W + 230) remove(card)
        continue
      }
      if (card.mode === 'leaving') {
        card.slide += card.slideSpeed * dt
        if (card.slide < -W - 40) remove(card)
      } else {
        if (!(grip?.kind === 'card' && grip.card === card))
          card.slide += (card.slideTo - card.slide) * (1 - Math.exp(-dt * 18))
        // A soft spring carries each card to its place in the stack.
        if (calm) card.y = slot(row)
        else {
          card.vy += ((slot(row) - card.y) * 190 - card.vy * 23) * dt
          card.y += card.vy * dt
        }
      }
      row++
    }

    if (cards.length || queue.length || drive !== 'rest') emptyFor = 0
    else if ((emptyFor += dt) > 1.4) {
      add({ app: 'update', title: 'Software Update', body: UPDATES[updates % UPDATES.length], time: 'now' })
      updates++
    }
  }

  const render = () => {
    for (const card of cards) {
      const fresh = card.mode === 'list' ? smooth(card.age / 0.35) : 1
      // The update buzzes twice as it lands, so there is no missing that it is back.
      let buzz = 0
      if (card.note.app === 'update' && card.mode === 'list' && !calm)
        for (const start of [0.55, 1.1]) {
          const t = (card.age - start) / 0.36
          if (t > 0 && t < 1) buzz = Math.sin(t * Math.PI * 8) * Math.sin(t * Math.PI) * 4.5
        }
      card.el.style.transform = `translate(${card.x - CARD.w / 2 + buzz}px, ${card.y - CARD.h / 2}px) rotate(${card.angle}deg) scale(${0.9 + 0.1 * fresh})`
      card.glass.style.opacity = String(fresh)
      card.glass.style.transform = `translateX(${card.slide}px)`
      const open = clamp(-card.slide / 148)
      card.actions.style.opacity = String(open)
      card.actions.style.width = `${Math.max(0, -card.slide - 8)}px`
    }
    header.style.opacity = cards.length ? '1' : '0'
    header.style.pointerEvents = cards.length ? '' : 'none'
    const shown = drive !== 'rest'
    wiper.style.visibility = streak.style.visibility = shown ? 'visible' : 'hidden'
    wiper.style.transform = `rotate(${angle}deg)`
    // The wet-clean wedge that trails behind the rubber.
    const trail = clamp(Math.abs(speed) * 0.34, 0, 46)
    const start = speed >= 0 ? angle - trail : angle
    const [a, b] = speed >= 0 ? [0, 0.2] : [0.2, 0]
    streak.style.background = `conic-gradient(from ${start}deg at ${PIVOT.x}px ${PIVOT.y}px, rgba(255,255,255,${a}), rgba(255,255,255,${b}) ${trail}deg, transparent ${trail}deg)`
  }

  restart()
  if (isCapturing()) host.dataset.capture = ''
  const stop = runLoop(update, render)

  return {
    restart,
    dispose() {
      stop()
      observer.disconnect()
      phone.remove()
    },
  }
}
