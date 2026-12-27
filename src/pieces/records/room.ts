import * as THREE from 'three'
import { seeded } from '../../lab/motion'
import { RECORDS, brushed, concrete, cover, vinyl, walnut } from './textures'

export const FLOOR = -3.9
export const TOP = -1.62 // top of the console
export const SLEEVE = { size: 1.72, gap: 2.02, y: 1.62, z: 0.3 }

type V3 = [number, number, number]

const standard = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)

export function createRoom() {
  const root = new THREE.Group()
  const steel = standard({ map: brushed(), metalness: 1, roughness: 0.34 })
  const chrome = standard({ color: '#d9dcdf', metalness: 1, roughness: 0.16 })
  const iron = standard({ color: '#232427', metalness: 0.85, roughness: 0.46 })
  const black = standard({ color: '#101012', roughness: 0.55 })
  const timber = standard({ map: walnut('#7a5334'), roughness: 0.62 })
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
  /** A tube through some points. */
  const bent = (points: V3[], r: number) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 48, r, 16)

  // --- Wall and floor ------------------------------------------------------
  add(new THREE.PlaneGeometry(28, 16), standard({ map: concrete(), roughness: 0.93 }), [0, 1.2, 0])
  const screed = concrete()
  add(new THREE.PlaneGeometry(28, 12), standard({ map: screed, color: '#77767a', roughness: 0.5, metalness: 0.15 }), [0, FLOOR, 6], [-Math.PI / 2, 0, 0])

  /** A length of black pipe, with a collar where it meets something. */
  const pipe = (from: V3, to: V3, r = 0.06) => {
    const a = new THREE.Vector3(...from)
    const b = new THREE.Vector3(...to)
    const mesh = add(rod(r, a.distanceTo(b)), iron, a.clone().add(b).multiplyScalar(0.5).toArray() as V3)
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
    add(ball(r * 1.45), iron, from)
    add(ball(r * 1.45), iron, to)
  }

  // --- The shelf of sleeves: a raw plank on pipe brackets ------------------
  const ledge = SLEEVE.y - SLEEVE.size / 2
  add(box(10.7, 0.16, 0.62), timber, [0, ledge - 0.08, 0.34])
  add(box(10.7, 0.05, 0.03), iron, [0, ledge + 0.025, 0.66])
  for (const x of [-4.6, 0, 4.6]) {
    add(rod(0.16, 0.04), iron, [x, ledge - 0.72, 0.03], [Math.PI / 2, 0, 0])
    pipe([x, ledge - 0.72, 0.05], [x, ledge - 0.72, 0.22])
    pipe([x, ledge - 0.72, 0.22], [x, ledge - 0.2, 0.5])
    add(rod(0.15, 0.04), iron, [x, ledge - 0.18, 0.5])
  }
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

  // --- Console: a plank top on a welded steel frame ------------------------
  const depth = 2.3
  add(box(9.6, 0.2, depth), timber, [0, TOP - 0.1, depth / 2])
  add(box(9.3, 0.12, depth - 0.3), timber, [0, TOP - 1.55, depth / 2])
  for (const x of [-4.55, -1.55, 1.55, 4.55])
    for (const z of [0.2, depth - 0.12]) {
      add(box(0.11, TOP - 0.2 - FLOOR, 0.11), iron, [x, (TOP - 0.2 + FLOOR) / 2, z])
      add(rod(0.11, 0.06), iron, [x, FLOOR + 0.03, z])
    }
  for (const y of [TOP - 0.25, TOP - 1.65]) add(box(9.2, 0.09, 0.09), iron, [0, y, depth - 0.12])
  for (let x = -4.4; x <= 4.4; x += 0.55) add(ball(0.028), steel, [x, TOP - 0.25, depth - 0.06])
  // A row of spare records standing on the lower shelf, and a steel crate.
  const random = seeded(8)
  let at = -4.3
  while (at < -1.9) {
    const w = 0.05 + random() * 0.05
    const tone = ['#2b2c2f', '#c9c2b2', '#6e6a62', '#8a4a2a', '#3c4652'][Math.floor(random() * 5)]
    add(box(w, 1.05, 1.1), standard({ color: tone, roughness: 0.8 }), [at, TOP - 0.97, depth - 0.85], [0, 0, at > -2.3 ? 0.14 : 0])
    at += w + 0.012
  }
  add(box(2.1, 0.95, 1.2), standard({ color: '#3b3d40', metalness: 0.8, roughness: 0.5 }), [2.95, TOP - 1.02, depth - 0.85])
  for (let k = 0; k < 5; k++) add(box(1.9, 0.045, 0.02), iron, [2.95, TOP - 0.7 - k * 0.16, depth - 0.23])

  // --- Turntable: machined aluminium ---------------------------------------
  const deck = new THREE.Group()
  deck.position.set(0, TOP, 1.22)
  root.add(deck)
  for (const x of [-1.45, 1.45])
    for (const z of [-0.72, 0.72]) add(rod(0.14, 0.12, 0.17), iron, [x, 0.06, z], undefined, deck)
  add(box(3.3, 0.24, 1.82), steel, [0, 0.24, 0], undefined, deck)
  add(box(3.3, 0.07, 1.82), black, [0, 0.395, 0], undefined, deck)
  add(rod(0.84, 0.11), chrome, [-0.4, 0.48, 0], undefined, deck)
  const disc = add(new THREE.CircleGeometry(0.8, 96), standard({ map: vinyl(RECORDS[0].label), roughness: 0.28, metalness: 0.25 }), [-0.4, 0.542, 0], [-Math.PI / 2, 0, 0], deck)
  add(rod(0.025, 0.14), chrome, [-0.4, 0.6, 0], undefined, deck)
  add(rod(0.19, 0.12), iron, [1.1, 0.49, -0.5], undefined, deck)
  add(rod(0.07, 0.24), chrome, [1.1, 0.64, -0.5], undefined, deck)
  add(bent([[1.12, 0.75, -0.62], [1.1, 0.76, -0.5], [1.02, 0.76, -0.05], [0.6, 0.72, 0.34], [0.24, 0.66, 0.44]], 0.028), chrome, [0, 0, 0], undefined, deck)
  add(rod(0.09, 0.16), steel, [1.13, 0.76, -0.69], [Math.PI / 2, 0, 0.15], deck)
  add(box(0.19, 0.08, 0.12), black, [0.2, 0.64, 0.45], [0, 0.7, 0], deck)
  for (const x of [0.95, 1.36]) add(rod(0.11, 0.11), chrome, [x, 0.48, 0.56], undefined, deck)
  add(ball(0.03), new THREE.MeshBasicMaterial({ color: '#ff6a2a' }), [-1.45, 0.44, 0.74], undefined, deck)

  // --- Speakers ------------------------------------------------------------
  for (const x of [-3.55, 3.55]) {
    add(box(1.25, 1.75, 1.0), iron, [x, TOP + 0.875, 0.9])
    add(box(1.13, 1.63, 0.02), black, [x, TOP + 0.875, 1.41])
    for (const [y, r] of [[0.6, 0.42], [1.33, 0.19]]) {
      add(ring(r, 0.035), steel, [x, TOP + y, 1.43])
      add(new THREE.CircleGeometry(r, 48), standard({ color: '#1a1b1e', roughness: 0.4 }), [x, TOP + y, 1.425])
      add(new THREE.SphereGeometry(r * 0.32, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), chrome, [x, TOP + y, 1.42], [Math.PI / 2, 0, 0])
    }
    for (const dx of [-0.52, 0.52]) for (const y of [0.1, 1.65]) add(ball(0.03), steel, [x + dx, TOP + y, 1.42])
  }

  // --- Caged lamps on conduit ----------------------------------------------
  const filament = new THREE.MeshBasicMaterial({ color: '#ffc47a' })
  for (const x of [-6.2, 6.2]) {
    const y = 2.1
    add(box(0.34, 0.42, 0.12), iron, [x, y + 0.55, 0.07])
    pipe([x, y + 0.55, 0.12], [x, y + 0.55, 0.62], 0.045)
    pipe([x, y + 0.55, 0.62], [x, y + 0.3, 0.62], 0.045)
    add(rod(0.13, 0.22, 0.13), steel, [x, y + 0.14, 0.62])
    const bulb = add(ball(0.17), filament, [x, y - 0.17, 0.62])
    bulb.scale.set(1, 1.25, 1)
    bulb.castShadow = false
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI
      const cage = add(ring(0.3, 0.012), iron, [x, y - 0.17, 0.62], [0, a, 0])
      cage.scale.set(1, 1.2, 1)
      cage.castShadow = false
    }
    add(ring(0.3, 0.014), iron, [x, y - 0.17, 0.62], [Math.PI / 2, 0, 0]).castShadow = false
    const warm = new THREE.PointLight('#ffaa55', 9, 8, 1.8)
    warm.position.set(x, y - 0.2, 0.9)
    root.add(warm)
    // Surface conduit running up out of sight.
    pipe([x, y + 0.75, 0.07], [x, 7, 0.07], 0.035)
    pipe([x, y + 0.34, 0.07], [x, FLOOR, 0.07], 0.035)
  }

  return { root, sleeves, disc }
}
