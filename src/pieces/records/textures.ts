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

/** Deep green damask, repeating. */
export const damask = () =>
  paint(512, 640, (c, w, h) => {
    c.fillStyle = '#103229'
    c.fillRect(0, 0, w, h)
    const motif = (x: number, y: number) => {
      c.save()
      c.translate(x, y)
      for (const side of [1, -1]) {
        c.save()
        c.scale(side, 1)
        c.fillStyle = '#1d4a3b'
        for (const [px, py, rx, ry, a] of [
          [38, -62, 46, 17, -0.8],
          [58, -8, 52, 20, -0.25],
          [40, 52, 44, 16, 0.6],
          [20, -112, 30, 11, -1.15],
          [22, 100, 28, 10, 1.1],
        ]) {
          c.beginPath()
          c.ellipse(px, py, rx, ry, a, 0, Math.PI * 2)
          c.fill()
        }
        c.strokeStyle = '#7d7040'
        c.lineWidth = 3
        c.beginPath()
        c.moveTo(0, 90)
        c.bezierCurveTo(90, 60, 110, -40, 62, -64)
        c.bezierCurveTo(38, -72, 34, -40, 58, -38)
        c.stroke()
        c.restore()
      }
      c.fillStyle = '#2a5a47'
      c.beginPath()
      c.ellipse(0, -20, 17, 78, 0, 0, Math.PI * 2)
      c.fill()
      for (let i = 0; i < 7; i++) circle(c, 0, -86 + i * 22, 4, '#8f8048')
      circle(c, 0, -142, 9, '#8f8048')
      c.restore()
    }
    motif(w / 2, h / 2)
    for (const x of [0, w]) for (const y of [0, h]) motif(x, y)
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

export const rug = () =>
  paint(1600, 640, (c, w, h) => {
    c.fillStyle = '#5d1620'
    c.fillRect(0, 0, w, h)
    const bands: [number, string][] = [
      [18, '#c79a52'],
      [34, '#172a46'],
      [78, '#c79a52'],
      [90, '#7b2129'],
    ]
    for (const [inset, colour] of bands) {
      c.strokeStyle = colour
      c.lineWidth = 12
      c.strokeRect(inset, inset, w - inset * 2, h - inset * 2)
    }
    const diamond = (x: number, y: number, r: number, fill: string) => {
      c.fillStyle = fill
      c.beginPath()
      c.moveTo(x, y - r)
      c.lineTo(x + r, y)
      c.lineTo(x, y + r)
      c.lineTo(x - r, y)
      c.fill()
    }
    for (let x = 60; x < w; x += 52) for (const y of [56, h - 56]) diamond(x, y, 16, '#d9b977')
    for (let x = 180; x < w - 140; x += 130)
      for (let y = 180; y < h - 120; y += 140) {
        diamond(x, y, 52, '#172a46')
        diamond(x, y, 36, '#c79a52')
        diamond(x, y, 22, '#7b2129')
        circle(c, x, y, 7, '#e8d7ae')
        diamond(x + 65, y + 70, 16, '#c79a52')
      }
  })

/** A crocheted triangle for the front of the console. */
export const doily = () =>
  paint(1024, 512, (c, w, h) => {
    const cell = 46
    c.strokeStyle = '#f4ecd8'
    c.fillStyle = '#f4ecd8'
    const inside = (x: number, y: number) => y < h * 0.94 * (1 - Math.abs(x - w / 2) / (w / 2))
    for (let row = 0, y = 26; y < h; y += cell / 2, row++)
      for (let x = (row % 2) * (cell / 2); x <= w; x += cell) {
        if (!inside(x, y - 14)) continue
        c.lineWidth = 7
        c.beginPath()
        c.arc(x, y, cell * 0.3, 0, Math.PI * 2)
        c.stroke()
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4
          circle(c, x + Math.cos(a) * cell * 0.34, y + Math.sin(a) * cell * 0.34, 7, '#f4ecd8')
        }
        if (!inside(x, y + cell * 0.7)) circle(c, x, y + cell * 0.46, 11, '#f4ecd8')
      }
    c.fillRect(0, 0, w, 22)
  })

/** Sleeves drawn for this piece: no real artists, no real covers. */
export const RECORDS = [
  { title: 'GECE VAPURU', by: 'Nermin Aksoy', paper: '#e9ddc0', ink: '#1c3150', accent: '#d4542c', label: '#d4542c' },
  { title: 'KADİFE', by: 'Orhan Deniz Beşlisi', paper: '#7a1f33', ink: '#f3dfae', accent: '#d9a441', label: '#d9a441' },
  { title: 'BAHÇE KATI', by: 'Sevim & Komşular', paper: '#2f6b4f', ink: '#f5ecd3', accent: '#f09a8a', label: '#f09a8a' },
  { title: 'TÜPLÜ TV', by: 'Antenler', paper: '#d99a2b', ink: '#2b1a10', accent: '#2e6f8e', label: '#2e6f8e' },
  { title: 'MAVİ SAAT', by: 'Leyla Tunç', paper: '#223a6b', ink: '#f0e6cf', accent: '#e8b4c8', label: '#e8b4c8' },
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

/** Old mirror glass: a dim room with one slant of light across it. */
export const mirrorGlass = () =>
  paint(256, 256, (c, w) => {
    const g = c.createLinearGradient(0, 0, w, w)
    for (const [at, colour] of [[0, '#5d6f66'], [0.34, '#8b9a8e'], [0.42, '#dfe5d8'], [0.5, '#76857b'], [0.62, '#a9b4a6'], [1, '#2c3b35']] as const)
      g.addColorStop(at, colour)
    c.fillStyle = g
    c.fillRect(0, 0, w, w)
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
