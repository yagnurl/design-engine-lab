import { useEffect, useRef } from 'react'
import { type WiperScene, mountWiper } from './scene'
import './wiper.css'

export default function Wiper() {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<WiperScene>(null)

  useEffect(() => {
    scene.current = mountWiper(host.current!)
    return () => scene.current?.dispose()
  }, [])

  return (
    <div className="wiper-piece">
      <div ref={host} className="wiper-view" />
      <div className="wiper-controls">
        <button type="button" onClick={() => scene.current?.restart()}>
          Bildirimleri geri getir
        </button>
      </div>
    </div>
  )
}
