import { useEffect, useRef, useState } from 'react'
import { televisionCover } from './motifs/televizyon'
import { type LaceScene, mountLace } from './scene'
import './lace.css'

export default function Lace({ motif = televisionCover }) {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<LaceScene>(null)
  const [covered, setCovered] = useState(false)
  const [full, setFull] = useState(false)

  useEffect(() => {
    scene.current = mountLace(host.current!, motif, setCovered)
    return () => scene.current?.dispose()
  }, [motif])

  useEffect(() => {
    scene.current?.setFullscreen(full)
    if (!full) return
    const leave = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false)
    window.addEventListener('keydown', leave)
    return () => window.removeEventListener('keydown', leave)
  }, [full, motif])

  return (
    <div className="lace" data-full={full}>
      <div ref={host} className="lace-view" />
      <div className="lace-controls">
        <button type="button" onClick={() => scene.current?.toggle()}>
          {covered ? 'Danteli kaldır' : 'Danteli ört'}
        </button>
        <button type="button" onClick={() => setFull(!full)}>
          {full ? 'Masaya dön' : 'Tam ekran'}
        </button>
      </div>
    </div>
  )
}
