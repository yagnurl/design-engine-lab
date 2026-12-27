import { useEffect, useRef, useState } from 'react'
import frame from './frame.jpg'
import { mountEmbroidery } from './scene'
import './like.css'

// The post is drawn at the size of the screenshot it was made from.
const icons = {
  reply: 'M12 3a9 8.5 0 0 0-9 8.500 9 8.500 0 0 0 9 8.500h1v2.500c5-2.500 8-6.500 8-11a9 8.500 0 0 0-9-8.500Z',
  repost: 'M7 19V6M3 10l4-4 4 4M7 19h7M17 5v13M13 14l4 4 4-4M17 5h-7',
  slash: 'M16.500 7.500a6.500 6.500 0 1 0 1 8M3 21 21 3',
  bookmark: 'M6 3h12v18l-6-4.500L6 21Z',
  share: 'M12 16V3M7 8l5-5 5 5M4 15v5h16v-5',
}

const Icon = ({ name, x }: { name: keyof typeof icons; x: number }) => (
  <svg viewBox="0 0 24 24" style={{ left: x - 19 }} aria-hidden="true">
    <path d={icons[name]} />
  </svg>
)

export default function Like() {
  const stage = useRef<HTMLDivElement>(null)
  const post = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const heart = useRef<HTMLButtonElement>(null)
  const [liked, setLiked] = useState(false)

  useEffect(
    () => mountEmbroidery(stage.current!, post.current!, canvas.current!, heart.current!, setLiked),
    [],
  )

  return (
    <div ref={stage} className="like">
      <div ref={post} className="post">
        <span className="post-avatar" />
        <p className="post-name">
          <b>subpixel</b> <span>@subpixxel · 3s</span>
        </p>
        <span className="post-more">···</span>
        <p className="post-text">my mom found my MacBook</p>
        <img className="post-frame" src={frame} alt="Dantel örtülü bir MacBook" draggable={false} />
        <Icon name="reply" x={50} />
        <Icon name="repost" x={333} />
        <Icon name="slash" x={899} />
        <Icon name="bookmark" x={970} />
        <Icon name="share" x={1042} />
        <span className="post-count" data-on={liked}>
          1
        </span>
        <canvas ref={canvas} className="post-thread" aria-hidden="true" />
        <button ref={heart} type="button" className="post-heart" aria-label="Beğen" aria-pressed={liked} />
      </div>
    </div>
  )
}
