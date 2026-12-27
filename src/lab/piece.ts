/** Every folder in src/pieces has a meta.ts that exports one of these. */
export interface PieceMeta {
  title: string
  /** One sentence: what the piece says. Shown in the gallery and used when sharing. */
  line: string
  hint: string
  /** ISO date. The gallery shows the newest first. */
  date: string
  background: string
  ink: string
}
