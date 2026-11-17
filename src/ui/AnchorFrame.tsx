// Inside the Canvas: projects every HUD anchor (anchorBridge.ts) to screen pixels each frame, and publishes window.__project.
import { useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useToy } from '../state/store'
import { toWorld } from '../layout/derive'
import { groundY } from '../sim/elevation'
import { anchors, cover, insightAnchor, lensBox } from './anchorBridge'

const v = new THREE.Vector3()
/** the captions already placed this frame (left, top, right, bottom per row), so a later one can stand clear of them */
const MAX_PLACED = 8
const placed = new Float32Array(MAX_PLACED * 4)
const GAP = 6

/** Mounted inside the Canvas. Projects every registered HUD anchor (see anchorBridge) onto the screen each frame, clamped on screen. */
export function RoomAnchor() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  // capture tooling, in every build (typed in src/dev.ts)
  useEffect(() => {
    window.__project = (x, y, h = 0) => {
      const { layout } = useToy.getState()
      const [X, Z] = toWorld(layout, x, y)
      v.set(X, groundY(layout, x, y) + h, Z).project(camera)
      return [((v.x + 1) / 2) * size.width, ((1 - v.y) / 2) * size.height]
    }
  }, [camera, size])
  useFrame(() => {
    const { layout } = useToy.getState()
    let nPlaced = 0
    // the Flow insight's band starts below the lens pill while that strip is shown across the top (phone)
    const lensTop = size.width <= 720 && lensBox[3] > lensBox[1] ? lensBox[3] + GAP : 0
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i]
      const el = a.el
      if (a.follow && el && !a.follow(a)) {
        el.style.opacity = '0'
        continue
      }
      if (!el || !a.point) continue
      const [X, Z] = toWorld(layout, a.point[0], a.point[1])
      const gy = groundY(layout, a.point[0], a.point[1])
      v.set(X, gy + a.height, Z).project(camera)
      let px = ((v.x + 1) / 2) * size.width
      let py = ((1 - v.y) / 2) * size.height
      const pill = el.firstElementChild as HTMLElement | null
      if (a.flip && pill) {
        const f = a.flip
        const top = a === insightAnchor ? Math.max(f.top, lensTop) : f.top
        const h = pill.offsetHeight + f.lift
        v.set(X, gy + f.height, Z).project(camera)
        const pxB = ((v.x + 1) / 2) * size.width
        const pyB = ((1 - v.y) / 2) * size.height
        const roomAbove = py - h - top
        const roomBelow = size.height - f.bottom - (pyB + h)
        const was = el.dataset.below === '1'
        // above while it fits (a little slack before going back, so a guest pacing at the line does not flip it every
        // frame); else below if that fits or is roomier; then held inside the band between the top and bottom bars
        const below = !f.stay && roomAbove < (was ? 24 : 0) && (roomBelow >= 0 || roomBelow > roomAbove)
        const want = below ? pyB : py
        if (below) {
          px = pxB
          py = Math.max(top - f.lift, Math.min(pyB, size.height - f.bottom - h))
        } else py = Math.min(size.height - f.bottom + f.lift, Math.max(py, top + h))
        if (was !== below) el.dataset.below = below ? '1' : ''
        // the Flow sentence never stands under the lens pill beside the Flow tile (LensPill.tsx writes its box): when they
        // would overlap it steps out to the right of the lens pill, off its point
        const w2 = pill.offsetWidth / 2
        const underLens = a === insightAnchor && lensBox[2] > lensBox[0] && px + w2 > lensBox[0] && px - w2 < lensBox[2] + GAP && py > lensBox[1] && py - pill.offsetHeight < lensBox[3]
        if (underLens) px = lensBox[2] + GAP + w2
        // held off its point: the tether would point at nothing, so the element can drop it
        const held = underLens || Math.abs(py - want) > 1
        if ((el.dataset.held === '1') !== held) el.dataset.held = held ? '1' : ''
      }
      const half = pill ? pill.offsetWidth / 2 : 0
      const pad = 12
      px = Math.min(size.width - pad - half, Math.max(pad + half, px))
      // captions over props that stand close together never cover each other: the later one stacks above the earlier,
      // off its pin, or under it when there is no room above (near the top of the yard). One hanging below its prop
      // (data-below) takes part too, by the box it really covers
      if (a.flip && pill) {
        const h = pill.offsetHeight
        const below = el.dataset.below === '1'
        const bandTop = a === insightAnchor ? Math.max(a.flip.top, lensTop) : a.flip.top
        let top = below ? py : py - h
        for (let k = 0; k < nPlaced; k++) {
          const o = k * 4
          if (px + half > placed[o] && px - half < placed[o + 2] && top + h > placed[o + 1] && top < placed[o + 3]) {
            const up = placed[o + 1] - GAP - h
            const down = placed[o + 3] + GAP
            if (up >= bandTop) top = up
            else if (down + h <= size.height - a.flip.bottom) top = down
            else continue
            if (el.dataset.held !== '1') el.dataset.held = '1'
          }
        }
        py = below ? top : top + h
        if (nPlaced < MAX_PLACED) {
          const o = nPlaced++ * 4
          placed[o] = px - half
          placed[o + 1] = top
          placed[o + 2] = px + half
          placed[o + 3] = top + h
        }
      } else if (a.blocks !== undefined && pill && nPlaced < MAX_PLACED) {
        // the event tag stays on its spot; the yard captions placed after it stack round its pill instead of covering it
        const o = nPlaced++ * 4
        placed[o] = px - half
        placed[o + 1] = py - a.blocks - pill.offsetHeight
        placed[o + 2] = px + half
        placed[o + 3] = py - a.blocks
      }
      // a place tag under the open Looks tray hides rather than peek out from its edge; the pill stands 12 px (--tag-lift)
      // above its point
      const covered = a.under === true && pill !== null && cover[2] > cover[0] && px + half > cover[0] && px - half < cover[2] && py > cover[1] && py - 12 - pill.offsetHeight < cover[3]
      if ((el.dataset.covered === '1') !== covered) el.dataset.covered = covered ? '1' : ''
      el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`
      el.style.opacity = covered ? '0' : '1'
    }
  })
  return null
}
