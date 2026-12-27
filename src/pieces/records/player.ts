import * as THREE from 'three'
import { RECORDS, contactShadow, cover, vinyl, walnut } from './textures'

export const SLEEVE = { size: 1.72, gap: 1.98, y: 1.05, z: 0.1 }
export const DECK = new THREE.Vector3(0, -2.35, 1.2)
/** Where a record rests on the platter. */
export const PLATTER = new THREE.Vector3(DECK.x - 0.4, DECK.y + 0.56, DECK.z)

type V3 = [number, number, number]

const standard = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)

/** The five sleeves, their records and the turntable. Nothing else. */
export function createPlayer() {
  const root = new THREE.Group()
  const brass = standard({ color: '#c9a15a', metalness: 1, roughness: 0.3 })
  const chrome = standard({ color: '#dcdde0', metalness: 1, roughness: 0.18 })
  const black = standard({ color: '#17130f', roughness: 0.5 })
  const teak = standard({ map: walnut('#8a5430'), roughness: 0.42 })
  const cream = standard({ color: '#ece2ca', roughness: 0.3 })

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], at: V3, turn?: V3, parent: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(...at)
    if (turn) mesh.rotation.set(...turn)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const rod = (r: number, length: number, r2 = r) => new THREE.CylinderGeometry(r, r2, length, 48)

  // Shadows only, so the page itself is the wall and the table.
  const shade = new THREE.ShadowMaterial({ opacity: 0.16 })
  // The wall ends where the turntable stands, so its shadow does not spill below it.
  add(new THREE.PlaneGeometry(30, 12), shade, [0, DECK.y + 6, 0]).castShadow = false
  // A soft patch under the turntable, so it rests on something without drawing a table.
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), new THREE.MeshBasicMaterial({ map: contactShadow(), transparent: true, depthWrite: false }))
  contact.position.set(DECK.x, DECK.y, DECK.z)
  contact.rotation.x = -Math.PI / 2
  root.add(contact)

  const sleeves = RECORDS.map((r, i) => {
    const x = (i - 2) * SLEEVE.gap
    const face = standard({ map: cover(i), roughness: 0.6 })
    const edge = standard({ color: r.paper, roughness: 0.7 })
    const sleeve = add(new THREE.BoxGeometry(SLEEVE.size, SLEEVE.size, 0.07), [edge, edge, edge, edge, face, edge], [x, SLEEVE.y, SLEEVE.z])

    const record = add(new THREE.CircleGeometry(0.8, 96), standard({ map: vinyl(r.label), roughness: 0.34, metalness: 0.08, side: THREE.DoubleSide }), [0, 0, 0])
    /** Where it waits: tucked in the sleeve, showing a little above it. */
    const home = new THREE.Vector3(x, SLEEVE.y + 0.27, SLEEVE.z - 0.055)
    record.position.copy(home)
    return { sleeve, record, home }
  })

  const deck = new THREE.Group()
  deck.position.copy(DECK)
  root.add(deck)
  for (const x of [-1.45, 1.45])
    for (const z of [-0.72, 0.72]) add(rod(0.11, 0.1, 0.09), brass, [x, 0.05, z], undefined, deck)
  add(new THREE.BoxGeometry(3.3, 0.3, 1.82), teak, [0, 0.25, 0], undefined, deck)
  add(new THREE.BoxGeometry(3.16, 0.06, 1.68), cream, [0, 0.42, 0], undefined, deck)
  add(rod(0.84, 0.1), chrome, [-0.4, 0.49, 0], undefined, deck)
  add(rod(0.025, 0.16), chrome, [-0.4, 0.61, 0], undefined, deck)
  add(rod(0.19, 0.12), black, [1.1, 0.5, -0.5], undefined, deck)
  for (const x of [0.95, 1.36]) add(rod(0.11, 0.11), brass, [x, 0.5, 0.56], undefined, deck)

  // The tonearm turns about its post.
  const arm = new THREE.Group()
  arm.position.set(1.1, 0, -0.5)
  deck.add(arm)
  const path = new THREE.CatmullRomCurve3(
    [[0.02, 0.76, -0.12], [0, 0.77, 0], [-0.08, 0.77, 0.45], [-0.5, 0.73, 0.84], [-0.86, 0.67, 0.94]].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  )
  add(rod(0.07, 0.24), chrome, [0, 0.65, 0], undefined, arm)
  add(new THREE.TubeGeometry(path, 48, 0.028, 16), chrome, [0, 0, 0], undefined, arm)
  add(rod(0.09, 0.16), brass, [0.03, 0.77, -0.19], [Math.PI / 2, 0, 0.15], arm)
  add(new THREE.BoxGeometry(0.19, 0.08, 0.12), black, [-0.9, 0.65, 0.95], [0, 0.7, 0], arm)

  return { root, sleeves, deck, arm }
}
