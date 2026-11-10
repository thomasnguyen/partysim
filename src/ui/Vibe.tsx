// The night's mood as a SimCity approval readout, fed by party.summary.
import { useEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { useInspect, type Lens } from '../state/inspect'
import { useInsight } from '../insight/store'
import { MOOD_HAPPY, type PartySummary, type PresetId } from '../sim/types'
import { Plus } from './icons'
import { cssVars } from './cssVars'
import './vibe.css'

type Gripe = 'thirsty' | 'crowded' | 'bored'
/** what the readout needs; every field the sim publishes for the mood model */
export type VibeData = Pick<PartySummary, 'vibe' | 'moods' | 'gripes' | 'topGripe' | 'leftEarly' | 'costumeWinner' | 'total'>
type AdviceKey = Gripe | 'good' | 'flat'

/** the two-word read on the pill itself: what the mayor sees without opening anything */
const WORD: Record<AdviceKey, string> = { good: 'Good night', thirsty: 'Thirsty crowd', crowded: 'Bunching up', bored: 'Nothing on', flat: 'A bit flat' }

const ADVICE: Record<AdviceKey, { line: string; preset?: PresetId; label?: string }> = {
  thirsty: { line: 'The bar line is long. A toast or a table game clears it.', preset: 'toast', label: 'Toast now' },
  crowded: { line: 'They are bunching up. A game on the back lawn spreads them out.', preset: 'flip-cup', label: 'Flip cup now' },
  bored: { line: 'Nothing on. Drop a game at the playhead.', preset: 'dance-off', label: 'Dance-off now' },
  good: { line: 'Good night so far.' },
  flat: { line: 'A bit flat. Try a game.', preset: 'dance-off', label: 'Dance-off now' },
}

/* ---------- dev-only fake: ?vibe=demo (scripted by the party clock) or ?vibe=thirsty|crowded|bored|flat|good|winner,
   and window.__vibeDemo (typed in src/dev.ts) merged on top. Lets the readout be designed before the mood model lands. ---------- */
const DEMO = import.meta.env.DEV && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('vibe') : null

type Scene = Gripe | 'good' | 'flat' | 'winner'
/** [vibe, happy share, grumpy share, thirsty, crowded, bored] per scene */
const SCENES: Record<Scene, [number, number, number, number, number, number]> = {
  good: [0.78, 0.62, 0.06, 1, 1, 1],
  thirsty: [0.61, 0.38, 0.16, 7, 2, 4],
  crowded: [0.57, 0.34, 0.22, 2, 8, 3],
  bored: [0.52, 0.26, 0.24, 1, 2, 9],
  flat: [0.6, 0.4, 0.14, 1, 1, 2],
  winner: [0.86, 0.72, 0.04, 0, 1, 0],
}
const isScene = (s: string | null): s is Scene => !!s && Object.hasOwn(SCENES, s)
const sceneAt = (m: number): Scene => (m < 50 ? 'good' : m < 110 ? 'thirsty' : m < 148 ? 'crowded' : m < 185 ? 'winner' : m < 235 ? 'bored' : m < 290 ? 'flat' : 'good')

function demoData(base: PartySummary | null, minute: number, target: number): VibeData {
  const name: Scene = DEMO === 'demo' ? sceneAt(minute) : isScene(DEMO) ? DEMO : 'thirsty'
  const [v, hs, gs, t, c, b] = SCENES[name]
  const n = base?.total || target || 50
  const wob = Math.sin(minute * 0.37) * 0.015
  const happy = Math.round(n * (hs + wob))
  const grumpy = Math.round(n * gs)
  const okay = Math.max(0, n - happy - grumpy)
  const gripes = { thirsty: t, crowded: c, bored: b }
  const top = name === 'good' || name === 'flat' || name === 'winner' ? null : name
  const winner = name === 'winner' && (DEMO === 'winner' || (minute >= 172 && minute < 178)) ? { index: 0, id: 0, name: 'Demo', variant: 0 } : (base?.costumeWinner ?? null)
  return { vibe: v + wob, moods: { happy, okay, grumpy }, gripes, topGripe: top, leftEarly: minute > 200 ? 2 : 0, costumeWinner: winner, total: n, ...window.__vibeDemo }
}

/* ---------- colour: gold when the night is good, drifting lavender as it sours; through peach, never grey ---------- */
const MOON = [207, 186, 255]
const PEACH = [255, 227, 207]
const SUN = [255, 201, 63]
const lerp = (a: number[], b: number[], t: number) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',')})`
const mix = (t: number) => (t < 0.5 ? lerp(MOON, PEACH, t * 2) : lerp(PEACH, SUN, (t - 0.5) * 2))
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

const R = 15.5
const C = 2 * Math.PI * R
const PIE_R = 9
const PIE_C = 2 * Math.PI * PIE_R

/* ---------- the crowd: ten of the sim's guests in miniature, coloured by mood, happy ones hopping ---------- */
const CROWD = 10
/** fixed slot order so the moods mingle instead of sorting into a chart */
const SLOTS = [3, 7, 1, 9, 5, 0, 8, 2, 6, 4]
const HEIGHTS = [11, 9, 12, 10, 9, 11, 10, 12, 9, 11]
type Mood = 'happy' | 'okay' | 'grumpy'
function crowd(moods: { happy: number; okay: number; grumpy: number }): Mood[] {
  const sum = Math.max(1, moods.happy + moods.okay + moods.grumpy)
  const nHappy = Math.round((moods.happy / sum) * CROWD)
  const nGrumpy = Math.min(CROWD - nHappy, Math.round((moods.grumpy / sum) * CROWD))
  const out: Mood[] = Array<Mood>(CROWD).fill('okay')
  SLOTS.forEach((slot, i) => { out[slot] = i < nHappy ? 'happy' : i >= CROWD - nGrumpy ? 'grumpy' : 'okay' })
  return out
}

/**
 * A tally row that points at its guests: hovering it rings only them in the house, a click holds that (for touch), and
 * leaving goes back to every guest's mood. The count is the caption; the house is the picture.
 */
function LensRow({ k, sw, n, i, pin, setPin }: { k: Exclude<Lens, 'all'>; sw: string; n: number; i: number; pin: Lens | null; setPin: (l: Lens | null) => void }) {
  const lens = useInspect((s) => s.lens)
  const set = (l: Lens) => useInspect.getState().setLens(l)
  return (
    <li style={cssVars({ '--i': i })}>
      <button
        type="button"
        className={`vibe__row${lens === k ? ' on' : ''}`}
        data-testid={`vibe-lens-${k}`}
        aria-pressed={pin === k}
        onPointerEnter={(e) => e.pointerType === 'mouse' && set(k)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && set(pin ?? 'all')}
        onClick={() => {
          const next = pin === k ? null : k
          setPin(next)
          set(next ?? 'all')
        }}
      >
        <i className={`sw ${sw}`} />
        {k} <b>{n}</b>
      </button>
    </li>
  )
}

/** hold a value until it has stayed put for `ms`: the real sim's top gripe can flicker at 4 Hz */
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    if (value === settled) return
    const t = window.setTimeout(() => setSettled(value), ms)
    return () => window.clearTimeout(t)
  }, [value, settled, ms])
  return settled
}

export function Vibe() {
  const summary = useToy((s) => s.party.summary)
  const minute = useToy((s) => s.party.minute)
  const target = useToy((s) => s.party.target)
  const hidden = useToy((s) => s.cinematic || s.editing)
  const addEvent = useToy((s) => s.addEvent)
  const selectEvent = useToy((s) => s.selectEvent)

  // demo mode re-reads window.__vibeDemo even while the party is paused
  const [, tick] = useState(0)
  useEffect(() => {
    if (!DEMO) return
    const t = window.setInterval(() => tick((n) => n + 1), 250)
    return () => window.clearInterval(t)
  }, [])

  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const leaveTimer = useRef(0)

  // a pinned popover closes on any press outside it
  useEffect(() => {
    if (!pinned) return
    const down = (e: PointerEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return
      setPinned(false)
      setOpen(false)
    }
    window.addEventListener('pointerdown', down)
    return () => window.removeEventListener('pointerdown', down)
  }, [pinned])
  useEffect(() => () => window.clearTimeout(leaveTimer.current), [])
  // while the readout is open the crowd wears its moods (the lens, scene/GuestPick.tsx); a row narrows it to its guests
  const [pin, setPin] = useState<Lens | null>(null)
  const beforeScore = useInsight((s) => s.beforeScore)
  const afterScore = useInsight((s) => s.afterScore)
  const fixMinute = useInsight((s) => s.fixMinute)
  const clearDecision = useInsight((s) => s.clearDecision)
  useEffect(() => {
    if (!open) setPin(null)
    useInspect.getState().setLens(open ? 'all' : null)
    return () => useInspect.getState().setLens(null)
  }, [open])

  const d: VibeData | null = DEMO ? demoData(summary, minute, target) : summary
  const vibe = clamp01(d?.vibe ?? 0.7)
  const moods = d?.moods ?? { happy: 0, okay: 0, grumpy: 0 }
  const gripes = d?.gripes ?? { thirsty: 0, crowded: 0, bored: 0 }
  const adviceNow: AdviceKey = d?.topGripe ?? (vibe >= MOOD_HAPPY ? 'good' : 'flat')
  const adviceKey = useSettled(adviceNow, 1200)

  // capture after score when replay reaches the fix minute
  useEffect(() => {
    if (beforeScore === null || afterScore !== null || fixMinute === null) return
    if (minute < fixMinute) return
    const score = Math.round(vibe * 100)
    useInsight.setState({ afterScore: score })
  }, [beforeScore, afterScore, fixMinute, minute, vibe])

  // clear decision state after 3 seconds
  useEffect(() => {
    if (afterScore === null) return
    const t = window.setTimeout(() => clearDecision(), 3000)
    return () => window.clearTimeout(t)
  }, [afterScore, clearDecision])

  if (!d || hidden) return null

  const sum = Math.max(1, moods.happy + moods.okay + moods.grumpy)
  const pHappy = (moods.happy / sum) * 100
  const pOkay = (moods.okay / sum) * 100
  const sour = moods.grumpy / sum > 0.2
  // warm by value; past 20 % grumpy the stroke drifts most of the way to lavender
  const warm = clamp01((vibe - 0.4) / 0.4) * (sour ? 0.3 : 1)
  const score = Math.round(vibe * 100)
  const win = !!d.costumeWinner
  const advice = ADVICE[adviceKey]
  const guests = crowd(moods)
  const buzz = !win && adviceKey === 'good' && vibe >= 0.8
  const word = win ? 'Costume winner' : buzz ? 'Buzzing' : WORD[adviceKey]

  const act = () => {
    if (!advice.preset) return
    const id = addEvent(advice.preset, Math.round(useToy.getState().party.minute))
    selectEvent(id)
    setPinned(false)
    setOpen(false)
  }
  const enter = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(leaveTimer.current)
    setOpen(true)
  }
  const leave = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || pinned) return
    window.clearTimeout(leaveTimer.current)
    leaveTimer.current = window.setTimeout(() => setOpen(false), 180)
  }
  const click = () => {
    if (pinned) {
      setPinned(false)
      setOpen(false)
    } else {
      setPinned(true)
      setOpen(true)
    }
  }

  const style = cssVars({ '--ring': mix(warm), '--halo': (0.25 + vibe * 0.55).toFixed(2), '--a': `${pHappy}%`, '--b': `${pHappy + pOkay}%` })

  return (
    <div ref={rootRef} className={`vibe${open ? ' open' : ''}${win ? ' win' : ''}${sour ? ' sour' : ''}${buzz ? ' buzz' : ''}`} style={style} onPointerEnter={enter} onPointerLeave={leave}>
      <button type="button" className="vibe__pill" data-testid="vibe" aria-expanded={open} aria-label={`Vibe ${score} out of 100, ${word}`} onClick={click}>
        <span className="vibe__ring">
          <i className="vibe__halo" aria-hidden="true" />
          <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
            <circle className="vibe__track" cx="18" cy="18" r={R} />
            <circle className="vibe__glow" cx="18" cy="18" r={R} strokeDasharray={C} style={{ strokeDashoffset: C * (1 - vibe) }} />
            <circle className="vibe__arc" cx="18" cy="18" r={R} strokeDasharray={C} style={{ strokeDashoffset: C * (1 - vibe) }} />
            <circle className="vibe__pie" cx="18" cy="18" r={PIE_R} strokeDasharray={PIE_C} style={cssVars({ '--pie': PIE_C })} />
          </svg>
          <b key={adviceKey} className="vibe__num">
            {score}
          </b>
        </span>
        <span className="vibe__text">
          <span className="vibe__word">Vibe</span>
          <span key={word} className="vibe__state">{word}</span>
        </span>
        <span className="vibe__crowd" aria-hidden="true">
          {guests.map((mood, i) => (
            <i key={i} className={`vibe__guest ${mood}`} style={cssVars({ '--i': i, '--h': `${HEIGHTS[i]}px` })} />
          ))}
        </span>
      </button>

      {open && (
        <div className="vibe__pop" data-testid="vibe-popover" role="dialog" aria-label="How the night is going">
          <div className="vibe__split" aria-hidden="true" />
          <div className="vibe__cols">
            <ul className="vibe__list">
              <LensRow k="happy" sw="happy" n={moods.happy} i={0} pin={pin} setPin={setPin} />
              <LensRow k="okay" sw="okay" n={moods.okay} i={1} pin={pin} setPin={setPin} />
              <LensRow k="grumpy" sw="grumpy" n={moods.grumpy} i={2} pin={pin} setPin={setPin} />
            </ul>
            <ul className="vibe__list gripes">
              <LensRow k="thirsty" sw="gripe" n={gripes.thirsty} i={0} pin={pin} setPin={setPin} />
              <LensRow k="crowded" sw="gripe" n={gripes.crowded} i={1} pin={pin} setPin={setPin} />
              <LensRow k="bored" sw="gripe" n={gripes.bored} i={2} pin={pin} setPin={setPin} />
            </ul>
          </div>
          {d.leftEarly > 0 && <p className="vibe__early">left early <b>{d.leftEarly}</b></p>}
          <div className="vibe__advice" key={adviceKey}>
            <p>{advice.line}</p>
            {advice.preset && (
              <button type="button" className="vibe__act" data-testid="vibe-action" onClick={act}>
                <Plus /> {advice.label}
              </button>
            )}
          </div>
          {beforeScore !== null && (
            <div className="vibe__decision">
              <span className="vibe__decision-label">Before</span>
              <span className="vibe__decision-num">{beforeScore}</span>
              <span className="vibe__decision-arrow">→</span>
              <span className="vibe__decision-label">After</span>
              <span className={`vibe__decision-num ${afterScore !== null && afterScore < beforeScore ? 'gold' : afterScore !== null ? 'lavender' : ''}`}>
                {afterScore ?? '…'}
              </span>
            </div>
          )}
          <p className="vibe__lens">The rings are each guest's mood. Point at a row to find those guests; click a guest to read their night.</p>
          <p className="vibe__note">Illustrative simulation: a rough picture of the night, not a forecast</p>
        </div>
      )}
    </div>
  )
}
