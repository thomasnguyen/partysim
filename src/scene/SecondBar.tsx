// A second drinks table the host put out in the yard: the same station as the site's own, drawn where the yard prop
// stands (or where the pointer holds it) and dragged with ./yardDrag. The sim splits the line between the two.
import { useRef } from 'react'
import { groundY } from '../sim/elevation'
import type { Layout, PlacedYardProp } from '../layout/types'
import { BAR_BOX_R } from '../sim/tuning'
import { moveBar } from '../state/musicBeat'
import { Drinks } from './Drinks'
import { useYardDrag } from './yardDrag'

export function SecondBar({ p, layout }: { p: PlacedYardProp; layout: Layout }) {
  const { drag, handlers } = useYardDrag(layout, p, BAR_BOX_R + 0.25, (x, y) => moveBar(p.id, x, y))
  const at = useRef({ x: p.x, y: p.y, yaw: p.yaw })
  const place = () => {
    const d = drag.current
    at.current.x = d.on ? d.x : p.x
    at.current.y = d.on ? d.y : p.y
    at.current.yaw = p.yaw
    return at.current
  }
  const gy = groundY(layout, p.x, p.y)
  return (
    <>
      <Drinks layout={layout} place={place} />
      {/* the grab handle: an invisible box round the table, following it while held */}
      <mesh visible={false} position={[p.x - layout.width / 2, gy + 0.6, p.y - layout.depth / 2]} rotation={[0, p.yaw, 0]} {...handlers}>
        <boxGeometry args={[2.1, 1.3, 1.2]} />
      </mesh>
    </>
  )
}
