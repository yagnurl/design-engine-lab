import { type ComponentType, lazy } from 'react'
import type { PieceMeta } from '../lab/piece'

// The gallery finds pieces by folder, so adding one needs no change here.
const metas = import.meta.glob<PieceMeta>('../pieces/*/meta.ts', { eager: true, import: 'default' })
const posters = import.meta.glob<string>('../pieces/*/poster.jpg', {
  eager: true,
  import: 'default',
  query: '?url',
})
const components = import.meta.glob<{ default: ComponentType }>('../pieces/*/index.tsx')

export const pieces = Object.entries(metas)
  .map(([path, meta]) => {
    const folder = path.slice(0, -'/meta.ts'.length)
    return {
      ...meta,
      id: folder.slice(folder.lastIndexOf('/') + 1),
      poster: posters[`${folder}/poster.jpg`],
      Component: lazy(components[`${folder}/index.tsx`]),
    }
  })
  .sort((a, b) => b.date.localeCompare(a.date))

export type Piece = (typeof pieces)[number]
