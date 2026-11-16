// The Flow heatmap's lens switch: a glass segmented pill beside the Flow tile, and one caption line under it.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { LENSES } from '../insight/lenses'
import { useInsight } from '../insight/store'
import { useToy } from '../state/store'
import { LensGlyph } from './icons'
import { lensBox } from './anchorBridge'
import { cssVars } from './cssVars'
import './lens.css'

/** each lens's legend swatch: its ramp from clear to the top colour (the Loud lens: floor, then band) */
const swatch = (l: (typeof LENSES)[number]) =>
  l.source.by === 'speakers'
    ? `linear-gradient(90deg, ${l.ramp[0]} 0 38%, ${l.ramp[1]}66 38% 100%)`
    : `linear-gradient(90deg, ${l.ramp[0]}00, ${l.ramp[0]}aa 30%, ${l.ramp[1]} 70%, ${l.ramp[2]})`

/**
 * While Flow is on: Flow, Talk, Dance, Lines, Loud, Food. Keys 1 to 6 pick one (the timeline keeps Space, the arrows and
 * Home). `tucked` hides the pill while a rail tray is open; the keys still work.
 */
export function LensPill({ tucked }: { tucked: boolean }) {
  const lens = useInsight((s) => s.lens)
  const setLens = useInsight((s) => s.setLens)
  const summary = useToy((s) => s.party.summary)
  const hasSpeaker = useToy((s) => s.yardProps.some((p) => p.kind === 'speaker'))
  // an even night has no tag over the house (InsightTag.tsx): the Flow lens says so here, in the sentence's own words
  const even = useInsight((s) => (s.lens === 'flow' && s.place === null ? (s.sentence.split(';')[1]?.replace(/\.$/, '').trim() ?? '') : ''))

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      const n = Number(e.key)
      if (!Number.isInteger(n) || n < 1 || n > LENSES.length) return
      const t = e.target
      if (t instanceof HTMLElement && (t.isContentEditable || t.closest('input, textarea, select') !== null)) return
      const s = useToy.getState()
      if (s.editing || s.cinematic || s.stage !== 'plan') return
      useInsight.getState().setLens(LENSES[n - 1].id)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  // the pill's box for AnchorFrame, so the Flow sentence never stands under it. Read from the layout offsets, not
  // getBoundingClientRect, which would catch the pill part way through its trayin scale (as LooksTray.tsx does)
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const host = el.offsetParent?.getBoundingClientRect()
      if (!host) return
      lensBox[0] = host.left + el.offsetLeft
      lensBox[1] = host.top + el.offsetTop
      lensBox[2] = lensBox[0] + el.offsetWidth
      lensBox[3] = lensBox[1] + el.offsetHeight
    }
    measure()
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('resize', measure)
      lensBox.fill(0)
    }
  }, [tucked])

  const on = LENSES.findIndex((l) => l.id === lens)
  const l = LENSES[on]
  const count = summary ? l.count(summary) : null
  const quiet = l.source.by === 'speakers' && !hasSpeaker

  if (tucked) return null
  return (
    <div ref={ref} className="lens" data-testid="lens-pill" style={cssVars({ '--on': on, '--n': LENSES.length })}>
      <div className="lens__seg" role="radiogroup" aria-label="What the heatmap shows">
        {LENSES.map((x, k) => (
          <button
            key={x.id}
            role="radio"
            aria-checked={x.id === lens}
            className={`lens__opt${x.id === lens ? ' on' : ''}`}
            onClick={() => setLens(x.id)}
            data-testid={`lens-${x.id}`}
            title={`${x.shows} (${k + 1})`}
          >
            <LensGlyph id={x.glyph} />
            <span>{x.label}</span>
          </button>
        ))}
      </div>
      <p className="lens__cap" key={l.id} aria-live="polite" data-testid="lens-caption">
        <i className="lens__key" style={{ background: swatch(l) }} aria-hidden="true" />
        {quiet ? (
          <span>No speaker out yet; put one in the yard</span>
        ) : (
          <span>
            {even ? <span data-testid="lens-even">{even.charAt(0).toUpperCase() + even.slice(1)}</span> : l.shows}
            {count !== null && (
              <>
                {' · '}
                <b>{count}</b> {l.counted}
              </>
            )}
            {' · illustrative'}
          </span>
        )}
      </p>
    </div>
  )
}
