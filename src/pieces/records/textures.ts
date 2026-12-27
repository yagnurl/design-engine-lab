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

/** Fine brush strokes and a few soft bands of light: what makes flat grey read as steel. */
const brush = (c: CanvasRenderingContext2D, w: number, h: number, base: string, seed: number) => {
  const random = seeded(seed)
  c.fillStyle = base
  c.fillRect(0, 0, w, h)
  const bands = c.createLinearGradient(0, 0, w, h)
  for (const [at, tone] of [[0, -0.1], [0.24, 0.3], [0.42, -0.06], [0.68, 0.18], [1, -0.14]])
    bands.addColorStop(at, tone > 0 ? `rgba(255, 255, 255, ${tone})` : `rgba(20, 24, 28, ${-tone})`)
  c.fillStyle = bands
  c.fillRect(0, 0, w, h)
  for (let k = 0; k < h * 2.4; k++) {
    c.fillStyle = random() > 0.5 ? `rgba(255, 255, 255, ${random() * 0.11})` : `rgba(15, 18, 22, ${random() * 0.09})`
    c.fillRect(random() * w - w * 0.3, random() * h, w * (0.2 + random() * 0.8), 0.6 + random() * 1.2)
  }
}

export const steel = (base = '#b9bcc0') => paint(1024, 512, (c, w, h) => brush(c, w, h, base, 21))

/** Sleeves drawn for this piece: no real artists, no real covers. */
export const RECORDS = [
  { title: 'GECE VAPURU', by: 'Nermin Aksoy' },
  { title: 'KADİFE', by: 'Orhan Deniz Beşlisi' },
  { title: 'BAHÇE KATI', by: 'Sevim & Komşular' },
  { title: 'TÜPLÜ TV', by: 'Antenler' },
  { title: 'MAVİ SAAT', by: 'Leyla Tunç' },
] as const

/** The motif and the lettering of a sleeve, in one flat colour. */
const motif = (c: CanvasRenderingContext2D, i: number, w: number, tone: string) => {
  c.fillStyle = c.strokeStyle = tone
  c.lineWidth = 14
  if (i === 0) {
    circle(c, w * 0.64, w * 0.43, w * 0.15, tone)
    for (let k = 0; k < 6; k++) {
      c.beginPath()
      for (let x = 60; x <= w - 60; x += 8) c.lineTo(x, w * 0.63 + k * 40 + Math.sin(x / 46 + k) * 13)
      c.stroke()
    }
  } else if (i === 1) {
    c.lineWidth = 30
    for (let r = 50; r < 260; r += 68) {
      c.beginPath()
      c.arc(w / 2, w * 0.6, r, 0, Math.PI * 2)
      c.stroke()
    }
  } else if (i === 2) {
    for (let k = 0; k < 8; k++) {
      c.save()
      c.translate(w / 2, w * 0.6)
      c.rotate((k * Math.PI) / 4)
      c.beginPath()
      c.ellipse(0, -130, 56, 125, 0, 0, Math.PI * 2)
      c.stroke()
      c.restore()
    }
    circle(c, w / 2, w * 0.6, 58, tone)
  } else if (i === 3) {
    c.beginPath()
    c.roundRect(w * 0.16, w * 0.33, w * 0.68, w * 0.52, 70)
    c.stroke()
    c.beginPath()
    c.roundRect(w * 0.22, w * 0.39, w * 0.45, w * 0.4, 46)
    c.fill()
    for (const y of [0.48, 0.6]) circle(c, w * 0.755, w * y, 30, tone)
    c.beginPath()
    c.moveTo(w * 0.4, w * 0.275)
    c.lineTo(w / 2, w * 0.33)
    c.lineTo(w * 0.64, w * 0.265)
    c.stroke()
  } else {
    // A crescent: the outer circle, bitten by a second one.
    c.beginPath()
    c.arc(w / 2, w * 0.6, w * 0.26, 0.2, Math.PI * 1.52)
    c.bezierCurveTo(w * 0.34, w * 0.5, w * 0.46, w * 0.8, w * 0.755, w * 0.652)
    c.fill()
    for (const [x, y] of [[0.16, 0.36], [0.82, 0.34], [0.8, 0.82], [0.18, 0.8], [0.66, 0.46]]) circle(c, w * x, w * y, 9, tone)
  }
  c.textAlign = 'center'
  c.font = '800 84px "Schibsted Grotesk Variable", sans-serif'
  c.fillText(RECORDS[i].title, w / 2, 126, w - 90)
  c.font = '700 44px "Schibsted Grotesk Variable", sans-serif'
  c.fillText(RECORDS[i].by, w / 2, 188)
  c.lineWidth = 5
  c.strokeRect(26, 26, w - 52, w - 52)
}

/** An etched plate: a lit lower edge first, then the dark cut over it. */
export const cover = (i: number) =>
  paint(768, 768, (c, w) => {
    brush(c, w, w, '#b4b7bb', 40 + i)
    c.save()
    c.translate(3, 3)
    motif(c, i, w, 'rgba(255, 255, 255, 0.75)')
    c.restore()
    motif(c, i, w, 'rgba(38, 42, 48, 0.82)')
  })

export const contactShadow = () =>
  paint(512, 320, (c) => {
    c.filter = 'blur(26px)'
    c.fillStyle = 'rgba(30, 34, 40, 0.3)'
    c.fillRect(92, 66, 328, 188)
  })

/** A record turned on a lathe: rings of grooves and two wedges of glare. */
export const vinyl = (i: number) =>
  paint(1024, 1024, (c, w) => {
    const mid = w / 2
    const random = seeded(60 + i)
    circle(c, mid, mid, mid, '#8f9398')
    const shine = c.createConicGradient(0.6, mid, mid)
    for (const [at, tone] of [[0, '#7d8186'], [0.1, '#e9ebed'], [0.22, '#83878c'], [0.36, '#a9adb1'], [0.5, '#74787d'], [0.6, '#dfe2e4'], [0.72, '#7f8388'], [0.87, '#b0b4b8'], [1, '#7d8186']] as const)
      shine.addColorStop(at, tone)
    circle(c, mid, mid, mid - 5, shine as unknown as string)
    for (let r = mid * 0.36; r < mid - 8; r += 4) {
      c.strokeStyle = random() > 0.45 ? `rgba(20, 24, 30, ${0.08 + random() * 0.22})` : `rgba(255, 255, 255, ${random() * 0.25})`
      c.lineWidth = 0.8 + random() * 1.8
      c.beginPath()
      c.arc(mid, mid, r, 0, Math.PI * 2)
      c.stroke()
    }
    circle(c, mid, mid, mid * 0.33, '#c3c6c9')
    c.strokeStyle = 'rgba(30, 34, 40, 0.55)'
    c.lineWidth = 5
    for (const r of [0.33, 0.29]) {
      c.beginPath()
      c.arc(mid, mid, mid * r, 0, Math.PI * 2)
      c.stroke()
    }
    c.fillStyle = '#2a2e33'
    c.textAlign = 'center'
    c.font = '800 34px "Schibsted Grotesk Variable", sans-serif'
    c.fillText(RECORDS[i].title, mid, mid - 62, mid * 0.45)
    circle(c, mid, mid + 80, 10, '#2a2e33')
    circle(c, mid, mid, mid * 0.03, '#3a3e44')
  })
