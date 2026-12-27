import { useEffect, useRef } from 'react'
import { mountRecords } from './scene'
import './records.css'

export default function Records() {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let scene: ReturnType<typeof mountRecords> | undefined
    let gone = false
    // The sleeves are lettered on a canvas, so the font has to be there first.
    Promise.all(['800 84px "Schibsted Grotesk Variable"', '500 36px "Schibsted Grotesk Variable"'].map((f) => document.fonts.load(f, 'İŞĞabc'))).finally(() => {
      if (!gone) scene = mountRecords(host.current!)
    })
    return () => {
      gone = true
      scene?.dispose()
    }
  }, [])

  return (
    <div className="records">
      <div ref={host} className="records-view" />
    </div>
  )
}
