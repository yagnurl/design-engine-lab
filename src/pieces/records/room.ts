import * as THREE from 'three'
import { seeded } from '../../lab/motion'
import { RECORDS, cover, plaster, vinyl, walnut, weave } from './textures'

export const FLOOR = -3.9
export const TOP = -1.62 // top of the console
export const SLEEVE = { size: 1.72, gap: 2.02, y: 1.62, z: 0.3 }

type V3 = [number, number, number]

const standard = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)

export function createRoom() {
  const root = new THREE.Group()
  const brass = standard({ color: '#c9a15a', metalness: 1, roughness: 0.3 })
  const chrome = standard({ color: '#dcdde0', metalness: 1, roughness: 0.18 })
  const black = standard({ color: '#17130f', roughness: 0.5 })
  const teak = standard({ map: walnut('#8a5430'), roughness: 0.46 })
  const deepTeak = standard({ map: walnut('#5e361d'), roughness: 0.4 })
  const enamel = (color: string) => standard({ color, roughness: 0.28 })
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, at: V3, turn?: V3, parent: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(...at)
    if (turn) mesh.rotation.set(...turn)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
  const turned = (profile: [number, number][]) =>
    new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 64)
  const rod = (r: number, length: number, r2 = r) => new THREE.CylinderGeometry(r, r2, length, 48)
  const ball = (r: number) => new THREE.SphereGeometry(r, 32, 16)
  const ring = (r: number, tube: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 16, 80, arc)
  /** A tube through some points. */
  const bent = (points: V3[], r: number) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 48, r, 16)

  // --- Wall, floor, rug ----------------------------------------------------
  add(new THREE.PlaneGeometry(28, 16), standard({ map: plaster(), roughness: 0.95 }), [0, 1.2, 0])
  add(new THREE.PlaneGeometry(28, 12), standard({ map: walnut('#9a6a40'), roughness: 0.5 }), [0, FLOOR, 6], [-Math.PI / 2, 0, 0])
  add(box(28, 0.22, 0.08), deepTeak, [0, FLOOR + 0.11, 0.04])
  for (const [r, color] of [[5.4, '#c58a2c'], [4.7, '#e4d3ad'], [4.35, '#a9512f'], [3.4, '#e4d3ad']] as const) {
    const rug = add(new THREE.CircleGeometry(r, 96), standard({ color, roughness: 1 }), [0, FLOOR + 0.006 + (5.4 - r) * 0.004, 2.4], [-Math.PI / 2, 0, 0])
    rug.scale.set(1.15, 0.62, 1)
  }
  // Teak slats close the wall in from both sides.
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++) add(box(0.2, 14, 0.14), i % 2 ? teak : deepTeak, [side * (6.05 + i * 0.34), 2.5, 0.07])

  // --- A sunburst clock ----------------------------------------------------
  const clock: V3 = [0, 3.42, 0.12]
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    const long = i % 2 === 0
    const reach = long ? 0.86 : 0.66
    add(rod(0.012, reach - 0.36), brass, [clock[0] + Math.cos(a) * (0.36 + (reach - 0.36) / 2), clock[1] + Math.sin(a) * (0.36 + (reach - 0.36) / 2), 0.08], [0, 0, a - Math.PI / 2])
    add(long ? ball(0.055) : ball(0.035), long ? deepTeak : brass, [clock[0] + Math.cos(a) * reach, clock[1] + Math.sin(a) * reach, 0.08])
  }
  add(rod(0.38, 0.1), brass, clock, [Math.PI / 2, 0, 0])
  add(rod(0.33, 0.11), enamel('#f1e8d2'), clock, [Math.PI / 2, 0, 0])
  add(box(0.03, 0.22, 0.01), black, [clock[0] - 0.06, clock[1] + 0.08, 0.19], [0, 0, 0.65])
  add(box(0.022, 0.29, 0.01), black, [clock[0] + 0.11, clock[1] + 0.05, 0.2], [0, 0, -1.15])
  add(ball(0.035), brass, [clock[0], clock[1], 0.2])

  // --- The shelf of sleeves ------------------------------------------------
  const ledge = SLEEVE.y - SLEEVE.size / 2
  add(box(10.5, 0.14, 0.58), teak, [0, ledge - 0.07, 0.3])
  add(box(10.5, 0.11, 0.05), deepTeak, [0, ledge + 0.015, 0.6])
  const sleeves = RECORDS.map((r, i) => {
    const x = (i - 2) * SLEEVE.gap
    const group = new THREE.Group()
    group.position.set(x, SLEEVE.y, SLEEVE.z)
    root.add(group)
    const face = standard({ map: cover(i), roughness: 0.6 })
    const edge = standard({ color: r.paper, roughness: 0.7 })
    add(box(SLEEVE.size, SLEEVE.size, 0.07), [edge, edge, edge, edge, face, edge] as unknown as THREE.Material, [0, 0, 0], undefined, group)
    add(new THREE.CircleGeometry(0.8, 72), standard({ map: vinyl(r.label), roughness: 0.3, transparent: true }), [0, 0.27, -0.06], undefined, group)
    return group
  })

  // --- Sideboard -----------------------------------------------------------
  const depth = 2.2
  const base = TOP - 1.35
  add(box(9.6, 1.25, depth), teak, [0, TOP - 0.72, depth / 2])
  add(box(9.78, 0.1, depth + 0.1), teak, [0, TOP - 0.05, depth / 2])
  add(box(9.3, 1.05, 0.02), black, [0, TOP - 0.72, depth + 0.005])
  // Two slatted doors, and drawers between them.
  for (const side of [-1, 1])
    for (let i = 0; i < 17; i++) add(box(0.11, 1.03, 0.07), teak, [side * (1.72 + i * 0.172), TOP - 0.72, depth + 0.04])
  for (const [k, y] of [-0.37, -0.72, -1.07].entries()) {
    add(box(3.1, 0.33, 0.07), k === 1 ? deepTeak : teak, [0, TOP + y, depth + 0.04])
    add(box(0.55, 0.035, 0.06), brass, [0, TOP + y + 0.07, depth + 0.1])
  }
  for (const x of [-4.35, 4.35])
    for (const z of [0.3, depth - 0.25]) {
      add(rod(0.12, base - FLOOR, 0.045), deepTeak, [x + Math.sign(x) * 0.09, (base + FLOOR) / 2, z], [0, 0, Math.sign(x) * 0.11])
      add(rod(0.05, 0.2, 0.042), brass, [x + Math.sign(x) * 0.18, FLOOR + 0.1, z], [0, 0, Math.sign(x) * 0.11])
    }

  // --- Turntable -----------------------------------------------------------
  const deck = new THREE.Group()
  deck.position.set(0, TOP, 1.18)
  root.add(deck)
  for (const x of [-1.45, 1.45])
    for (const z of [-0.72, 0.72]) add(rod(0.11, 0.1, 0.09), brass, [x, 0.05, z], undefined, deck)
  add(box(3.3, 0.3, 1.82), deepTeak, [0, 0.25, 0], undefined, deck)
  add(box(3.16, 0.06, 1.68), enamel('#ece2ca'), [0, 0.42, 0], undefined, deck)
  add(rod(0.84, 0.1), chrome, [-0.4, 0.49, 0], undefined, deck)
  const disc = add(new THREE.CircleGeometry(0.8, 96), standard({ map: vinyl(RECORDS[1].label), roughness: 0.28, metalness: 0.25 }), [-0.4, 0.546, 0], [-Math.PI / 2, 0, 0], deck)
  add(rod(0.025, 0.14), chrome, [-0.4, 0.6, 0], undefined, deck)
  add(rod(0.19, 0.12), black, [1.1, 0.5, -0.5], undefined, deck)
  add(rod(0.07, 0.24), chrome, [1.1, 0.64, -0.5], undefined, deck)
  add(bent([[1.12, 0.75, -0.62], [1.1, 0.76, -0.5], [1.02, 0.76, -0.05], [0.6, 0.72, 0.34], [0.24, 0.66, 0.44]], 0.028), chrome, [0, 0, 0], undefined, deck)
  add(rod(0.09, 0.16), brass, [1.13, 0.76, -0.69], [Math.PI / 2, 0, 0.15], deck)
  add(box(0.19, 0.08, 0.12), black, [0.2, 0.64, 0.45], [0, 0.7, 0], deck)
  for (const x of [0.95, 1.36]) add(rod(0.11, 0.11), brass, [x, 0.5, 0.56], undefined, deck)

  // --- A pair of teak speakers ---------------------------------------------
  const cloth = standard({ map: weave(), roughness: 1 })
  for (const x of [-2.55, 2.55]) {
    add(box(1.1, 1.3, 0.85), teak, [x, TOP + 0.74, 0.85])
    add(box(0.92, 1.12, 0.02), cloth, [x, TOP + 0.74, 1.285])
    add(ring(0.1, 0.016), brass, [x, TOP + 0.34, 1.3])
    for (const dx of [-0.38, 0.38]) add(rod(0.05, 0.09, 0.03), brass, [x + dx, TOP + 0.045, 1.05])
  }

  // --- Lamp and ceramics ---------------------------------------------------
  const orange = enamel('#c4582c')
  const lx = -4.05
  add(turned([[0, 0], [0.42, 0], [0.4, 0.07], [0.14, 0.2], [0.09, 0.62], [0.12, 0.95], [0, 0.95]]), orange, [lx, TOP, 1.05])
  const shade = enamel('#c4582c')
  shade.side = THREE.DoubleSide
  add(turned([[0.74, 0], [0.72, 0.2], [0.58, 0.44], [0.34, 0.6], [0, 0.66]]), shade, [lx, TOP + 0.9, 1.05])
  add(ball(0.2), new THREE.MeshBasicMaterial({ color: '#ffe7bd' }), [lx, TOP + 0.96, 1.05]).castShadow = false
  const glow = new THREE.PointLight('#ffbc70', 5, 7, 1.8)
  glow.position.set(lx, TOP + 0.85, 1.3)
  root.add(glow)
  add(turned([[0, 0], [0.2, 0], [0.34, 0.3], [0.27, 0.62], [0.08, 0.86], [0.08, 1.12], [0.12, 1.16], [0, 1.16]]), enamel('#d39a2c'), [3.78, TOP, 1.0])
  add(turned([[0, 0], [0.22, 0], [0.33, 0.16], [0.3, 0.4], [0.13, 0.52], [0.16, 0.6], [0, 0.6]]), enamel('#2f5d62'), [4.4, TOP, 1.35])

  // --- A big leafed plant on a stand ---------------------------------------
  const random = seeded(8)
  const leaf = new THREE.Shape()
  leaf.moveTo(0, 0)
  leaf.bezierCurveTo(0.75, -0.05, 0.85, 0.85, 0, 1.2)
  leaf.bezierCurveTo(-0.85, 0.85, -0.75, -0.05, 0, 0)
  for (const side of [-1, 1])
    for (const y of [0.35, 0.62]) {
      const slit = new THREE.Path()
      slit.ellipse(side * 0.33, y, 0.2, 0.038, 0, Math.PI * 2, false, side * 0.35)
      leaf.holes.push(slit)
    }
  const blade = new THREE.ShapeGeometry(leaf, 16)
  const greens = ['#3d6440', '#4f7a48', '#2c4d33'].map((color) => standard({ color, roughness: 0.5, side: THREE.DoubleSide }))
  const px = 6.25
  const soil = FLOOR + 1.45
  add(turned([[0, 0], [0.45, 0], [0.62, 0.2], [0.66, 0.95], [0.6, 0.98], [0, 0.9]]), enamel('#efe6d2'), [px, FLOOR + 0.55, 1.5])
  for (const dx of [-0.42, 0.42]) add(rod(0.05, 0.75, 0.03), deepTeak, [px + dx, FLOOR + 0.36, 1.75], [0, 0, dx * 0.3])
  for (let i = 0; i < 13; i++) {
    const a = ((i / 12) * 2 - 1) * 1.15 + (random() - 0.5) * 0.3
    const h = 1.1 + random() * 1.9
    const tip: V3 = [px + Math.sin(a) * h * 0.55 - 0.15, soil + Math.cos(a) * h, 1.2 + random() * 0.8]
    add(bent([[px, soil, 1.5], [(px + tip[0]) / 2, (soil + tip[1]) / 2 + 0.3, 1.4], tip], 0.022), greens[2], [0, 0, 0])
    const l = add(blade, greens[i % 3], tip, [(random() - 0.5) * 0.7, (random() - 0.5) * 0.7, -a * 1.5 + (random() - 0.5) * 0.4])
    l.scale.setScalar(0.5 + random() * 0.28)
  }

  return { root, sleeves, disc }
}
