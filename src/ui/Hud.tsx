// The host's HUD over the house: the wordmark and hero, the stages, the rail and Jack, the tags, the timeline and the trailer layer.
import { lazy, Suspense, useEffect, useState } from 'react'
import { useToy } from '../state/store'
import { usePlaces } from '../state/placeDecor'
import { useInspect } from '../state/inspect'
import { useCohost } from '../state/cohost'
import { SoundToggle } from './SoundToggle'
import { BuildRail } from './BuildRail'
import { Cohost } from './Cohost'
import { PlanThumb } from './PlanThumb'
import { FirstVisit } from './FirstVisit'
import { Cinematic } from './Cinematic'
import { SetupSheetHost } from './SetupSheet'
import { RoomTags } from './RoomTags'
import { PlaceTags } from './PlaceTags'
import { PlacePanel } from './PlacePanel'
import { PhotoPins } from './PhotoPins'
import { InsightTag } from './InsightTag'
import { AttractionTag } from './AttractionTag'
import { BarTag, FoodTag, SpeakerTag } from './YardTag'
import { ReplayNote } from './ReplayNote'
import { Timeline } from './Timeline'
import { NightRecap } from './NightRecap'
import { Vibe } from './Vibe'
import { StockDashboard } from './StockDashboard'
import { PartyFeed } from './PartyFeed'
import { EventTag } from './EventTag'
import { GuestCard } from './GuestCard'
import { BinNote } from './BinNote'
import { CarryTag } from './CarryTag'
import { DoorTag } from './DoorTag'
import { Arrow } from './icons'
import markPng from '../assets/brand/mark.png'
import { TrailerExport } from '../trailer/TrailerExport'
import { Stages } from './Stages'
import { DUR_HERO } from './motion'
import { cssVars } from './cssVars'
import { useFirstSeconds } from './firstSeconds'
import { Guide, HeroText } from './Guide'
import { heroBlock } from './anchorBridge'
import { useGuide } from './guideStep'
import { useStarted } from './calm'

/** the plan editor is its own chunk; main.tsx fetches it once the house is up, so opening it never waits */
const Editor = lazy(() => import('../editor/Editor').then((m) => ({ default: m.Editor })))

/** the title settles in once per page load, not every time the hero remounts */
let settled = false
/** the rail tiles that open a tray beside the rail (BuildRail.tsx); the open one has aria-expanded="true" */
const TRAY_TILES = ['decor', 'events', 'looks'].map((g) => `[data-testid="rail-${g}"][aria-expanded="true"]`).join(', ')
/** the whole settle choreography (index.css): the last rail tile lands near 900 ms, the strip near 800, and the CTA's
 *  sheen pass runs --settle-cta (820 ms) + --dur-hero, ending near 1720. This must stay at least that long. */
const SETTLE_MS = DUR_HERO * 2
/** the hero block's element, for the Flow sentence to stand clear of (AnchorFrame.tsx) */
const setHero = (el: HTMLDivElement | null) => {
  heroBlock.el = el
}

export function Hud() {
  const cinematic = useToy((s) => s.cinematic)
  const setCinematic = useToy((s) => s.setCinematic)
  const editing = useToy((s) => s.editing)
  const stage = useToy((s) => s.stage)
  const setStage = useToy((s) => s.setStage)
  // 'pre' holds the title hidden until the canvas has painted its first frame, so the
  // stagger plays where a viewer can see it instead of behind the WebGL start-up stall
  const [settle, setSettle] = useState<'pre' | 'on' | 'off'>(settled ? 'off' : 'pre')
  useEffect(() => {
    if (settle === 'off') return
    if (settle === 'on') {
      const t = setTimeout(() => setSettle('off'), SETTLE_MS)
      return () => clearTimeout(t)
    }
    // the scene fires 'hauntplan:scene-ready' once its shaders are compiled and the house is about to rise;
    // the title follows ~150 ms later so the plinth leads. 1500 ms fallback in case the event never comes.
    let timer = 0
    const go = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        settled = true
        setSettle('on')
      }, 150)
    }
    if (window.__sceneReady) go()
    else window.addEventListener('hauntplan:scene-ready', go, { once: true })
    const fallback = window.setTimeout(go, 1500)
    return () => {
      window.removeEventListener('hauntplan:scene-ready', go)
      window.clearTimeout(timer)
      window.clearTimeout(fallback)
    }
  }, [settle])

  // a stranger's first seconds: the house, the pitch and the one button, then the planner settles in around them
  const first = useFirstSeconds(settle !== 'pre')
  // the reveal replays the settle choreography for everything the hold kept back
  const guideStep = useGuide((s) => s.step)
  // the pitch steps aside at the visitor's first real action
  useStarted(first.phase === 'done')
  const settleClass = first.phase === 'reveal' ? ' settle-on' : settle === 'off' ? '' : ` settle-${settle}`

  // Escape puts a toy down, then closes the room, in that order.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const s = useToy.getState()
      if (s.editing) return
      if (s.activeProp) s.setActiveProp(null)
      else if (s.party.attractionSelected) s.selectAttraction(false)
      else if (s.selectedRoomId) s.selectRoom(null)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  // Escape closes the open rail tray (Decor, Events or Looks) last of all: only when no toy is in hand and nothing else
  // is open. It listens in the capture phase, so it reads the state before the other Escape handlers close their things.
  // The tray's open state lives in BuildRail, so this presses the open tile: the same toggle a click runs.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const tile = document.querySelector<HTMLButtonElement>(TRAY_TILES)
      if (!tile) return
      const s = useToy.getState()
      if (s.editing || s.cinematic || s.activeProp || s.party.attractionSelected || s.selectedRoomId || s.closeUpRoomId || s.shopOpen || s.party.selectedEventId) return
      if (usePlaces.getState().open || useInspect.getState().id !== null || useCohost.getState().open) return
      // the Vibe readout closes on its own Escape first (Vibe.tsx); its open state is local, so read the DOM
      if (document.querySelector('[data-testid="vibe-popover"]')) return
      tile.click()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [])

  return (
    <>
      <div className="stage-fx" aria-hidden="true" />
      <div className={`hud${editing ? ' editing' : ''}${settleClass}${first.phase === 'done' ? '' : ` first-${first.phase}`}`} data-stage={stage} data-guide={guideStep} aria-hidden={cinematic} style={cinematic ? { opacity: 0, transition: 'opacity var(--dur-stage) var(--ease-glide)' } : { transition: 'opacity var(--dur-stage) var(--ease-glide)' }}>
        <a className="wordmark" href="#" onClick={(e) => { e.preventDefault(); if (!editing) setStage('plan') }} aria-label="PartySim, back to the night" data-testid="wordmark" style={cssVars({ '--i': 0 })}>
          <img className="wordmark__mark" src={markPng} alt="" draggable={false} />
          <span className="wordmark__text"><span>Party</span><span className="wordmark__sim">Sim</span></span>
        </a>
        {/* one stepper across all three stages, in one place: it never remounts and never moves on its own */}
        {!editing && <Stages />}
        {editing ? (
          <Suspense fallback={null}>
            <Editor />
          </Suspense>
        ) : stage !== 'plan' ? (
          // stages 1 and 3 keep only the wordmark and Stages, which brings the stepper, the top-right buttons and the screen
          null
        ) : (
          <>
            <div className="hero" ref={setHero}>
              <HeroText />
              <Guide hold={first.phase === 'hold'} ready={settle !== 'pre'} reveal={first.reveal} />
            </div>
            <BuildRail />
            {/* Jack's nudge and panel line up with his tile at the rail's foot */}
            <Cohost />
            <div className="topright" style={cssVars({ '--i': 5 })}>
              <SoundToggle />
              <TrailerExport />
              <button className="cta" onClick={() => setCinematic(true)} data-testid="preview-invite">
                Preview my invite <Arrow />
              </button>
              {first.phase !== 'done' && (
                <div className="first-cap">
                  <span>Plays the 22-second trailer</span>
                  {first.choice && (
                    <button className="first-cap__plan" onClick={first.reveal} data-testid="first-plan">
                      Plan the party
                    </button>
                  )}
                </div>
              )}
            </div>
            <RoomTags />
            <PlaceTags />
            <PlacePanel />
            <PhotoPins />
            <InsightTag />
            <AttractionTag />
            <SpeakerTag />
            <BarTag />
            <FoodTag />
            <ReplayNote />
            <DoorTag />
            <EventTag />
            <GuestCard />
            <BinNote />
            <CarryTag />
            <Vibe />
            <StockDashboard />
            {/* after the Vibe and the PlacePanel: an open readout or place panel hides the feed (feed.css, a sibling selector) */}
            <PartyFeed />
            <NightRecap />
            <Timeline />
            <PlanThumb />
            <FirstVisit />
          </>
        )}
      </div>
      <Cinematic />
      <SetupSheetHost />
    </>
  )
}
