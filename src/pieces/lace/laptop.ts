import * as THREE from 'three'

export const LID = { width: 5.2, height: 3.42, depth: 0.075, tilt: 0.2 }
/** Height of the lid's hinge above the desk. */
export const HINGE = 0.16
export const DECK = { width: 5.34, length: 1.3, height: 0.17 }
export const SCREEN = { width: 4.96, height: 3.1, y: 1.755 }

const slab = (w: number, h: number, r: number, depth: number, bevel: number) => {
  const s = new THREE.Shape()
  const x = w / 2 - bevel
  const y = h / 2 - bevel
  s.moveTo(-x + r, -y)
  s.lineTo(x - r, -y)
  s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x, y - r)
  s.absarc(x - r, y - r, r, 0, Math.PI / 2, false)
  s.lineTo(-x + r, y)
  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-x, -y + r)
  s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
  return new THREE.ExtrudeGeometry(s, {
    depth: depth - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 16,
  }).translate(0, 0, bevel)
}

/** The desktop: poppies on a hill at dusk, a menu bar and a dock. */
function drawDesktop(c: CanvasRenderingContext2D, w: number, h: number, chrome: boolean) {
  const sky = c.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#12246e')
  sky.addColorStop(0.5, '#3a3fae')
  sky.addColorStop(1, '#e8607a')
  c.fillStyle = sky
  c.fillRect(0, 0, w, h)
  const sun = c.createRadialGradient(w * 0.72, h * 0.62, 0, w * 0.72, h * 0.62, h * 0.62)
  sun.addColorStop(0, 'rgba(255, 196, 120, 0.95)')
  sun.addColorStop(0.24, 'rgba(255, 150, 110, 0.6)')
  sun.addColorStop(1, 'rgba(255, 120, 120, 0)')
  c.fillStyle = sun
  c.fillRect(0, 0, w, h)
  const hill = (y: number, swell: number, phase: number, from: string, to: string) => {
    const g = c.createLinearGradient(0, h * (y - swell), 0, h)
    g.addColorStop(0, from)
    g.addColorStop(1, to)
    c.fillStyle = g
    c.beginPath()
    c.moveTo(0, h)
    for (let x = 0; x <= w; x += 8)
      c.lineTo(x, h * (y + swell * Math.sin((x / w) * 4.4 + phase) + swell * 0.3 * Math.sin((x / w) * 11 + phase)))
    c.lineTo(w, h)
    c.fill()
  }
  hill(0.7, 0.06, 0.4, '#7a3b9e', '#4a2378')
  hill(0.79, 0.07, 2.6, '#4b2a86', '#2a1a5e')
  hill(0.9, 0.05, 4.4, '#251a5c', '#120e3a')

  if (!chrome) return
  c.fillStyle = 'rgba(255, 255, 255, 0.16)'
  c.fillRect(0, 0, w, h * 0.036)
  c.fillStyle = '#fff'
  c.font = `600 ${h * 0.0185}px "Schibsted Grotesk Variable", system-ui, sans-serif`
  c.textBaseline = 'middle'
  let x = w * 0.018
  for (const word of ['Lab', 'Dosya', 'Düzen', 'Görünüm', 'Pencere', 'Yardım']) {
    c.fillText(word, x, h * 0.019)
    x += c.measureText(word).width + w * 0.016
  }
  c.textAlign = 'right'
  c.fillText(
    new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
    w * 0.982,
    h * 0.019,
  )
  c.textAlign = 'left'
  const icons = ['#ff5a3c', '#ffb520', '#2fbf71', '#1fa2ff', '#7b5cff', '#ff5fa2', '#f4f1ea', '#20242c']
  const size = h * 0.062
  const pad = h * 0.012
  const dock = icons.length * (size + pad) + pad
  const left = (w - dock) / 2
  const top = h * 0.985 - size - pad * 2
  c.fillStyle = 'rgba(255, 255, 255, 0.26)'
  c.beginPath()
  c.roundRect(left, top, dock, size + pad * 2, h * 0.026)
  c.fill()
  icons.forEach((color, i) => {
    const x = left + pad + i * (size + pad)
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x, top + pad, size, size, size * 0.24)
    c.fill()
    const gloss = c.createLinearGradient(0, top + pad, 0, top + pad + size)
    gloss.addColorStop(0, 'rgba(255, 255, 255, 0.32)')
    gloss.addColorStop(0.55, 'rgba(255, 255, 255, 0)')
    gloss.addColorStop(1, 'rgba(0, 0, 0, 0.16)')
    c.fillStyle = gloss
    c.fill()
  })
}

export function createLaptop() {
  const root = new THREE.Group()
  const lid = new THREE.Group()
  lid.position.set(0, HINGE, 0)
  lid.rotation.x = -LID.tilt
  root.add(lid)

  const aluminium = new THREE.MeshStandardMaterial({ color: '#d9dbde', metalness: 0.55, roughness: 0.42 })
  const black = new THREE.MeshStandardMaterial({ color: '#08090b', roughness: 0.32 })
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(geo, mat)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  add(lid, slab(LID.width, LID.height, 0.15, LID.depth, 0.012), aluminium).position.set(
    0,
    LID.height / 2,
    -LID.depth - 0.004,
  )
  const glass = add(lid, new THREE.ShapeGeometry(roundedRect(LID.width - 0.05, LID.height - 0.05, 0.14), 16), black)
  glass.position.set(0, LID.height / 2, -0.002)
  glass.castShadow = false

  // Two pictures of the same desktop: awake, and asleep without its menu bar and dock.
  const picture = (chrome: boolean) => {
    const canvas = document.createElement('canvas')
    canvas.width = 2048
    canvas.height = 1280
    drawDesktop(canvas.getContext('2d')!, 2048, 1280, chrome)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    return map
  }
  const shape = new THREE.PlaneGeometry(SCREEN.width, SCREEN.height)
  const asleep = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: picture(false), toneMapped: false }))
  asleep.position.set(0, SCREEN.y, 0)
  const awake = new THREE.Mesh(
    shape,
    new THREE.MeshBasicMaterial({ map: picture(true), toneMapped: false, transparent: true }),
  )
  awake.position.set(0, SCREEN.y, 0.001)
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(LID.width - 0.05, LID.height - 0.05),
    new THREE.ShadowMaterial({ color: '#05031c', opacity: 0.55 }),
  )
  shade.position.set(0, LID.height / 2, 0.003)
  shade.receiveShadow = true
  lid.add(asleep, awake, shade)

  const notch = add(lid, new THREE.ShapeGeometry(roundedRect(0.46, 0.12, 0.035)), black)
  notch.position.set(0, SCREEN.y + SCREEN.height / 2 - 0.045, 0.002)
  notch.castShadow = false

  // The base is seen almost edge on, so it is painted like a product shot instead of lit.
  const flat = (map: THREE.Texture, transparent = false) =>
    new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent, depthWrite: !transparent })

  const front = new THREE.Shape()
  const half = DECK.width / 2
  front.moveTo(-half, DECK.height)
  front.lineTo(half, DECK.height)
  front.lineTo(half, 0.085)
  front.quadraticCurveTo(half - 0.02, 0.012, half - 0.3, 0.008)
  front.lineTo(-half + 0.3, 0.008)
  front.quadraticCurveTo(-half + 0.02, 0.012, -half, 0.085)
  front.closePath()
  const face = new THREE.ShapeGeometry(front, 24)
  const uv = face.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / DECK.width + 0.5, uv.getY(i) / DECK.height)
  const metal = new THREE.Mesh(
    face,
    flat(
      paint(1024, 64, (c) => {
        const down = c.createLinearGradient(0, 0, 0, 64)
        down.addColorStop(0, '#f6f7f8')
        down.addColorStop(0.16, '#d4d6da')
        down.addColorStop(0.72, '#b9bcc1')
        down.addColorStop(1, '#73767c')
        c.fillStyle = down
        c.fillRect(0, 0, 1024, 64)
        // The ends curve away from the light.
        const across = c.createLinearGradient(0, 0, 1024, 0)
        across.addColorStop(0, 'rgba(60, 62, 70, 0.5)')
        across.addColorStop(0.06, 'rgba(60, 62, 70, 0)')
        across.addColorStop(0.94, 'rgba(60, 62, 70, 0)')
        across.addColorStop(1, 'rgba(60, 62, 70, 0.5)')
        c.fillStyle = across
        c.fillRect(0, 0, 1024, 64)
        // The dip your thumb opens the lid with.
        c.fillStyle = '#9a9da3'
        c.beginPath()
        c.roundRect(512 - 78, -20, 156, 46, 18)
        c.fill()
      }),
    ),
  )
  metal.position.z = DECK.length
  root.add(metal)

  const topFace = new THREE.Mesh(
    new THREE.PlaneGeometry(DECK.width, DECK.length).rotateX(-Math.PI / 2),
    flat(
      paint(8, 128, (c) => {
        const back = c.createLinearGradient(0, 0, 0, 128)
        back.addColorStop(0, '#8f9298')
        back.addColorStop(0.3, '#c3c6cb')
        back.addColorStop(1, '#e4e6e9')
        c.fillStyle = back
        c.fillRect(0, 0, 8, 128)
      }),
    ),
  )
  topFace.position.set(0, DECK.height - 0.002, DECK.length / 2)
  const onDeck = new THREE.Mesh(
    new THREE.PlaneGeometry(DECK.width, DECK.length).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ color: '#25262c', opacity: 0.22 }),
  )
  onDeck.position.set(0, DECK.height, DECK.length / 2)
  onDeck.receiveShadow = true
  root.add(topFace, onDeck)

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(DECK.width * 1.12, 0.34),
    flat(
      paint(512, 64, (c) => {
        c.translate(256, 16)
        c.scale(8, 1)
        const soft = c.createRadialGradient(0, 0, 0, 0, 0, 32)
        soft.addColorStop(0, 'rgba(40, 38, 34, 0.34)')
        soft.addColorStop(0.6, 'rgba(40, 38, 34, 0.12)')
        soft.addColorStop(1, 'rgba(40, 38, 34, 0)')
        c.fillStyle = soft
        c.fillRect(-32, -16, 64, 48)
      }),
      true,
    ),
  )
  shadow.position.set(0, -0.075, DECK.length - 0.01)
  root.add(shadow)

  return {
    root,
    lid,
    setAwake(amount: number) {
      awake.material.opacity = amount
      const dim = 0.72 + 0.28 * amount
      asleep.material.color.setScalar(dim)
    },
  }
}

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2 + r, -h / 2)
  s.lineTo(w / 2 - r, -h / 2)
  s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0, false)
  s.lineTo(w / 2, h / 2 - r)
  s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false)
  s.lineTo(-w / 2 + r, h / 2)
  s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-w / 2, -h / 2 + r)
  s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}
