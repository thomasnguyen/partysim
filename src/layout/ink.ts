// The plan as ink: the lines stage 1 draws on its sheet, in plan metres. The sheet (ui/Setup.tsx) and the match cut
// into the night (scene/PlanInk.tsx) draw the same lines at the same widths, so the walls rise out of what was drawn.
import type { Layout } from './types'
import { alongWall, wallHeight, wallPieces } from './derive'

export type InkKind = 'wall' | 'sill' | 'door'
export interface Ink {
  x1: number
  y1: number
  x2: number
  y2: number
  kind: InkKind
}

/** metres of paper round the house on the sheet */
export const INK_PAD = 0.4
/** stroke widths in sheet px: a wall, a window's sill, a doorway's threshold */
export const INK_STROKE: Record<InkKind, number> = { wall: 3, sill: 1.5, door: 1.5 }
/** a doorway's threshold dashes in sheet px: dash, gap (round caps) */
export const INK_DASH = [1.2, 2.4] as const

/** one sheet px in plan metres, for a ~464 x 228 art box: walls read as 3 px lines whatever the house's size */
export const inkUnit = (layout: Layout) => Math.max((layout.width + INK_PAD * 2) / 464, (layout.depth + INK_PAD * 2) / 228)

/** every wall run, window sill and doorway threshold as a centre-line segment */
export function inkLines(layout: Layout): Ink[] {
  const inks: Ink[] = []
  for (const w of layout.walls) {
    const H = wallHeight(w)
    const pieces = wallPieces(w)
    for (const p of pieces) {
      let kind: InkKind = 'wall'
      if (p.bottom > 0) {
        // a lintel: over a window the sill piece below already marks it; over a door it is the doorway, a threshold
        if (pieces.some((q) => q !== p && q.bottom === 0 && q.start === p.start && q.end === p.end)) continue
        kind = 'door'
      } else if (p.top < H) kind = 'sill'
      const [x1, y1] = alongWall(w, p.start)
      const [x2, y2] = alongWall(w, p.end)
      inks.push({ x1, y1, x2, y2, kind })
    }
  }
  return inks
}
