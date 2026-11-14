// The host's cues on the timeline: one small round pin per cue under the event pins; a click selects it and shows Remove.
// Cues a few minutes apart would sit on each other, so pins are laid left to right with a gap: each one stays clickable.
import { useToy } from '../state/store'
import { PARTY_LENGTH_MIN, type Cue } from '../sim/types'
import { clockLabel } from '../sim/clock'
import { CUE_GLYPH, CUE_LABEL } from './cueGlyphs'
import { cssVars } from './cssVars'
import './cuepins.css'

/** a pin's width and the least gap between two pins, px */
const PIN = 16
const GAP = 3

/** each cue's x in px, in minute order, pushed right just enough that no two pins touch */
const layPins = (cues: readonly Cue[], pxPerMin: number) => {
  const order = [...cues].sort((a, b) => a.at - b.at)
  const out = new Map<string, number>()
  let last = -Infinity
  for (const c of order) {
    const x = Math.max(Math.min(c.at, PARTY_LENGTH_MIN) * pxPerMin, last + PIN + GAP)
    out.set(c.id, x)
    last = x
  }
  return out
}

export function CuePins({ pxPerMin }: { pxPerMin: number }) {
  const cues = useToy((s) => s.party.cues)
  const selected = useToy((s) => s.party.selectedCueId)
  const startMin = useToy((s) => s.party.startMin)
  const selectCue = useToy((s) => s.selectCue)
  const removeCue = useToy((s) => s.removeCue)
  if (!cues.length) return null
  const xs = layPins(cues, pxPerMin)
  return (
    <div className="cue-pins">
      {cues.map((c) => {
        const label = `${CUE_LABEL[c.kind](c)}, ${clockLabel(c.at, startMin)}`
        const sel = c.id === selected
        return (
          <span key={c.id} className={`cue-pin${sel ? ' sel' : ''}`} style={cssVars({ '--x': `${xs.get(c.id) ?? 0}px` })}>
            <button
              type="button"
              className="cue-pin__dot"
              data-testid="cue-pin"
              aria-label={label}
              aria-pressed={sel}
              title={label}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => selectCue(sel ? null : c.id)}
            >
              {CUE_GLYPH[c.kind](c)}
            </button>
            {sel && (
              <button type="button" className="cue-pin__remove" data-testid="cue-pin-remove" onPointerDown={(e) => e.stopPropagation()} onClick={() => removeCue(c.id)}>
                Remove
              </button>
            )}
          </span>
        )
      })}
    </div>
  )
}
