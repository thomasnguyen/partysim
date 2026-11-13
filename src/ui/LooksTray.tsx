// The three one-tap looks (shop/looks.ts) as cards in the rail's Looks tray.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useToy } from '../state/store'
import { siteOf } from '../layout/derive'
import { LOOKS, lookTotal, type LookId } from '../shop/looks'
import { dollars } from '../shop/catalog'
import { clearLook, toggleLook } from '../state/lookActions'
import pumpkinPng from '../assets/icons/pumpkin.webp'
import candlesPng from '../assets/icons/candles.webp'
import ghostPng from '../assets/icons/ghost.webp'
import fogPng from '../assets/icons/fog.webp'
import animatronicPng from '../assets/icons/animatronic.webp'
import { Check } from './icons'
import { cover } from './anchorBridge'
import { cssVars } from './cssVars'
import './looks.css'

/** a toy in the still: which icon, where its base sits (% of the 72 px box), its height, a tilt, its stacking */
type Piece = [src: string, x: number, y: number, h: number, rot: number, z: number]

/** small arrangements of the generated toy set, one per look */
const STILLS: Record<LookId, Piece[]> = {
  'pumpkin-patch': [
    [candlesPng, 74, 78, 50, 4, 1],
    [pumpkinPng, 36, 96, 62, -6, 2],
    [pumpkinPng, 78, 100, 38, 8, 3],
  ],
  graveyard: [
    [fogPng, 50, 100, 46, 0, 1],
    [ghostPng, 46, 88, 74, -4, 2],
    [pumpkinPng, 82, 102, 30, 6, 3],
  ],
  'full-haunt': [
    [animatronicPng, 30, 86, 84, -3, 1],
    [ghostPng, 72, 74, 50, 6, 2],
    [fogPng, 56, 104, 40, 0, 3],
    [candlesPng, 86, 102, 34, 0, 4],
    [pumpkinPng, 46, 104, 34, -8, 5],
  ],
}

/** a card's one line must fit one line at 168 px; the full line stays in the title */
const SHORT: Partial<Record<LookId, string>> = { graveyard: 'Graves, ghosts, fog' }

function Still({ id }: { id: LookId }) {
  return (
    <span className="look__still" aria-hidden>
      {STILLS[id].map(([src, x, y, h, rot, z], i) => (
        <img
          key={i}
          src={src}
          alt=""
          draggable={false}
          style={cssVars({ '--x': `${x}%`, '--y': `${y}%`, '--h': `${h}%`, '--rot': `${rot}deg`, '--hop': i, zIndex: z })}
        />
      ))}
    </span>
  )
}

/**
 * Three one-tap looks for the house. A card dresses the rooms, the porch and the yard; tapping the lit card
 * again puts back what was there before; Clear strips the house bare. Mount inside the rail's `.tray--looks`.
 */
export function LooksTray() {
  const layout = useToy((s) => s.layout)
  const lookId = useToy((s) => s.lookId)
  const budget = useToy((s) => s.budget)
  // the tray's box for AnchorFrame, so a place tag under it hides instead of peeking out at its edge. Read from the
  // layout offsets, not getBoundingClientRect, which would catch the tray part way through its trayin scale
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const tray = ref.current?.parentElement
    if (!tray) return
    const measure = () => {
      const host = tray.offsetParent?.getBoundingClientRect()
      if (!host) return
      cover[0] = host.left + tray.offsetLeft
      cover[1] = host.top + tray.offsetTop
      cover[2] = cover[0] + tray.offsetWidth
      cover[3] = cover[1] + tray.offsetHeight
    }
    measure()
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('resize', measure)
      cover.fill(0)
    }
  }, [])
  const totals = useMemo(() => {
    const site = siteOf(layout)
    return Object.fromEntries(LOOKS.map((l) => [l.id, lookTotal(l.build(layout, site), layout, l.id)])) as Record<LookId, number>
  }, [layout])

  return (
    <div className="looks" data-testid="looks-tray" ref={ref}>
      <div className="looks__cards">
        {LOOKS.map((l, i) => {
          const on = lookId === l.id
          return (
            <div key={l.id} className="look-col">
              <button
                className={`look${on ? ' on' : ''}`}
                aria-pressed={on}
                data-testid={`look-${l.id}`}
                onClick={() => toggleLook(l.id)}
                title={l.line}
                style={cssVars({ '--i': i })}
              >
                {on && (
                  <span className="look__applied" data-testid="look-applied">
                    <Check size={10} strokeWidth={2.24} /> Applied
                  </span>
                )}
                <Still id={l.id} />
                <span className="look__text">
                  <span className="look__name">{l.name}</span>
                  <span className="look__line">{SHORT[l.id] ?? l.line}</span>
                  <span className="look__price">about ${totals[l.id].toLocaleString('en-US')}</span>
                  <span className={`look__fit${totals[l.id] > budget ? ' over' : ''}`} data-testid={`look-fit-${l.id}`} title="The look with the reaper, before game supplies">
                    {totals[l.id] > budget ? `${dollars(totals[l.id] - budget)} over your ${dollars(budget)}` : `fits your ${dollars(budget)}`}
                  </span>
                </span>
              </button>
              {on && <span className="look__undo">Tap again to undo</span>}
            </div>
          )
        })}
      </div>
      {/* the undo hint hangs under the active card in this row; Clear takes the corner the hint is not in */}
      <p className={`looks__foot${lookId === LOOKS[LOOKS.length - 1].id ? ' flip' : ''}`}>
        <span>{lookId ? '' : 'One tap dresses the house and yard.'}</span>
        <button className="looks__clear" onClick={clearLook} data-testid="look-clear">
          Clear
        </button>
      </p>
    </div>
  )
}
