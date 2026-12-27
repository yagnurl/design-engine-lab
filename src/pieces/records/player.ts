import * as THREE from 'three'
import { RECORDS, contactShadow, cover, steel, vinyl } from './textures'

export const SLEEVE = { size: 1.72, y: 0.35 }
export const DECK = new THREE.Vector3(0, -1.9, 2)
/** Where a record rests on the platter. */
export const PLATTER = new THREE.Vector3(DECK.x - 0.4, DECK.y + 0.56, DECK.z)
/** The carousel behind the turntable: an ellipse whose nearest point is straight back from it. */
const RING = { x: 3.5, z: 2.3 }

type V3 = [number, number, number]

const standard = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)

/** The five sleeves, their records and the turntable. Nothing else. */
export function createPlayer() {
  const root = new THREE.Group()
  // One tone: the same steel, brushed, polished or darkened.
  const metal = (color: string, roughness: number, map?: THREE.Texture) => standard({ color, map, metalness: 0.85, roughness })
  const chrome = metal('#e4e6e9', 0.18)
  const dark = metal('#5d6167', 0.34)
  const satin = metal('#c9ccd0', 0.34)
  const brushed = metal('#ffffff', 0.4, steel())
  const plate = metal('#ffffff', 0.42, steel('#d0d3d6'))

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], at: V3, turn?: V3, parent: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(...at)
    if (turn) mesh.rotation.set(...turn)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const rod = (r: number, length: number, r2 = r) => new THREE.CylinderGeometry(r, r2, length, 48)

  // A soft patch under each thing, so it rests on something without drawing a table.
  const patch = new THREE.MeshBasicMaterial({ map: contactShadow(), transparent: true, depthWrite: false })
  const shadow = (w: number, h: number, at: V3, parent: THREE.Object3D) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), patch)
    mesh.position.set(...at)
    mesh.rotation.x = -Math.PI / 2
    parent.add(mesh)
  }
  shadow(5, 3, [DECK.x, DECK.y, DECK.z], root)

  const sleeves = RECORDS.map((_, i) => {
    const art = cover(i)
    const face = standard({ map: art, bumpMap: art, bumpScale: 1.5, metalness: 0.7, roughness: 0.42 })
    const edge = satin
    const holder = new THREE.Group()
    root.add(holder)
    const plate = add(new THREE.BoxGeometry(SLEEVE.size, SLEEVE.size, 0.07), [edge, edge, edge, edge, face, edge], [0, 0, 0], undefined, holder)
    shadow(2.5, 1, [0, -SLEEVE.size / 2 - 0.12, 0], holder)

    const record = add(new THREE.CircleGeometry(0.8, 96), standard({ map: vinyl(i), roughness: 0.3, metalness: 0.75, side: THREE.DoubleSide }), [0, 0, 0])
    return { holder, plate, record }
  })

  /** Turns the carousel so that sleeve `at` (which may lie between two) is in front. */
  const arrange = (at: number) =>
    sleeves.forEach(({ holder }, i) => {
      const a = ((i - at) * Math.PI * 2) / sleeves.length
      holder.position.set(Math.sin(a) * RING.x, SLEEVE.y, (Math.cos(a) - 1) * RING.z)
      holder.rotation.y = Math.sin(a) * 0.45
      holder.updateMatrixWorld()
    })

  /** Where record `i` waits: tucked in its sleeve, showing a little above it. */
  const home = (i: number, out: THREE.Vector3) => sleeves[i].holder.localToWorld(out.set(0, 0.27, -0.055))

  const deck = new THREE.Group()
  deck.position.copy(DECK)
  root.add(deck)
  for (const x of [-1.45, 1.45])
    for (const z of [-0.72, 0.72]) add(rod(0.11, 0.1, 0.09), satin, [x, 0.05, z], undefined, deck)
  add(new THREE.BoxGeometry(3.3, 0.3, 1.82), brushed, [0, 0.25, 0], undefined, deck)
  add(new THREE.BoxGeometry(3.16, 0.06, 1.68), plate, [0, 0.42, 0], undefined, deck)
  add(rod(0.84, 0.1), chrome, [-0.4, 0.49, 0], undefined, deck)
  add(rod(0.025, 0.16), chrome, [-0.4, 0.61, 0], undefined, deck)
  add(rod(0.19, 0.12), dark, [1.1, 0.5, -0.5], undefined, deck)
  for (const x of [0.95, 1.36]) add(rod(0.11, 0.11), chrome, [x, 0.5, 0.56], undefined, deck)

  // The tonearm turns about its post.
  const arm = new THREE.Group()
  arm.position.set(1.1, 0, -0.5)
  deck.add(arm)
  const path = new THREE.CatmullRomCurve3(
    [[0.02, 0.76, -0.12], [0, 0.77, 0], [-0.08, 0.77, 0.45], [-0.5, 0.73, 0.84], [-0.86, 0.67, 0.94]].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  )
  add(rod(0.07, 0.24), chrome, [0, 0.65, 0], undefined, arm)
  add(new THREE.TubeGeometry(path, 48, 0.028, 16), chrome, [0, 0, 0], undefined, arm)
  add(rod(0.09, 0.16), dark, [0.03, 0.77, -0.19], [Math.PI / 2, 0, 0.15], arm)
  add(new THREE.BoxGeometry(0.19, 0.08, 0.12), dark, [-0.9, 0.65, 0.95], [0, 0.7, 0], arm)

  return { root, sleeves, deck, arm, arrange, home }
}
