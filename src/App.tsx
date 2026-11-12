// The app shell: one Canvas with the scene and the sim driver, and the guest page or the host HUD on top of it.
// The canvas wrapper's data-canvas-root is how the invite and the recorder find the canvas.
// main.tsx hands in the page on top (the host's Hud or the guest's GuestPage), loaded as its own chunk, so a guest's
// phone never downloads the host's tools and the host's never downloads the guest page before the house is up.
import { lazy, Suspense, useRef, useState, type ComponentType } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor, type PerformanceMonitorApi } from '@react-three/drei'
import { Scene } from './scene/Scene'
import { RoomAnchor } from './ui/AnchorFrame'
import { useToy } from './state/store'
import { SimDriver } from './scene/SimDriver'
import { PerfProbe } from './ui/PerfProbe'
import { isGuestBoot } from './ui/inviteLink'
import { useSound } from './audio/sfx'
import { matches, PHONE } from './ui/media'

const PERF = typeof location !== 'undefined' && location.search.includes('perf')
/** dev only: `?lineup` poses every costume on the lawn instead of running the party (src/scene/Lineup.tsx) */
const LINEUP = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('lineup')
const LineupDriver = LINEUP ? lazy(() => import('./scene/Lineup').then((m) => ({ default: m.LineupDriver }))) : null
/** `?invite=1` is a guest's phone: the house at night and the invite, no HUD */
const GUEST = isGuestBoot()
/** phone tier: capped DPR at 1.5, no shadows, 30 fps acceptable */
const PHONE_TIER = matches(PHONE)
/** the render resolution's ceiling (times the CSS pixel, never above the screen's own) and the floor a slow machine steps down to */
const DPR_MAX = PHONE_TIER ? 1.5 : 2
const DPR_MIN = 1
const DPR_STEP = 0.25
/** fps below the first number steps the resolution down, above the second steps it back up (by the screen's refresh rate) */
const FPS_BOUNDS = (hz: number): [number, number] => (hz > 90 ? [50, 90] : [45, 57])

export default function App({ Page }: { Page: ComponentType }) {
  const placing = useToy((s) => !!s.activeProp)
  const watch = useToy((s) => s.phase === 'live' && !s.party.seeking)
  // A slower machine renders fewer pixels instead of dropping frames. Watched only once the party is live and not
  // replaying a seek (the intro's shader compile and a replay's burst are not a slow machine); held still during the
  // trailer so a take never changes sharpness. A step down that did not buy at least 10% more fps is undone and the
  // watch stops: a machine slowed by its processor, not its pixels, keeps the sharp picture. So does one that keeps
  // reversing (down, up, down), at the lower step.
  const [dpr, setDpr] = useState(DPR_MAX)
  const watchState = useRef({ before: 0, last: 0, turns: 0, done: false })
  const fpsOf = (api: PerformanceMonitorApi) => api.averages.reduce((a, b) => a + b, 0) / Math.max(1, api.averages.length)
  const step = (by: number, api: PerformanceMonitorApi) => {
    const w = watchState.current
    if (w.done || useToy.getState().cinematic) return
    if (by < 0 && w.last < 0 && w.before && fpsOf(api) < w.before * 1.1) {
      w.done = true
      setDpr(Math.min(DPR_MAX, dpr - by))
      return
    }
    const next = Math.min(DPR_MAX, Math.max(DPR_MIN, dpr + by))
    if (next === dpr) return
    if (w.last && Math.sign(by) !== w.last && ++w.turns >= 3) w.done = true
    w.last = Math.sign(by)
    w.before = fpsOf(api)
    setDpr(w.done ? Math.min(dpr, next) : next)
  }
  useSound(GUEST)
  return (
    <>
      <div className={`canvas-root${placing ? ' placing' : ''}`} data-canvas-root>
        <Canvas
          orthographic
          shadows={!PHONE_TIER}
          dpr={[1, dpr]}
          camera={{ position: [10, 9, 12], zoom: 60, near: 0.1, far: 100 }}
          gl={{ antialias: true, preserveDrawingBuffer: true }}
        >
          {watch && <PerformanceMonitor bounds={FPS_BOUNDS} onDecline={(api) => step(-DPR_STEP, api)} onIncline={(api) => step(DPR_STEP, api)} />}
          <Scene />
          {LineupDriver ? (
            <Suspense fallback={null}>
              <LineupDriver />
            </Suspense>
          ) : (
            <SimDriver />
          )}
          <RoomAnchor />
          {PERF && <PerfProbe />}
        </Canvas>
      </div>
      {LINEUP && !GUEST ? null : <Page />}
    </>
  )
}
