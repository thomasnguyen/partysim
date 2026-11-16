// Every window global the app sets, typed once. The names are load-bearing (evidence scripts, the perf probe,
// the HUD's reveal), so never rename one. Dev-only handles go through exposeDev, a no-op in a production build.
import type { useToy } from './state/store'
import type { useInsight } from './insight/store'
import type { useDoor } from './state/door'
import type { InsightDebug } from './insight/analyze'
import type { HeatField } from './insight/field'
import type { Look, lookTotal } from './shop/looks'
import type { applyLook, clearLook, undoLook } from './state/lookActions'
import type { arrivalClock } from './scene/arrival'
import type { PartyAudio } from './audio/party'
import type { previewCue, recordMaster, renderCue, startSpeakers, stopSpeakers, CUES, SCRIPT_NAMES } from './audio/audition'
import type { usePreview } from './preview/store'
import type { VibeData } from './ui/Vibe'
import type { useInspect } from './state/inspect'
import type { addBar, addFood, addSpeaker, moveBar, moveFood, moveSpeaker, removeBars, removeFoods, removeSpeakers, useMusic } from './state/musicBeat'
import type { setRoomLight, useRoomLight } from './state/roomLightBeat'
import type { useTrailer } from './trailer/store'
import type { inkRun } from './scene/PlanInk'
import type { crownFx } from './scene/env'
import type { CohostDev } from './state/cohost'
import type { useGuide } from './ui/guideStep'

interface PerfSample {
  fps: number
  /** the renderer's pixel ratio now (the slow-machine step-down moves it) */
  dpr?: number
  ms: number
  renderMs: number
  simMs: number
  calls: number
  tris: number
  samples: number
}

declare global {
  interface Window {
    /* ---- set in every build ---- */
    /** performance.now() of the latest reveal; the HUD keys its settle off 'hauntplan:scene-ready' (src/scene/Scene.tsx) */
    __sceneReady?: number
    /** the ?perf probe's numbers (src/ui/PerfProbe.tsx); .claude/skills/perf/scripts/probe.mjs reads them, also on a production preview */
    __perf?: PerfSample
    /** capture tooling: project a plan point (x, y, height) to CSS pixels (src/ui/AnchorFrame.tsx); evidence scripts read it */
    __project?: (x: number, y: number, h?: number) => [number, number]

    /* ---- dev only, set by hand from the console or a script ---- */
    /** a partial party summary merged over the ?vibe= fake readout (src/ui/Vibe.tsx) */
    __vibeDemo?: Partial<VibeData>

    /* ---- dev only, through exposeDev ---- */
    __toyStore?: typeof useToy
    __insight?: typeof useInsight
    /** the first-visit guide's step (ui/guideStep.ts) */
    __guide?: typeof useGuide
    __door?: typeof useDoor
    __insightDebug?: InsightDebug
    __heat?: HeatField
    __looks?: { applyLook: typeof applyLook; clearLook: typeof clearLook; undoLook: typeof undoLook; LOOKS: Look[]; lookTotal: typeof lookTotal }
    /** guests with a bubble up: [plan x, plan y, emote byte, mood] (src/scene/Crowd.tsx) */
    __emotes?: () => number[][]
    /** the arrival probe freezes the clock (ready = false) to shoot exact moments */
    __arrivalClock?: typeof arrivalClock
    /** the host camera's refs (src/scene/CameraRig.tsx) */
    __rig?: { camera: unknown; fit: unknown; state: unknown }
    /** the party sound engine (src/audio/party.ts) */
    __audio?: PartyAudio
    /** play any cue, record the master bus or the speakers (music too), render offline (src/audio/audition.ts, loaded by hand) */
    __audition?: { previewCue: typeof previewCue; recordMaster: typeof recordMaster; startSpeakers: typeof startSpeakers; stopSpeakers: typeof stopSpeakers; cues: typeof CUES; renderCue: typeof renderCue; scripts: typeof SCRIPT_NAMES }
    /** the haunted photo preview store (src/preview/store.ts) */
    __preview?: typeof usePreview
    /** the guest card: its store, and every guest now as [id, plan x, plan y, mood, doing byte] (src/ui/GuestCard.tsx) */
    __inspect?: { store: typeof useInspect; guests: () => number[][] }
    /** the speaker, the second drinks table and the food tables: put out, move (with the same-seed replay beat), take away (src/state/musicBeat.ts) */
    __music?: {
      useMusic: typeof useMusic
      addSpeaker: typeof addSpeaker
      moveSpeaker: typeof moveSpeaker
      removeSpeakers: typeof removeSpeakers
      addBar: typeof addBar
      moveBar: typeof moveBar
      removeBars: typeof removeBars
      moveFood: typeof moveFood
      addFood: typeof addFood
      removeFoods: typeof removeFoods
    }
    /** the costume contest moment: phase, t, arc, still (src/scene/env.ts crownFx) */
    __crown?: typeof crownFx
    /** the trailer store; evidence scripts seek a take by moving startedAt (src/trailer/store.ts) */
    __trailer?: typeof useTrailer
    /** the trailer take's host scare (trailer/store.ts), for evidence scripts */
    __takeScare?: () => unknown
    /** the plan-ink cut's clock; the probe sets `paused` and moves `t` to shoot exact frames (src/scene/PlanInk.tsx) */
    __ink?: typeof inkRun
    /** RSVP walk-ins: how many wait, and each walker's Date.now() when its reply was heard and first drawn (src/scene/RsvpWalkIns.tsx) */
    __walkIns?: () => { queued: number; log: { name: string; look: number; heard: number; shown: number }[]; route: number[] }
    /** queue one walk-in by hand, as if a Going reply had just arrived (src/scene/RsvpWalkIns.tsx) */
    __walkIn?: (name: string, look?: number) => void
    /** a room's light, set with the same-seed replay beat (src/state/roomLightBeat.ts) */
    __roomLight?: { useRoomLight: typeof useRoomLight; setRoomLight: typeof setRoomLight }
    /** the party feed: posts on screen (newest first) and how many were made (src/ui/PartyFeed.tsx) */
    __feed?: { count: number; posts: { id: number; name: string; text: string; agree: number }[] }
    /** Jack the co-host: his store, the night as he reads it, and his pure checks run on it (src/state/cohost.ts) */
    __cohost?: CohostDev
  }
}

type DevGlobal = '__toyStore' | '__insight' | '__insightDebug' | '__heat' | '__looks' | '__emotes' | '__arrivalClock' | '__rig' | '__audio' | '__audition' | '__preview' | '__inspect' | '__music' | '__trailer' | '__takeScare' | '__walkIns' | '__walkIn' | '__ink' | '__crown' | '__roomLight' | '__feed' | '__cohost' | '__door' | '__guide'

/** put a debugging handle on window, in dev builds only */
export function exposeDev<K extends DevGlobal>(name: K, value: Window[K]): void {
  if (import.meta.env.DEV && typeof window !== 'undefined') (window as Window)[name] = value
}
