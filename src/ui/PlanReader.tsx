// The reading state on stage 1's drafting sheet: the uploaded picture printed onto the paper, a clay ghost with a
// pencil walking its edge, and the honest line under it. Nothing here is progress: the words say which phase is
// running and how long it has been; the ghost is company while the reader works.
import { useEffect, useRef, useState } from 'react'
import type { ReadPhase } from '../state/readPlan'
import { PHASE_WORDS } from './readFlow'
import { cssVars } from './cssVars'
import ghostA from '../assets/icons/ghostpencil.webp'
import ghostB from '../assets/icons/ghostpencil-up.webp'
import blueprint from '../assets/icons/blueprint.webp'
import './planreader.css'

export interface Reading {
  file: File
  /** the picture, when the browser can show it (a PDF has none until the reader rasterizes it) */
  src: string | null
  phase: ReadPhase
  startedAt: number
  /** the read came back well: the picture fades under the inked plan, then leaves */
  done?: boolean
}

/** the picture on the sheet and the ghost tracing it; `done` hands the sheet back to the line art */
export function ReadSheet({ reading }: { reading: Reading }) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 464, h: 228 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      if (r.width && r.height) setSize({ w: r.width, h: r.height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className={`readsheet readsheet--${reading.phase}${reading.done ? ' is-done' : ''}`} style={cssVars({ '--sw': `${size.w}px`, '--sh': `${size.h}px` })} data-testid="setup-reading" data-phase={reading.phase}>
      {reading.src ? (
        <img className="readsheet__pic" src={reading.src} alt="Your floor plan, as uploaded" draggable={false} />
      ) : (
        <div className="readsheet__file">
          <img src={blueprint} alt="" width={64} height={64} draggable={false} />
          <span>{reading.file.name}</span>
        </div>
      )}
      {!reading.done && (
        <>
          {/* the pencil line the ghost leaves: one loop of the sheet's edge, drawn and undrawn */}
          <svg className="readsheet__trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <rect x="5" y="7" width="90" height="86" rx="1.5" pathLength={1} vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="readsheet__ghost" aria-hidden="true">
            <img className="readsheet__frame readsheet__frame--a" src={ghostA} alt="" draggable={false} />
            <img className="readsheet__frame readsheet__frame--b" src={ghostB} alt="" draggable={false} />
          </div>
        </>
      )}
    </div>
  )
}

/** "Reading the rooms · 12 s · this takes 10 to 30 seconds": the phase, how long so far, and what to expect */
export function ReadLine({ reading }: { reading: Reading }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const s = Math.max(0, Math.floor((now - reading.startedAt) / 1000))
  const words = PHASE_WORDS[reading.phase]
  return (
    <span className="readline" aria-live="polite" data-testid="setup-reading-line">
      <span className="readline__row">
        <i className={`readline__dot readline__dot--${reading.phase}`} aria-hidden="true" />
        <span key={reading.phase} className="readline__words">
          {words.title} <em>· {s} s</em>
        </span>
      </span>
      <span key={`${reading.phase}-sub`} className="readline__sub">
        {words.sub}
      </span>
    </span>
  )
}
