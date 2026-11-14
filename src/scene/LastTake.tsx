// The last take: where the guests stood before a same-seed replay, as faint lavender pawns beside the live ones for
// about four seconds. SimDriver copies the old world once, when a replay to the same minute replaces it; this draws the
// difference as one instanced mesh, and nothing at all when there is no take to show.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Layout } from '../layout/types'
import { groundY } from '../sim/elevation'
import { simFrame } from '../sim/host'
import { COSTUMES, MAX_GUESTS, S, type World } from '../sim/types'
import { useToy } from '../state/store'
import { easeInOutSine, easeOutCubic } from './env'
import { buildPawns } from './pawns'

/** how long the old take stands, fade included, in seconds */
const SHOW_S = 4
/** --dur-arrive, --dur-hero: the fade in and the fade out */
const IN_S = 0.36
const OUT_S = 0.9
/** only the difference shows: a ghost is dropped when the same guest stands within SAME_M of it now, or anyone at all
 *  stands within TAKEN_M (a crowd that gathered again where it was is not a change, whoever is in it) */
const SAME_M = 1.5
const TAKEN_M = 0.8
/** only guests who were standing somewhere (a line, a table, a circle) leave a ghost: a walker's old spot says nothing,
 *  and a change replays the whole night differently, so every walker would leave one */
const STOOD = (st: number) => st === S.queuing || st === S.drinking || st === S.eating || st === S.socializing
/** the ghosts' opacity at full */
const PEAK = 0.55
/** --moon, lit; its shade the grumpy ring's deeper step (GuestPick.tsx), so the night's bloom cannot wash a ghost to
 *  white, the ghost-sheet costume's own colour */
const MOON = '#cfbaff'
const MOON_DEEP = '#7b55f2'

/** the old take, preallocated once; `phase` 0 none, 1 captured and waiting for the replay to arrive, 2 showing */
const take = {
  x: new Float32Array(MAX_GUESTS),
  y: new Float32Array(MAX_GUESTS),
  yaw: new Float32Array(MAX_GUESTS),
  id: new Int32Array(MAX_GUESTS),
  state: new Uint8Array(MAX_GUESTS),
  count: 0,
  minute: 0,
  generation: -1,
  layoutId: '',
  /** the replaced world: the replay has arrived once simFrame holds another */
  stale: null as World | null,
  phase: 0,
  t: 0,
}

/**
 * SimDriver calls this as a world replaces `old`: when the new one is the same seed on the same house and the store is
 * seeking back to the old world's minute (a same-seed replay), copy where every guest stands. Anything else ends a take.
 */
export function captureLastTake(old: World, layout: Layout, seed: number, generation: number) {
  const seekTo = useToy.getState().party.seekTo
  if (old.seed !== seed || old.layout.id !== layout.id || seekTo === null || Math.abs(seekTo - old.minute) > 1e-3) {
    take.phase = 0
    take.stale = null
    return
  }
  const g = old.guests
  const a = simFrame.alpha
  for (let i = 0; i < g.count; i++) {
    take.x[i] = g.px[i] + (g.x[i] - g.px[i]) * a
    take.y[i] = g.py[i] + (g.y[i] - g.py[i]) * a
    take.yaw[i] = g.yaw[i]
    take.id[i] = g.id[i]
    take.state[i] = g.state[i]
  }
  take.count = g.count
  take.minute = old.minute
  take.generation = generation
  take.layoutId = layout.id
  take.stale = old
  take.phase = g.count ? 1 : 0
  take.t = 0
}

const dummy = new THREE.Object3D()

/** Mount inside the Canvas, beside the Crowd. */
export function LastTake() {
  const parts = useMemo(() => {
    // the plain ghost-sheet pawn, body and head as one shape, lit so each ghost reads as a pawn and not as a haze
    const pawns = buildPawns()
    const pawn = pawns[Math.max(0, COSTUMES.findIndex((c) => c.name === 'ghost sheet'))]
    const bare = (src: THREE.BufferGeometry) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', src.getAttribute('position').clone())
      g.setAttribute('normal', src.getAttribute('normal').clone())
      if (src.index) g.setIndex(src.index.clone())
      return g.index ? g.toNonIndexed() : g
    }
    const geo = mergeGeometries([bare(pawn.body), bare(pawn.head).translate(0, pawn.headY, 0)]) ?? bare(pawn.body)
    for (const p of pawns) {
      p.body.dispose()
      p.head.dispose()
    }
    // depth written: within the take, a nearer ghost hides the one behind it, so a crowd of them stays a crowd of pawns
    const mat = new THREE.MeshLambertMaterial({ color: MOON, emissive: MOON_DEEP, emissiveIntensity: 0.9, transparent: true, opacity: 0 })
    return { geo, mat }
  }, [])
  useEffect(
    () => () => {
      parts.geo.dispose()
      parts.mat.dispose()
    },
    [parts],
  )
  const ref = useRef<THREE.InstancedMesh>(null)

  useFrame((_, dt) => {
    const mesh = ref.current
    if (!mesh) return
    if (take.phase === 0) {
      mesh.visible = false
      return
    }
    const s = useToy.getState()
    const world = simFrame.world
    if (s.party.generation !== take.generation || s.layout.id !== take.layoutId || s.cinematic || s.editing || !world) {
      take.phase = 0
      take.stale = null
      mesh.visible = false
      return
    }
    if (take.phase === 1) {
      const arrived = world !== take.stale && !s.party.seeking && world.minute >= take.minute - 1e-6
      if (!arrived) return
      // once, on arrival: the old guests who stand somewhere else now
      const g = world.guests
      const layout = s.layout
      const hx = layout.width / 2
      const hz = layout.depth / 2
      let n = 0
      for (let i = 0; i < take.count; i++) {
        if (!STOOD(take.state[i])) continue
        const x = take.x[i]
        const y = take.y[i]
        let same = false
        for (let j = 0; j < g.count && !same; j++) {
          const dx = g.x[j] - x
          const dy = g.y[j] - y
          const d2 = dx * dx + dy * dy
          same = d2 < TAKEN_M * TAKEN_M || (g.id[j] === take.id[i] && d2 < SAME_M * SAME_M)
        }
        if (same) continue
        dummy.position.set(x - hx, groundY(layout, x, y), y - hz)
        dummy.rotation.set(0, take.yaw[i], 0)
        dummy.updateMatrix()
        mesh.setMatrixAt(n++, dummy.matrix)
      }
      take.stale = null
      if (!n) {
        take.phase = 0
        mesh.visible = false
        return
      }
      mesh.count = n
      mesh.instanceMatrix.needsUpdate = true
      take.phase = 2
      take.t = 0
    }
    take.t += Math.min(dt, 0.1)
    if (take.t >= SHOW_S) {
      take.phase = 0
      mesh.visible = false
      return
    }
    const fadeIn = s.reducedMotion ? 1 : easeOutCubic(Math.min(1, take.t / IN_S))
    const fadeOut = s.reducedMotion ? 1 : 1 - easeInOutSine(Math.max(0, (take.t - (SHOW_S - OUT_S)) / OUT_S))
    parts.mat.opacity = PEAK * fadeIn * fadeOut
    mesh.visible = true
  })

  return <instancedMesh ref={ref} args={[parts.geo, parts.mat, MAX_GUESTS]} frustumCulled={false} visible={false} renderOrder={2} />
}
