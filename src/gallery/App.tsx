import { Suspense, useEffect, useState } from 'react'
import { type Piece, pieces } from './pieces'

const current = () => pieces.find((p) => p.id === location.hash.slice(1))

export function App() {
  const [piece, setPiece] = useState(current)

  useEffect(() => {
    const sync = () => {
      setPiece(current())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  useEffect(() => {
    document.title = piece ? `${piece.title} · Design Engine Lab` : 'Design Engine Lab'
  }, [piece])

  return piece ? <Stage key={piece.id} piece={piece} /> : <Index />
}

function Index() {
  return (
    <main className="index">
      <header>
        <h1>Design Engine Lab</h1>
        <p>Gündelik arayüzler, gerçek malzemelerle.</p>
      </header>
      <ul>
        {pieces.map((p) => (
          <li key={p.id}>
            <a href={`#${p.id}`} style={{ background: p.background, color: p.ink }}>
              <img src={p.poster} alt="" />
              <span>
                <strong>{p.title}</strong>
                {p.line}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}

function Stage({ piece }: { piece: Piece }) {
  return (
    <main className="stage" style={{ background: piece.background, color: piece.ink }}>
      <nav>
        <a href="#index">Design Engine Lab</a>
      </nav>
      <Suspense>
        <piece.Component />
      </Suspense>
      <footer>
        <h1>{piece.line}</h1>
        <p>{piece.hint}</p>
      </footer>
    </main>
  )
}
