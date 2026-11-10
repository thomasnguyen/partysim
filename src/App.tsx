// The app shell: one Canvas with the scene and the sim driver, and the guest page or the host HUD on top of it.
// The canvas wrapper's data-canvas-root is how the invite and the recorder find the canvas.
// main.tsx hands in the page on top (the host's Hud or the guest's GuestPage), loaded as its own chunk, so a guest's
// phone never downloads the host's tools and the host's never downloads the guest page before the house is up.
import { lazy, Suspense, type ComponentType } from 'react'
import { Canvas } from '@react-three/fiber'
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

export default function App({ Page }: { Page: ComponentType }) {
  const placing = useToy((s) => !!s.activeProp)
  useSound(GUEST)
  return (
    <>
      <div className={`canvas-root${placing ? ' placing' : ''}`} data-canvas-root>
        <Canvas
          orthographic
          shadows={!PHONE_TIER}
          dpr={PHONE_TIER ? [1, 1.5] : [1, 2]}
          camera={{ position: [10, 9, 12], zoom: 60, near: 0.1, far: 100 }}
          gl={{ antialias: true, preserveDrawingBuffer: true }}
        >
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
