import * as THREE from 'three'
import { seeded } from '../../lab/motion'
import { RECORDS, cover, damask, doily, mirrorGlass, rug, vinyl, walnut } from './textures'

export const FLOOR = -3.9
export const TOP = -1.62 // top of the console
export const SLEEVE = { size: 1.72, gap: 2.02, y: 1.62, z: 0.3 }

type V3 = [number, number, number]

const standard = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)

export function createRoom() {
  const root = new THREE.Group()
  const brass = standard({ color: '#d9ae5f', metalness: 1, roughness: 0.24 })
  const chrome = standard({ color: '#e6e8ea', metalness: 1, roughness: 0.14 })
  const copper = standard({ color: '#c9764c', metalness: 1, roughness: 0.3 })
  const black = standard({ color: '#121113', roughness: 0.5 })
  const wood = standard({ map: walnut(), roughness: 0.42 })
  const darkWood = standard({ map: walnut('#2e180d'), roughness: 0.3 })

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, at: V3, turn?: V3, parent: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(...at)
    if (turn) mesh.rotation.set(...turn)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
  const rod = (r: number, length: number, r2 = r) => new THREE.CylinderGeometry(r, r2, length, 48)
  const ball = (r: number) => new THREE.SphereGeometry(r, 32, 16)
  const ring = (r: number, tube: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 16, 80, arc)
  const turned = (profile: [number, number][]) =>
    new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 64)
  /** A tube through some points. */
  const bent = (points: V3[], r: number) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 48, r, 16)

  // --- Wall, floor, rug ----------------------------------------------------
  const paper = damask()
  paper.wrapS = paper.wrapT = THREE.RepeatWrapping
  paper.repeat.set(20, 9)
  add(new THREE.PlaneGeometry(36, 20), standard({ map: paper, roughness: 0.95 }), [0, 2, 0])
  add(new THREE.PlaneGeometry(36, 12), standard({ map: walnut('#3a2012'), roughness: 0.55 }), [0, FLOOR, 6], [-Math.PI / 2, 0, 0])
  add(new THREE.PlaneGeometry(13, 5.2), standard({ map: rug(), roughness: 1 }), [0, FLOOR + 0.02, 3.2], [-Math.PI / 2, 0, 0])
  add(box(36, 0.3, 0.1), darkWood, [0, FLOOR + 0.15, 0.05])

  // --- The shelf of sleeves ------------------------------------------------
  const ledge = SLEEVE.y - SLEEVE.size / 2
  add(box(10.5, 0.09, 0.56), wood, [0, ledge - 0.045, 0.28])
  add(rod(0.032, 10.5), brass, [0, ledge + 0.13, 0.55], [0, 0, Math.PI / 2])
  for (const x of [-5.25, -3.03, -1.01, 1.01, 3.03, 5.25]) {
    add(rod(0.022, 0.18), brass, [x, ledge + 0.05, 0.55])
    add(ball(0.05), brass, [x, ledge + 0.15, 0.55])
  }
  for (const x of [-4.6, 0, 4.6]) {
    add(ring(0.34, 0.03, Math.PI / 2), brass, [x, ledge - 0.43, 0.05], [0, -Math.PI / 2, 0])
    add(ring(0.12, 0.022), brass, [x, ledge - 0.3, 0.19], [0, Math.PI / 2, 0])
  }
  const sleeves = RECORDS.map((r, i) => {
    const x = (i - 2) * SLEEVE.gap
    const group = new THREE.Group()
    group.position.set(x, SLEEVE.y, SLEEVE.z)
    root.add(group)
    const face = standard({ map: cover(i), roughness: 0.55 })
    const edge = standard({ color: r.paper, roughness: 0.7 })
    add(box(SLEEVE.size, SLEEVE.size, 0.07), [edge, edge, edge, edge, face, edge] as unknown as THREE.Material, [0, 0, 0], undefined, group)
    // The record shows a little above its sleeve.
    add(new THREE.CircleGeometry(0.8, 72), standard({ map: vinyl(r.label), roughness: 0.3, transparent: true }), [0, 0.27, -0.06], undefined, group)
    return group
  })

  // --- Console -------------------------------------------------------------
  const depth = 2.3
  add(box(9.6, 1.5, depth), wood, [0, TOP - 0.75, depth / 2])
  add(box(9.85, 0.1, depth + 0.14), darkWood, [0, TOP - 0.05, depth / 2])
  add(box(9.66, 0.035, 0.035), brass, [0, TOP - 1.47, depth + 0.01])
  for (const x of [-3.55, -1.18, 1.18, 3.55]) {
    add(box(2.16, 1.18, 0.05), darkWood, [x, TOP - 0.76, depth + 0.02])
    add(ring(0.13, 0.024), brass, [x, TOP - 0.82, depth + 0.09])
    add(ball(0.055), brass, [x, TOP - 0.67, depth + 0.09])
  }
  for (const x of [-4.5, 4.5])
    for (const z of [0.3, depth - 0.2]) add(rod(0.11, TOP - 1.5 - FLOOR, 0.035), brass, [x, (TOP - 1.5 + FLOOR) / 2, z])

  // Lace hangs over the front, between the drawers and the player.
  const lace = standard({ map: doily(), transparent: true, alphaTest: 0.35, roughness: 1, side: THREE.DoubleSide })
  add(new THREE.PlaneGeometry(3.9, 1.2), lace, [0, TOP - 0.6, depth + 0.13])

  // --- Turntable -----------------------------------------------------------
  const deck = new THREE.Group()
  deck.position.set(0, TOP, 1.22)
  root.add(deck)
  for (const x of [-1.45, 1.45])
    for (const z of [-0.72, 0.72]) add(rod(0.11, 0.1), brass, [x, 0.05, z], undefined, deck)
  add(box(3.3, 0.3, 1.82), darkWood, [0, 0.25, 0], undefined, deck)
  add(box(3.34, 0.04, 1.86), brass, [0, 0.41, 0], undefined, deck)
  add(box(3.2, 0.05, 1.72), standard({ color: '#c9ccd0', metalness: 1, roughness: 0.38 }), [0, 0.44, 0], undefined, deck)
  add(rod(0.84, 0.09), chrome, [-0.4, 0.5, 0], undefined, deck)
  const disc = add(new THREE.CircleGeometry(0.8, 96), standard({ map: vinyl(RECORDS[1].label), roughness: 0.28, metalness: 0.25 }), [-0.4, 0.552, 0], [-Math.PI / 2, 0, 0], deck)
  add(rod(0.025, 0.14), chrome, [-0.4, 0.61, 0], undefined, deck)
  add(rod(0.17, 0.1), brass, [1.1, 0.52, -0.5], undefined, deck)
  add(rod(0.07, 0.24), chrome, [1.1, 0.64, -0.5], undefined, deck)
  add(bent([[1.12, 0.75, -0.62], [1.1, 0.76, -0.5], [1.02, 0.76, -0.05], [0.6, 0.72, 0.34], [0.24, 0.66, 0.44]], 0.028), chrome, [0, 0, 0], undefined, deck)
  add(rod(0.085, 0.14), brass, [1.13, 0.76, -0.69], [Math.PI / 2, 0, 0.15], deck)
  add(box(0.19, 0.08, 0.12), black, [0.2, 0.64, 0.45], [0, 0.7, 0], deck)
  for (const x of [0.95, 1.36]) add(rod(0.11, 0.09, 0.12), brass, [x, 0.5, 0.56], undefined, deck)

  // --- Brass lamp and candlesticks ----------------------------------------
  const lamp = new THREE.Group()
  lamp.position.set(-3.85, TOP, 1.05)
  root.add(lamp)
  add(turned([[0, 0], [0.42, 0], [0.4, 0.08], [0.12, 0.16], [0.07, 0.5], [0.13, 0.66], [0.05, 0.8], [0.045, 1.25], [0, 1.25]]), brass, [0, 0, 0], undefined, lamp)
  const shade = standard({ color: '#d9ae5f', metalness: 1, roughness: 0.2, side: THREE.DoubleSide })
  add(turned([[0.82, 0], [0.8, 0.14], [0.66, 0.38], [0.4, 0.55], [0.1, 0.62], [0, 0.63]]), shade, [0, 1.12, 0], undefined, lamp)
  add(ball(0.07), brass, [0, 1.79, 0], undefined, lamp)
  add(ball(0.2), new THREE.MeshBasicMaterial({ color: '#ffe3ac' }), [0, 1.17, 0], undefined, lamp).castShadow = false
  const glow = new THREE.PointLight('#ffb865', 7, 9, 1.8)
  glow.position.set(-3.85, TOP + 1.02, 1.25)
  root.add(glow)

  const silver = standard({ color: '#d5d7da', metalness: 1, roughness: 0.2 })
  const flame = new THREE.MeshBasicMaterial({ color: '#ffd27a' })
  for (const [x, z, s] of [[-2.55, 0.85, 1], [-2.15, 1.45, 0.72]]) {
    const stick = new THREE.Group()
    stick.position.set(x, TOP, z)
    stick.scale.setScalar(s)
    root.add(stick)
    add(turned([[0, 0], [0.25, 0], [0.22, 0.07], [0.07, 0.14], [0.05, 0.4], [0.11, 0.52], [0.04, 0.66], [0.05, 0.92], [0.13, 0.98], [0, 0.98]]), silver, [0, 0, 0], undefined, stick)
    add(rod(0.055, 0.5), standard({ color: '#efe4c8', roughness: 0.6 }), [0, 1.23, 0], undefined, stick)
    const lit = add(ball(0.045), flame, [0, 1.57, 0], undefined, stick)
    lit.scale.set(1, 2.1, 1)
    lit.castShadow = false
  }

  // --- Copper tray, glasses, vase ------------------------------------------
  add(turned([[0, 0], [0.6, 0], [0.68, 0.07], [0.66, 0.08], [0.58, 0.035], [0, 0.035]]), copper, [2.55, TOP, 1.4])
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  for (const x of [2.33, 2.77]) {
    add(turned([[0, 0], [0.09, 0], [0.11, 0.04], [0.08, 0.12], [0.065, 0.2], [0.11, 0.34]]), glass, [x, TOP + 0.05, 1.42])
    add(rod(0.075, 0.13, 0.06), standard({ color: '#8c2a12', roughness: 0.2 }), [x, TOP + 0.16, 1.42])
    add(ring(0.16, 0.014), brass, [x, TOP + 0.06, 1.42], [Math.PI / 2, 0, 0])
  }
  add(turned([[0, 0], [0.22, 0], [0.42, 0.28], [0.36, 0.6], [0.15, 0.82], [0.2, 0.98], [0, 0.98]]), brass, [3.75, TOP, 0.95])

  // --- Greenery ------------------------------------------------------------
  const random = seeded(8)
  const leaf = new THREE.Shape()
  leaf.moveTo(0, 0)
  leaf.bezierCurveTo(0.55, 0.15, 0.5, 0.75, 0, 1.15)
  leaf.bezierCurveTo(-0.5, 0.75, -0.55, 0.15, 0, 0)
  const blade = new THREE.ShapeGeometry(leaf, 12)
  const greens = ['#2f6b3c', '#3f8049', '#1f5231', '#5c8f45'].map((color) => standard({ color, roughness: 0.55, side: THREE.DoubleSide }))
  const sprig = (at: V3, size: number, tilt: number) =>
    add(blade, greens[Math.floor(random() * greens.length)], at, [(random() - 0.5) * 0.9, (random() - 0.5) * 1.1, tilt]).scale.setScalar(size)
  // Trailing from the vase.
  for (const reach of [-0.75, -0.2, 0.45, 0.8]) {
    const vine: V3[] = [[3.75, TOP + 0.95, 0.95], [3.75 + reach * 0.6, TOP + 1.35, 1.15], [3.75 + reach, TOP + 0.75, 1.9], [3.75 + reach * 1.2, TOP - 0.6 - random(), 2.5]]
    add(bent(vine, 0.012), greens[2], [0, 0, 0])
    const curve = new THREE.CatmullRomCurve3(vine.map((p) => new THREE.Vector3(...p)))
    for (let t = 0.1; t <= 1; t += 0.075) {
      const p = curve.getPoint(t)
      sprig([p.x, p.y, p.z + 0.02], 0.17 + random() * 0.09, Math.PI + (random() - 0.5) * 2.4)
    }
  }
  // Big leaves in brass pots on the floor.
  for (const x of [-6.35, 6.35]) {
    add(turned([[0, 0], [0.42, 0], [0.66, 1.0], [0.72, 1.06], [0.6, 1.08], [0, 1.0]]), x < 0 ? copper : brass, [x, FLOOR, 1.6])
    for (let i = 0; i < 26; i++) {
      const a = (random() - 0.5) * 2.3
      const h = 1.1 + random() * 2
      const tip: V3 = [x + Math.sin(a) * h * 0.55, FLOOR + 1 + Math.cos(a) * h, 1.3 + random() * 0.6]
      add(bent([[x, FLOOR + 1, 1.55], [(x + tip[0]) / 2, (FLOOR + 1 + tip[1]) / 2 + 0.25, 1.5], tip], 0.016), greens[2], [0, 0, 0])
      sprig(tip, 0.42 + random() * 0.3, -a * 1.3)
    }
  }

  // --- Gilt mirrors, little frames, sconces --------------------------------
  const mirror = standard({ map: mirrorGlass(), metalness: 0.65, roughness: 0.08 })
  for (const x of [-6.45, 6.45]) {
    const frame = new THREE.Group()
    frame.position.set(x, 1.95, 0.08)
    frame.scale.set(1, 1.35, 1)
    root.add(frame)
    add(new THREE.CircleGeometry(0.66, 64), mirror, [0, 0, 0], undefined, frame)
    add(ring(0.69, 0.07), brass, [0, 0, 0.03], undefined, frame)
    add(ring(0.82, 0.025), brass, [0, 0, 0.02], undefined, frame)
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2
      add(ball(i % 4 ? 0.035 : 0.065), brass, [Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.05], undefined, frame)
    }
    add(box(0.16, 0.5, 0.04), brass, [x, -0.28, 0.04])
    add(bent([[x, -0.4, 0.06], [x, -0.62, 0.35], [x, -0.42, 0.55], [x, -0.2, 0.55]], 0.028), brass, [0, 0, 0])
    add(turned([[0, 0], [0.09, 0.01], [0.17, 0.09], [0.14, 0.11], [0, 0.07]]), brass, [x, -0.22, 0.55])
    add(rod(0.04, 0.36), standard({ color: '#efe4c8', roughness: 0.6 }), [x, 0.06, 0.55])
    const lit = add(ball(0.04), flame, [x, 0.31, 0.55])
    lit.scale.set(1, 2.1, 1)
    lit.castShadow = false
    const warm = new THREE.PointLight('#ffb457', 2.2, 4.5, 1.8)
    warm.position.set(x, 0.3, 0.8)
    root.add(warm)
  }
  const tints = ['#c7693f', '#e2c38a', '#31536b', '#8d2f41', '#d7a6a0', '#56764b']
  const frames: [number, number, number, number][] = [[-4.3, 3.55, 0.82, 0.98], [-2.9, 3.38, 1.1, 0.7], [-1.35, 3.6, 0.7, 0.9], [1.3, 3.42, 1.05, 0.78], [2.85, 3.62, 0.72, 0.94], [4.3, 3.45, 0.95, 0.72], [0, 3.66, 0.9, 0.9]]
  frames.forEach(([x, y, w, h], i) => {
    y -= 0.12
    add(box(w + 0.14, h + 0.14, 0.07), i % 3 === 1 ? darkWood : brass, [x, y, 0.05])
    add(box(w, h, 0.02), standard({ color: '#eee2c6', roughness: 0.9 }), [x, y, 0.09])
    add(new THREE.CircleGeometry(Math.min(w, h) * 0.3, 40), standard({ color: tints[i % 6], roughness: 0.8 }), [x, y - h * 0.04, 0.102])
    add(box(w * 0.66, h * 0.12, 0.004), standard({ color: tints[(i + 2) % 6], roughness: 0.8 }), [x, y - h * 0.26, 0.104])
  })

  return { root, sleeves, disc }
}
