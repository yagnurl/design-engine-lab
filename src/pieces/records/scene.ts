import * as THREE from 'three'
import { runLoop } from '../../lab/motion'
import { type View, createStudio } from '../../lab/studio'
import { createRoom } from './room'

export function mountRecords(host: HTMLElement) {
  let drawn = false
  const studio = createStudio(host, () => (drawn = false))
  const { root } = createRoom()
  studio.scene.add(root)
  studio.scene.environmentIntensity = 0.6

  studio.scene.add(new THREE.HemisphereLight('#ffe9c8', '#1a1410', 0.55))
  studio.key.color.set('#ffe2bd')
  studio.key.intensity = 2.1
  studio.key.position.set(-5, 7, 11)
  studio.key.shadow.radius = 4
  studio.key.shadow.blurSamples = 16
  studio.key.shadow.normalBias = 0.02
  Object.assign(studio.key.shadow.camera, { left: -10, right: 10, top: 8, bottom: -8, near: 1, far: 34 })

  const elevation = 0.17
  const view: View = {
    target: new THREE.Vector3(0, 0.22, 0.6),
    from: new THREE.Vector3(0, Math.sin(elevation), Math.cos(elevation)),
    width: 14.2,
    height: 8.5,
    fit: 'contain',
  }

  const stop = runLoop(
    () => {},
    () => {
      if (drawn) return
      drawn = true
      studio.look(view, view, 0)
      studio.render()
    },
  )

  return {
    dispose() {
      stop()
      studio.dispose()
    },
  }
}
