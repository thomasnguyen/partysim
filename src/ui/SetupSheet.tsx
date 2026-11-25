// The setup sheet: one printable page for party day. The plan with numbered markers, the run of show, the shopping list.
import { createPortal } from 'react-dom'
import { useEffect, useMemo } from 'react'
import { useToy } from '../state/store'
import { INK_DASH, INK_PAD, INK_STROKE, inkLines } from '../layout/ink'
import { siteOf, zoneName } from '../layout/derive'
import { dateLabel, formatClock } from '../sim/clock'
import { detailOf, lightsSays } from '../sim/runOfShow'
import { PRICES_CHECKED, about, lineDetail } from '../shop/catalog'
import { shoppingList } from '../shop/shopList'
import { MARKS, setupMarkers, type Marker } from '../shop/setupMarkers'
import { Sheet } from './icons'
import { isSheetBoot, useSheet } from './sheetOpen'
import mark from '../assets/brand/mark.png'
import './setupSheet.css'

/** marker radius in sheet px; the map's unit converts it to metres */
const R = 7.5

/** clear sheet px between two markers' discs, and between a disc and the map's edge: wider than the event ring's stroke */
const GAP = 6

/**
 * place the markers in order, each at the free point nearest its own spot: its spot if no placed disc is within two radii
 * plus GAP, else the first free point on rings of growing radius round it. Every candidate is clamped inside the frame
 * before it is tested, so a placed disc never crosses the edge and never comes closer than GAP to another. No randomness:
 * the same sheet always draws the same.
 */
function spread(ms: Marker[], unit: number, x0: number, y0: number, x1: number, y1: number): Marker[] {
  const min = (R * 2 + GAP) * unit
  const pad = (R + GAP) * unit
  const clampX = (x: number) => Math.min(Math.max(x, x0 + pad), x1 - pad)
  const clampY = (y: number) => Math.min(Math.max(y, y0 + pad), y1 - pad)
  const out: Marker[] = []
  const free = (x: number, y: number) => out.every((o) => Math.hypot(o.x - x, o.y - y) >= min)
  for (const m of ms) {
    const cx = clampX(m.x)
    const cy = clampY(m.y)
    let x = cx
    let y = cy
    // ring k sits k half-gaps out with 6k points on it; 60 rings reach past any map's far corner
    for (let k = 1; k <= 60 && !free(x, y); k++) {
      const steps = 6 * k
      for (let i = 0; i < steps; i++) {
        const a = 0.6 + (i / steps) * Math.PI * 2
        const qx = clampX(cx + Math.cos(a) * k * min * 0.5)
        const qy = clampY(cy + Math.sin(a) * k * min * 0.5)
        if (free(qx, qy)) {
          x = qx
          y = qy
          break
        }
      }
    }
    out.push({ ...m, x, y })
  }
  return out
}

/** a room name's size: as set, or shrunk to fit the room's width; 0 when it would be too small to read */
function roomFont(name: string, roomW: number, px: number): number {
  const fit = Math.min(px * 8.5, (roomW * 0.86) / (name.length * 0.56))
  return fit >= px * 5.5 ? fit : 0
}

function PlanMap({ markers }: { markers: Marker[] }) {
  const layout = useToy((s) => s.layout)
  const site = siteOf(layout)
  // frame the house and every marker, a margin round them, never past the site
  let minX = -INK_PAD
  let minY = -INK_PAD
  let maxX = layout.width + INK_PAD
  let maxY = layout.depth + INK_PAD
  for (const m of markers) {
    for (const q of [m, m.to ?? m]) {
      minX = Math.min(minX, q.x - 1.5)
      minY = Math.min(minY, q.y - 1.5)
      maxX = Math.max(maxX, q.x + 1.5)
      maxY = Math.max(maxY, q.y + 1.5)
    }
  }
  const x0 = Math.max(minX, site.x)
  const y0 = Math.max(minY, site.y)
  const w = Math.min(maxX, site.x + site.w) - x0
  const h = Math.min(maxY, site.y + site.d) - y0
  // the map hugs what it draws: the largest size that fits a 4.9 x 3.9 in box; px is one sheet px in metres
  const scale = Math.min((4.9 * 96) / w, (3.9 * 96) / h)
  const px = 1 / scale
  const inks = inkLines(layout)
  const placed = useMemo(() => spread(markers, px, x0, y0, x0 + w, y0 + h), [markers, px, x0, y0, w, h])
  return (
    <svg className="sheet__map" width={w * scale} height={h * scale} viewBox={`${x0} ${y0} ${w} ${h}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Plan of ${layout.name} with numbered set-up spots`} data-testid="setup-sheet-map">
      <rect className="sheet__yard" x={site.x} y={site.y} width={site.w} height={site.d} />
      {site.zones.map((z) => (
        <rect key={z.id} className={`sheet__zone sheet__zone--${z.kind}`} x={z.x} y={z.y} width={z.w} height={z.d} />
      ))}
      {site.zones.map((z) => {
        // name the big open zones (and a courtyard) in a corner, so the host knows which way the sheet faces
        if (z.kind !== 'street' && z.kind !== 'court' && !z.placeable) return null
        const zx = Math.max(z.x, x0)
        const zy = Math.max(z.y, y0)
        if (zx > x0 + w || zy > y0 + h) return null
        return (
          <text key={`name-${z.id}`} className="sheet__zonename" x={zx + px * 7} y={zy + px * 13} fontSize={px * 7.5} letterSpacing={px * 0.9}>
            {zoneName(z).toUpperCase()}
          </text>
        )
      })}
      {layout.rooms.map((r) => (
        <g key={r.id}>
          <rect className="sheet__room" x={r.x} y={r.y} width={r.w} height={r.d} />
          {roomFont(r.name, r.w, px) > 0 && (
            <text className="sheet__roomname" x={r.x + r.w / 2} y={r.y + r.d / 2} fontSize={roomFont(r.name, r.w, px)} textAnchor="middle" dominantBaseline="central">
              {r.name}
            </text>
          )}
        </g>
      ))}
      {inks.map((l, k) => (
        <line
          key={k}
          className="sheet__ink"
          x1={l.x1}
          y1={l.y1}
          x2={l.x2}
          y2={l.y2}
          strokeWidth={px * INK_STROKE[l.kind]}
          strokeDasharray={l.kind === 'door' ? `${px * INK_DASH[0]} ${px * INK_DASH[1]}` : undefined}
        />
      ))}
      {placed.map(
        (m) =>
          m.to && <line key={`run-${m.n}`} className="sheet__run" x1={m.x} y1={m.y} x2={m.to.x} y2={m.to.y} strokeWidth={px * 2} strokeDasharray={`${px * 1.5} ${px * 4}`} />,
      )}
      {placed.map((m) => (
        <g key={m.n} className={`sheet__pin sheet__pin--${m.kind === 'event' ? 'event' : 'thing'}`} data-testid={`setup-sheet-pin-${m.n}`}>
          <circle cx={m.x} cy={m.y} r={px * R} />
          <text x={m.x} y={m.y} fontSize={px * 9.5} textAnchor="middle" dominantBaseline="central">
            {m.n}
          </text>
        </g>
      ))}
    </svg>
  )
}

function Glyph({ kind }: { kind: Marker['kind'] }) {
  return (
    <svg className="sheet__glyph" width="14" height="14" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
      <path d={MARKS[kind].glyph} />
    </svg>
  )
}

/** the sheet itself: portalled to the body so print can hide the app and print only this */
function SetupSheet({ onBack }: { onBack: () => void }) {
  const layout = useToy((s) => s.layout)
  const party = useToy((s) => s.party)
  const props = useToy((s) => s.props)
  const yardProps = useToy((s) => s.yardProps)
  const lookId = useToy((s) => s.lookId)
  const budget = useToy((s) => s.budget)
  const events = party.events
  const cues = party.cues
  const { lines, total } = useMemo(() => shoppingList({ props, yardProps, layout, lookId, events, cues }), [props, yardProps, layout, lookId, events, cues])
  const markers = useMemo(
    () => setupMarkers({ layout, yardProps, attraction: party.attraction, events, startMin: party.startMin }),
    [layout, yardProps, party.attraction, events, party.startMin],
  )
  const rows = useMemo(() => [...events].sort((a, b) => a.at - b.at), [events])
  const clock = (m: number) => formatClock(party.startMin + m, { minutes: 'nonzero' })

  useEffect(() => {
    document.documentElement.classList.add('has-sheet')
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack()
    }
    window.addEventListener('keydown', key)
    return () => {
      document.documentElement.classList.remove('has-sheet')
      window.removeEventListener('keydown', key)
    }
  }, [onBack])

  return createPortal(
    <div className="sheet" data-testid="setup-sheet">
      <div className="sheet__bar">
        <button className="sheet__btn" onClick={onBack} data-testid="setup-sheet-back">
          Back
        </button>
        <button className="sheet__btn sheet__btn--main" onClick={() => window.print()} data-testid="setup-sheet-print">
          Print
        </button>
      </div>
      <article className="sheet__page">
        <header className="sheet__title">
          <div>
            <p className="sheet__kicker">Setup sheet</p>
            <h1>
              {/* a non-breaking space keeps "8 pm" together when the title wraps on a phone */}
              {dateLabel(party.date)}, {clock(0).replace(' ', '\u00a0')}
            </h1>
          </div>
          <p className="sheet__facts">
            {party.target} guests expected · {layout.name}
          </p>
        </header>

        <section className="sheet__mapwrap">
          <PlanMap markers={markers} />
          <div className="sheet__legend" data-testid="setup-sheet-legend">
            <h3>Set up before doors</h3>
            <ol>
              {markers.filter((m) => m.kind !== 'event').map((m) => (
                <li key={m.n} data-testid={`setup-sheet-legend-${m.n}`}>
                  <span className="sheet__num">{m.n}</span>
                  <Glyph kind={m.kind} />
                  <span>
                    {m.label}
                    {m.note && <small> · {m.note}</small>}
                  </span>
                  <span className="sheet__box" aria-hidden="true" />
                </li>
              ))}
            </ol>
            {markers.some((m) => m.kind === 'event') && <h3>Where it happens</h3>}
            <ol>
              {markers.filter((m) => m.kind === 'event').map((m) => (
                <li key={m.n} className="sheet__where" data-testid={`setup-sheet-legend-${m.n}`}>
                  <span className="sheet__num sheet__num--event">{m.n}</span>
                  <span>{m.label}</span>
                  <small>{m.note}</small>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section>
          <h2>Run of show</h2>
          <table className="sheet__table" data-testid="setup-sheet-show">
            <thead>
              <tr>
                <th>Time</th>
                <th>Event</th>
                <th>Run by</th>
                <th>Guests bring</th>
                <th>Cues</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{clock(0)}</td>
                <td>Doors open</td>
                <td />
                <td />
                <td />
              </tr>
              {rows.map((ev) => {
                const det = detailOf(ev)
                const cues = [det.music && `music: ${det.music}`, lightsSays(det.lights)].filter(Boolean).join(' · ')
                return (
                  <tr key={ev.id}>
                    <td>{clock(ev.at)}</td>
                    <td>{ev.label}</td>
                    <td>{det.runBy || 'You'}</td>
                    <td>{det.bring}</td>
                    <td>{cues}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>

        <section>
          <h2>Shopping list</h2>
          {lines.length === 0 ? (
            <p className="sheet__empty">Nothing to buy yet.</p>
          ) : (
            <ul className="sheet__shop" data-testid="setup-sheet-shop">
              {lines.map((l) => (
                <li key={l.key}>
                  <span className="sheet__box" aria-hidden="true" />
                  <span className="sheet__item">
                    {l.item.name} <small>{lineDetail(l)} · {l.item.retailer}</small>
                  </span>
                  <span className="sheet__cost">{about(l.cost)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="sheet__total" data-testid="setup-sheet-total">
            <span>Total, of about ${Math.round(budget).toLocaleString('en-US')} budget</span>
            <b>{about(total)}</b>
          </p>
          <p className="sheet__fine">Prices checked {PRICES_CHECKED}; they change.</p>
        </section>

        <footer className="sheet__foot">
          <img src={mark} alt="" width="16" height="16" /> Illustrative plan from PartySim
        </footer>
      </article>
    </div>,
    document.body,
  )
}

/** the button that opens it: the quiet glass pill in stage 3's top bar, or a caller's class (the shop sheet's chip) */
export function SetupSheetButton({ className = 'trailer-export' }: { className?: string }) {
  const setOpen = useSheet((s) => s.setOpen)
  return (
    <button className={className} onClick={() => setOpen(true)} data-testid="setup-sheet-open">
      <Sheet /> Setup sheet
    </button>
  )
}

/** the `?sheet=1` page: the sheet alone; Back goes to the app */
export function SheetPage() {
  return <SetupSheet onBack={() => location.assign(location.pathname)} />
}

/** the sheet over the HUD, when a button opened it */
export function SetupSheetHost() {
  const open = useSheet((s) => s.open)
  const setOpen = useSheet((s) => s.setOpen)
  if (!open || isSheetBoot()) return null
  return <SetupSheet onBack={() => setOpen(false)} />
}
