import * as THREE from 'three'
import { seeded } from '../../lab/motion'

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void

export function paint(w: number, h: number, draw: Draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!, w, h)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

const circle = (c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) => {
  c.fillStyle = fill
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}

/** Cast concrete: clouds, pinholes, the seams of the formwork. */
export const concrete = () =>
  paint(2048, 1152, (c, w, h) => {
    const random = seeded(4)
    c.fillStyle = '#8b8a86'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 520; i++) {
      const x = random() * w
      const y = random() * h
      const r = 30 + random() * 190
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      const tone = random() > 0.5 ? '255, 252, 244' : '30, 30, 32'
      g.addColorStop(0, `rgba(${tone}, ${0.025 + random() * 0.06})`)
      g.addColorStop(1, `rgba(${tone}, 0)`)
      c.fillStyle = g
      c.fillRect(x - r, y - r, r * 2, r * 2)
    }
    for (let i = 0; i < 9000; i++)
      circle(c, random() * w, random() * h, random() * 1.7, `rgba(35, 34, 33, ${random() * 0.45})`)
    c.strokeStyle = 'rgba(30, 30, 30, 0.3)'
    c.lineWidth = 3
    for (const x of [w * 0.25, w * 0.5, w * 0.75]) c.strokeRect(x, -10, 0.1, h + 20)
    c.strokeRect(-10, h * 0.34, w + 20, 0.1)
    for (let x = w * 0.06; x < w; x += w * 0.125)
      for (const y of [h * 0.09, h * 0.27, h * 0.43, h * 0.8]) {
        circle(c, x, y, 13, 'rgba(40, 40, 40, 0.45)')
        circle(c, x + 2, y + 2, 8, 'rgba(20, 20, 20, 0.5)')
      }
  })

export const walnut = (base = '#4a2a18') =>
  paint(1024, 512, (c, w, h) => {
    const random = seeded(21)
    c.fillStyle = base
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 260; i++) {
      const y = random() * h
      c.strokeStyle = random() > 0.5 ? `rgba(20, 8, 2, ${0.1 + random() * 0.3})` : `rgba(190, 120, 70, ${random() * 0.16})`
      c.lineWidth = 0.6 + random() * 5
      c.beginPath()
      c.moveTo(0, y)
      const bend = (random() - 0.5) * 60
      c.bezierCurveTo(w * 0.3, y + bend, w * 0.7, y - bend, w, y + (random() - 0.5) * 30)
      c.stroke()
    }
  })

/** Sleeves drawn for this piece: no real artists, no real covers. */
export const RECORDS = [
  { title: 'GECE VAPURU', by: 'Nermin Aksoy', paper: '#d8d2c4', ink: '#17181a', accent: '#c8502a', label: '#c8502a' },
  { title: 'KADİFE', by: 'Orhan Deniz Beşlisi', paper: '#1b1c1f', ink: '#e4ded0', accent: '#8d8a82', label: '#d8d2c4' },
  { title: 'BAHÇE KATI', by: 'Sevim & Komşular', paper: '#5d665c', ink: '#eae5d6', accent: '#c2bfae', label: '#8c9a86' },
  { title: 'TÜPLÜ TV', by: 'Antenler', paper: '#b9652e', ink: '#17181a', accent: '#e6dcc6', label: '#b9652e' },
  { title: 'MAVİ SAAT', by: 'Leyla Tunç', paper: '#2c3a4a', ink: '#dfe0dc', accent: '#9fb0bd', label: '#6f8496' },
] as const

export const cover = (i: number) =>
  paint(768, 768, (c, w) => {
    const r = RECORDS[i]
    c.fillStyle = r.paper
    c.fillRect(0, 0, w, w)
    c.fillStyle = r.accent
    if (i === 0) {
      circle(c, w * 0.64, w * 0.4, w * 0.2, r.accent)
      c.strokeStyle = r.ink
      c.lineWidth = 14
      for (let k = 0; k < 6; k++) {
        c.beginPath()
        for (let x = 0; x <= w; x += 8) c.lineTo(x, w * 0.56 + k * 42 + Math.sin(x / 46 + k) * 14)
        c.stroke()
      }
    } else if (i === 1) {
      for (let k = 9; k > 0; k--) circle(c, w / 2, w * 0.62, k * 40, k % 2 ? r.accent : r.paper)
    } else if (i === 2) {
      for (let k = 0; k < 8; k++) {
        c.save()
        c.translate(w / 2, w * 0.58)
        c.rotate((k * Math.PI) / 4)
        c.beginPath()
        c.ellipse(0, -130, 62, 135, 0, 0, Math.PI * 2)
        c.fill()
        c.restore()
      }
      circle(c, w / 2, w * 0.58, 74, r.ink)
    } else if (i === 3) {
      c.beginPath()
      c.roundRect(w * 0.16, w * 0.3, w * 0.68, w * 0.52, 70)
      c.fill()
      c.fillStyle = r.ink
      c.beginPath()
      c.roundRect(w * 0.22, w * 0.36, w * 0.45, w * 0.4, 46)
      c.fill()
      for (const y of [0.45, 0.57]) circle(c, w * 0.755, w * y, 30, r.paper)
      c.strokeStyle = r.ink
      c.lineWidth = 14
      c.beginPath()
      c.moveTo(w * 0.4, w * 0.245)
      c.lineTo(w / 2, w * 0.31)
      c.lineTo(w * 0.64, w * 0.235)
      c.stroke()
    } else {
      circle(c, w / 2, w * 0.6, w * 0.27, r.accent)
      circle(c, w * 0.6, w * 0.54, w * 0.23, r.paper)
      for (const [x, y] of [[0.16, 0.36], [0.82, 0.34], [0.76, 0.78], [0.2, 0.76], [0.5, 0.3]])
        circle(c, w * x, w * y, 9, r.ink)
    }
    c.fillStyle = r.ink
    c.textAlign = 'center'
    c.font = '800 84px "Schibsted Grotesk Variable", sans-serif'
    c.fillText(r.title, w / 2, 118, w - 70)
    c.font = '500 36px "Schibsted Grotesk Variable", sans-serif'
    c.fillText(r.by, w / 2, 170)
    c.strokeStyle = r.ink
    c.globalAlpha = 0.35
    c.lineWidth = 4
    c.strokeRect(22, 22, w - 44, w - 44)
  })

/** Brushed metal. */
export const brushed = () =>
  paint(512, 512, (c, w) => {
    const random = seeded(12)
    c.fillStyle = '#9a9da1'
    c.fillRect(0, 0, w, w)
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = `rgba(${random() > 0.5 ? '255,255,255' : '40,42,46'}, ${random() * 0.12})`
      c.fillRect(random() * w - 60, random() * w, 40 + random() * 200, 1)
    }
  })

export const vinyl = (label: string) =>
  paint(1024, 1024, (c, w) => {
    const mid = w / 2
    circle(c, mid, mid, mid, '#0d0c0d')
    for (let r = mid * 0.38; r < mid - 8; r += 5) {
      c.strokeStyle = `rgba(255, 255, 255, ${0.025 + ((r * 7) % 11) * 0.004})`
      c.lineWidth = 1.6
      c.beginPath()
      c.arc(mid, mid, r, 0, Math.PI * 2)
      c.stroke()
    }
    // Two soft wedges of reflected light.
    const shine = c.createConicGradient(0.6, mid, mid)
    for (const [at, a] of [[0, 0], [0.08, 0.16], [0.17, 0], [0.5, 0], [0.58, 0.12], [0.67, 0], [1, 0]])
      shine.addColorStop(at, `rgba(255, 245, 225, ${a})`)
    circle(c, mid, mid, mid - 4, shine as unknown as string)
    circle(c, mid, mid, mid * 0.33, label)
    c.strokeStyle = 'rgba(0, 0, 0, 0.4)'
    c.lineWidth = 6
    c.beginPath()
    c.arc(mid, mid, mid * 0.27, 0, Math.PI * 2)
    c.stroke()
    circle(c, mid, mid - mid * 0.17, mid * 0.035, 'rgba(0, 0, 0, 0.55)')
    circle(c, mid, mid, mid * 0.03, '#d8d3c8')
  })
