// The reading stage: a dropped floor-plan picture takes the whole of stage 1. The sheet lifts off its card to the middle
// of the screen with the picture printed on it, a lamp passes over it and a clay ghost walks its edge while the reader
// works; when the read lands the picture slides into register, the rooms light one by one as the ink draws over them,
// and the walls rise out of the sheet (the plan-ink cut, scene/PlanInk.tsx). Nothing here is progress: the steps are
// the phases the reader reported and the seconds are real.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useToy } from '../state/store'
import { INK_PAD } from '../layout/ink'
import type { InkTiming } from '../state/planInk'
import type { ReadPhase, Underlay } from '../state/readPlan'
import { PHASE_WORDS } from './readFlow'
import { cssVars } from './cssVars'
import { Check, Pencil } from './icons'
import { DUR_STAGE, EASE_GLIDE } from './motion'
import ghostA from '../assets/icons/ghostpencil.webp'
import ghostB from '../assets/icons/ghostpencil-up.webp'
import blueprint from '../assets/icons/blueprint.webp'
import './planreader.css'

export interface Reading {
  file: File
  /** the picture as dropped, when the browser can show it (a PDF has none until the reader rasterizes it) */
  pic: Underlay | null
  phase: ReadPhase
  startedAt: number
  /** the read came back well: the picture where the reader placed it, under the plan now in the store */
  found?: Underlay
}

const STEPS: readonly ReadPhase[] = ['preparing', 'reading', 'drawing']
/** the sheet's padding (setup.css .setup__planart), which the plan's svg sits inside */
const PAD = { x: 10, y: 8 }
/** how long the found plan holds the sheet (register, ink, rooms, names) before the walls rise out of it */
const REVEAL_MS = 3000
/** the sheet stays over the scene's own sheet until the veil has lifted off it */
const HANDOVER_MS = 300

interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** the picture fitted inside the sheet with a margin, as it lies before anyone has measured it */
function contain(pw: number, ph: number, w: number, h: number): Box {
  const s = Math.min((w - 36) / pw, (h - 30) / ph)
  return { x: (w - pw * s) / 2, y: (h - ph * s) / 2, w: pw * s, h: ph * s }
}

/** where the reader's picture lies so its walls sit under the plan's ink: the svg's own fit, in the sheet's px */
function register(u: Underlay, width: number, depth: number, w: number, h: number): Box {
  const vw = width + INK_PAD * 2
  const vh = depth + INK_PAD * 2
  const sw = w - PAD.x * 2
  const sh = h - PAD.y * 2
  const scale = Math.min(sw / vw, sh / vh)
  const x0 = PAD.x + (sw - vw * scale) / 2 + INK_PAD * scale
  const y0 = PAD.y + (sh - vh * scale) / 2 + INK_PAD * scale
  const k = scale / u.pxPerMeter
  return { x: x0 - u.originPx.x * k, y: y0 - u.originPx.y * k, w: u.widthPx * k, h: u.heightPx * k }
}

/**
 * The stage. `art` is the plan as stage 1 inks it (shown once the read has landed), `cut` starts the scene's cut from
 * that svg and returns its timing (null when there is none to play), `onDone` hands stage 1 back.
 */
export function ReadStage({ reading, art, cut, onTrace, onDone }: { reading: Reading; art: ReactNode; cut: (svg: SVGSVGElement) => InkTiming | null; onTrace: () => void; onDone: () => void }) {
  const layout = useToy((s) => s.layout)
  const reduced = useToy((s) => s.reducedMotion)
  const paper = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  /** the walls are rising: 'veil' while the veil lifts off the sheet, 'scene' once the scene's own sheet has it */
  const [leaving, setLeaving] = useState<null | 'veil' | 'scene'>(null)
  const host = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('.setup')

  useLayoutEffect(() => {
    const el = paper.current
    if (!el) return
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // the sheet lifts off its card and travels to the middle of the stage
  useLayoutEffect(() => {
    const el = paper.current
    const from = document.querySelector('[data-testid="setup-plan-drop"]')?.getBoundingClientRect()
    if (!el || !from || !from.width || useToy.getState().reducedMotion) return
    const to = el.getBoundingClientRect()
    const s = from.width / to.width
    const dx = from.left + from.width / 2 - (to.left + to.width / 2)
    const dy = from.top + from.height / 2 - (to.top + to.height / 2)
    el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: 'none' }], { duration: DUR_STAGE + 140, easing: EASE_GLIDE })
  }, [])

  // the read landed: hold the sheet while the plan inks in, then raise the walls out of it
  const found = reading.found
  const done = useRef(onDone)
  const startCut = useRef(cut)
  useEffect(() => {
    done.current = onDone
    startCut.current = cut
  })
  useEffect(() => {
    if (!found) return
    const timers: number[] = []
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms))
    later(() => {
      const svg = paper.current?.querySelector<SVGSVGElement>('svg.planart')
      const timing = svg ? startCut.current(svg) : null
      if (!timing) return done.current()
      setLeaving('veil')
      later(() => setLeaving('scene'), HANDOVER_MS)
      later(() => done.current(), (timing.hold + timing.fly) * 1000)
    }, REVEAL_MS)
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [found])

  const pic = found ?? reading.pic
  const lie = pic && size.w ? contain(pic.widthPx, pic.heightPx, size.w, size.h) : null
  const at = found && lie ? register(found, layout.width, layout.depth, size.w, size.h) : null
  const now = STEPS.indexOf(reading.phase)

  const stage = (
    <div className={`readstage readstage--${reading.phase}${found ? ' is-found' : ''}${leaving ? ` is-leaving is-leaving--${leaving}` : ''}`} data-testid="setup-reading" data-phase={found ? 'found' : reading.phase}>
      <div className="readstage__veil" aria-hidden="true" />
      <h2 key={found ? 'found' : 'reading'} className="readstage__title">
        {found ? 'Your house, drawn.' : 'Reading your floor plan'}
      </h2>
      <div ref={paper} className="setup__planart readstage__paper" style={cssVars({ '--draw-at': '520ms', '--sw': `${size.w}px`, '--sh': `${size.h}px` })}>
        <i className="setup__tape" aria-hidden="true" />
        <div className="readstage__clip">
          {pic && lie ? (
            <img
              className="readstage__pic"
              src={pic.src}
              alt="Your floor plan, as uploaded"
              draggable={false}
              style={{
                left: lie.x,
                top: lie.y,
                width: lie.w,
                height: lie.h,
                transform: at ? `translate(${at.x - lie.x}px, ${at.y - lie.y}px) scale(${at.w / lie.w}, ${at.h / lie.h})` : undefined,
              }}
            />
          ) : (
            !pic && (
              <div className="readstage__file">
                <img src={blueprint} alt="" width={84} height={84} draggable={false} />
                <span>{reading.file.name}</span>
              </div>
            )
          )}
          {!found && <i className="readstage__lamp" aria-hidden="true" />}
        </div>
        {found && (
          <>
            {art}
            {/* each room the reader found lights once, in the order it will be lettered */}
            <svg className="readstage__rooms" viewBox={`${-INK_PAD} ${-INK_PAD} ${layout.width + INK_PAD * 2} ${layout.depth + INK_PAD * 2}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              {layout.rooms.map((r, i) => (
                <rect key={r.id} x={r.x} y={r.y} width={r.w} height={r.d} style={cssVars({ '--i': i })} />
              ))}
            </svg>
            <small className="setup__scale" aria-hidden="true">
              {layout.width.toFixed(0)} × {layout.depth.toFixed(0)} m
            </small>
          </>
        )}
        {!found && !reduced && (
          <div className="readstage__walk" aria-hidden="true">
            {/* the pencil line the ghost leaves: one loop of the sheet's edge, drawn and lifted */}
            <svg className="readstage__trail" viewBox="0 0 100 100" preserveAspectRatio="none">
              <rect x="2.5" y="4" width="95" height="92" rx="1" pathLength={1} vectorEffect="non-scaling-stroke" />
            </svg>
            <div className="readstage__ghost">
              <img className="readstage__frame readstage__frame--a" src={ghostA} alt="" draggable={false} />
              <img className="readstage__frame readstage__frame--b" src={ghostB} alt="" draggable={false} />
            </div>
          </div>
        )}
      </div>
      <div className="readstage__foot">
        {found ? (
          <p className="readstage__tally" data-testid="setup-reading-found">
            <b>
              {layout.rooms.length} room{layout.rooms.length === 1 ? '' : 's'}
            </b>
            <i aria-hidden="true">·</i>
            {layout.width.toFixed(0)} × {layout.depth.toFixed(0)} m
            <i aria-hidden="true">·</i>
            the walls go up next
          </p>
        ) : (
          <>
            <ol className="readstage__steps" aria-live="polite" data-testid="setup-reading-line">
              {STEPS.map((p, i) => (
                <li key={p} className={i < now ? 'is-done' : i === now ? 'is-now' : ''} style={cssVars({ '--i': i })}>
                  <i className="readstage__bead" aria-hidden="true">
                    {i < now && <Check size={11} strokeWidth={2.6} />}
                  </i>
                  <span>{PHASE_WORDS[p].title}</span>
                  {i === now && <Seconds since={reading.startedAt} />}
                </li>
              ))}
            </ol>
            <span key={reading.phase} className="readstage__sub">
              {PHASE_WORDS[reading.phase].sub}
            </span>
            <button className="setup__btn readstage__trace" onClick={onTrace} data-testid="setup-read-trace">
              <Pencil /> Trace it myself
            </button>
          </>
        )}
      </div>
    </div>
  )
  return host ? createPortal(stage, host) : stage
}

/** "· 12 s": how long the read has been going */
function Seconds({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  return <em>· {Math.max(0, Math.floor((now - since) / 1000))} s</em>
}
