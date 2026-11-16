// Is the pointer near a tag? The quiet tags over the house (the room tag, the photo pins, a table's caption) show only
// then, so the party is the picture until the host points at a place. A touch screen has no pointer to come near: there they always show.
import { useEffect, useState, type RefObject } from 'react'
import { interaction } from '../scene/interaction'
import { useMedia } from './media'

/** a mouse or trackpad: the same line the hover-only styles in tags.css are behind */
export const HOVERS = '(hover: hover) and (pointer: fine)'

interface Probe {
  anchor: RefObject<HTMLElement | null>
  reach: number
  roomId: string | undefined
  /** null until the first check, so that one always reports */
  near: boolean | null
  set: (near: boolean) => void
}

const probes = new Set<Probe>()
const AWAY = -1e5
let px = AWAY
let py = AWAY
let queued = false
let wired = false

/** every probe against the pointer, once a frame at most and only after the pointer has moved */
function check() {
  queued = false
  for (const p of probes) {
    const el = p.anchor.current
    let near = false
    if (el) {
      if (p.roomId !== undefined && interaction.hoverRoomId === p.roomId) near = true
      else {
        // the anchor is the point on the ground, its child the pill standing over it: near either counts
        const at = el.getBoundingClientRect()
        const r = (el.firstElementChild ?? el).getBoundingClientRect()
        const dx = Math.max(r.left - px, 0, px - r.right)
        const dy = Math.max(r.top - py, 0, py - r.bottom)
        near = Math.hypot(dx, dy) < p.reach || Math.hypot(at.left - px, at.top - py) < p.reach
      }
    }
    if (near !== p.near) {
      p.near = near
      p.set(near)
    }
  }
}
function queue() {
  if (queued) return
  queued = true
  requestAnimationFrame(check)
}
function wire() {
  if (wired) return
  wired = true
  window.addEventListener(
    'pointermove',
    (e) => {
      px = e.clientX
      py = e.clientY
      queue()
    },
    { passive: true },
  )
  document.documentElement.addEventListener('pointerleave', () => {
    px = AWAY
    py = AWAY
    queue()
  })
}

/**
 * True while the pointer is within `reach` px of the tag in `anchor` (a `.tag-anchor`: its point, or the pill in it), or
 * over the room `roomId` in the scene. Always true where nothing hovers (a phone, a tablet).
 */
export function useNear(anchor: RefObject<HTMLElement | null>, reach: number, roomId?: string): boolean {
  const hovers = useMedia(HOVERS)
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (!hovers) return
    wire()
    const p: Probe = { anchor, reach, roomId, near: null, set: setNear }
    probes.add(p)
    queue()
    return () => {
      probes.delete(p)
    }
  }, [hovers, anchor, reach, roomId])
  return near || !hovers
}
