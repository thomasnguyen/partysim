// Flat SVG floor-plan thumbnail, no three.js.
import type { Layout, ZoneKind } from '../layout/types'
import { alongWall, siteOf, wallPieces, wallThickness } from '../layout/derive'

const PAD = 0.6

const ZONE_FILL: Record<ZoneKind, string> = {
  lawn: 'rgba(120,170,120,0.05)',
  path: 'rgba(255,230,210,0.09)',
  patio: 'rgba(255,230,210,0.09)',
  street: 'rgba(180,180,190,0.06)',
  bed: 'rgba(120,170,120,0.08)',
  court: 'rgba(255,230,210,0.14)',
}

export function Plan({
  layout,
  size = 64,
  selectedRoomId,
  propDots,
}: {
  layout: Layout
  size?: number
  selectedRoomId?: string | null
  propDots?: { x: number; y: number }[]
}) {
  const site = siteOf(layout)
  const vbX = Math.min(-PAD, site.x)
  const vbY = Math.min(-PAD, site.y)
  const vbW = Math.max(layout.width + PAD * 2, site.x + site.w - vbX)
  const vbH = Math.max(layout.depth + PAD * 2, site.y + site.d - vbY)

  return (
    <svg
      width={size}
      height={size}
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      preserveAspectRatio="xMidYMid meet"
    >
      <title>{layout.name}</title>
      {site.zones.map((z) => (
        <rect key={z.id} x={z.x} y={z.y} width={z.w} height={z.d} fill={ZONE_FILL[z.kind]} />
      ))}
      {layout.rooms.map((r) => (
        <rect
          key={r.id}
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.d}
          fill={r.id === selectedRoomId ? '#ff8a3d' : 'rgba(255,230,210,0.08)'}
          fillOpacity={r.id === selectedRoomId ? 0.35 : 1}
        />
      ))}
      {layout.walls.map((w) =>
        wallPieces(w).map((p, i) => {
          const [x1, y1] = alongWall(w, p.start)
          const [x2, y2] = alongWall(w, p.end)
          return (
            <line
              key={`${w.id}-${i}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#f3dcc8"
              strokeWidth={wallThickness(w)}
              strokeLinecap="square"
            />
          )
        }),
      )}
      {propDots?.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={0.12} fill="#ffb36b" />)}
    </svg>
  )
}
