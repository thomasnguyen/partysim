// Dev-only guest lineup (`/?lineup`): every costume in every pose, standing still on the front lawn, drawn by the
// real Crowd through the real scene, so a change to the guests is judged where the camera sees it. Nothing steps
// the world; this driver writes the guest buffers each frame and advances the render clock. Never in production.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { fenceRect, siteOf } from '../layout/derive'
import { PLINTH_MARGIN } from '../sim/elevation'
import { useToy } from '../state/store'
import { simFrame } from '../sim/host'
import { createWorld } from '../sim/world'
import { COSTUMES, EMOTE, S } from '../sim/types'

/** rows, front to back: what each proves */
const POSES = ['idle', 'walk', 'drink', 'emote', 'grumpy', 'startled'] as const
const EMOTE_ROW = [EMOTE.love, EMOTE.thirsty, EMOTE.squeezed, EMOTE.bored, EMOTE.thrilled, EMOTE.cheer]
const params = new URLSearchParams(window.location.search)
/** guests face the camera by default; `&yaw=` turns the whole lineup */
const YAW = params.has('yaw') ? Number(params.get('yaw')) : null
const HAUNT = params.get('haunt')
const SCALE = Number(params.get('spread') ?? 1)
const right = new THREE.Vector3()
const fwd = new THREE.Vector3()

export function LineupDriver() {
  const layout = useToy((s) => s.layout)
  const world = useMemo(() => createWorld(layout, 1, 0), [layout])

  useEffect(() => {
    simFrame.world = world
    simFrame.alpha = 1
    if (HAUNT !== null) useToy.getState().setHaunt(Number(HAUNT))
    useToy.getState().pauseParty()
    const g = world.guests
    const n = COSTUMES.length
    let k = 0
    for (let r = 0; r < POSES.length; r++) {
      for (let c = 0; c < n; c++, k++) {
        g.id[k] = k
        g.variant[k] = c
        g.yaw[k] = YAW ?? 0
        g.speed[k] = 0
        g.cup[k] = 0
        g.react[k] = 0
        g.emote[k] = 0
        g.emoteFor[k] = 0
        g.mood[k] = 0.7
        g.state[k] = S.wandering
        const pose = POSES[r]
        if (pose === 'walk') {
          g.speed[k] = 1
          g.state[k] = S.walking
          g.mood[k] = 0.9
        } else if (pose === 'drink') {
          g.cup[k] = 1
          g.state[k] = S.drinking
        } else if (pose === 'emote') {
          g.emote[k] = EMOTE_ROW[c]
          g.emoteFor[k] = 5
        } else if (pose === 'grumpy') {
          g.mood[k] = 0.2
        }
      }
    }
    g.count = k
    placed.current = false
  }, [world, layout])

  const camera = useThree((s) => s.camera)
  const placed = useRef(false)
  useFrame((_, dt) => {
    simFrame.clock += dt
    const g = world.guests
    const n = COSTUMES.length
    if (!placed.current) {
      // a grid squared to the camera, not the plan: costumes run along the screen, poses step back into it
      placed.current = true
      const site = siteOf(layout)
      right.setFromMatrixColumn(camera.matrixWorld, 0)
      fwd.setFromMatrixColumn(camera.matrixWorld, 2)
      const rl = Math.hypot(right.x, right.z)
      const rx = right.x / rl, ry = right.z / rl
      // the camera's forward, flattened: rows step away from the viewer along it
      const fl = Math.hypot(fwd.x, fwd.z)
      const dxp = -fwd.x / fl, dyp = -fwd.z / fl
      // two blocks of three rows side by side (poses 0-2, then 3-5), so no row hides the one behind it
      const lawn0 = layout.depth + PLINTH_MARGIN + 0.2
      const lawn1 = fenceRect(site).y1 - 0.9
      const cx = site.x + site.w / 2 - rx * 0.6 - dxp * 0.6
      const cy = (lawn0 + lawn1) / 2 - ry * 0.6 - dyp * 0.6
      const along = 0.95 * SCALE
      const back = 1.5 * SCALE
      const cols = n * 2 + 1
      for (let r = 0; r < POSES.length; r++) {
        for (let c = 0; c < n; c++) {
          const i = r * n + c
          const col = c + (r >= 3 ? n + 1 : 0)
          const row = r % 3
          const a = (col - (cols - 1) / 2) * along
          const b = (row - 1) * back
          g.x[i] = g.px[i] = cx + rx * a + dxp * b
          g.y[i] = g.py[i] = cy + ry * a + dyp * b
          g.yaw[i] = YAW ?? Math.atan2(-dxp, -dyp)
        }
      }
      // evidence scripts centre the camera on the lineup
      window.__lineup = { x: cx, y: cy, rows: 3, cols }
    }
    const startledRow = POSES.indexOf('startled')
    // the startle replays every three seconds: a 1.4 s reaction, then calm
    const react = Math.max(0, 1.4 - (simFrame.clock % 3))
    for (let c = 0; c < n; c++) g.react[startledRow * n + c] = react
  })
  return null
}

declare global {
  interface Window {
    /** dev only: the lineup's centre in plan metres and its grid, for the evidence shoot */
    __lineup?: { x: number; y: number; rows: number; cols: number }
  }
}
