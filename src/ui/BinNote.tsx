// "Binned · Undo": the note over the spot where a toy carried off the house was let go (scene/propDrag.ts bins it). It
// stands for BIN_NOTE_MS with a hairline running down the time left; Undo puts the toy back where it stood.
import { useLayoutEffect, useRef } from 'react'
import { BIN_NOTE_MS, undoBin, useBin } from '../scene/propDrag'
import { registerAnchor, type Anchor } from './anchorBridge'
import { RotateLeft } from './icons'
import { cssVars } from './cssVars'
import './tags.css'
import './binnote.css'

export function BinNote() {
  const binned = useBin((s) => s.binned)
  if (!binned) return null
  return <Note key={binned.n} at={binned.at} />
}

function Note({ at }: { at: [number, number] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [x, y] = at
  useLayoutEffect(() => {
    const a: Anchor = { el: ref.current, point: [x, y], height: 0.2, flip: { top: 96, bottom: 120, height: 0.2, lift: 12, stay: true } }
    const off = registerAnchor(a)
    return () => {
      off()
      a.el = null
      a.point = null
    }
  }, [x, y])
  return (
    <div ref={ref} className="tag-anchor" style={{ opacity: 0 }}>
      <div className="tag open binnote" data-testid="prop-bin-note" style={cssVars({ '--bin-ms': `${BIN_NOTE_MS}ms` })}>
        <span className="tag__name">Binned</span>
        <button type="button" className="tag__btn" data-testid="prop-bin-undo" onClick={undoBin}>
          <RotateLeft />
          Undo
        </button>
        <span className="binnote__time" aria-hidden />
      </div>
    </div>
  )
}
