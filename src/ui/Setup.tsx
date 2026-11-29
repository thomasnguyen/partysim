// Stage 1, "Your house": the plan (dropped as a picture and read, or a sample), the four room photos (local/photos.ts) and the night (nightFields.tsx).
import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { useToy } from '../state/store'
import { layouts } from '../layout/samples'
import { isHomePlan } from '../layout/homePlan'
import type { Layout, RoomKind } from '../layout/types'
import { KindGlyph, fitLabel } from '../editor/glyphs'
import { compilePlan } from '../editor/compile'
import { releaseUnderlay, useEditor } from '../editor/editorStore'
import { Plan } from '../plan/Plan'
import { courtsOf, levelOf, siteOf, zoneName } from '../layout/derive'
import { INK_DASH, INK_PAD, INK_STROKE, inkLines, inkUnit } from '../layout/ink'
import { parsePlanFile } from '../local/houseStorage'
import { SLOTS, usePhotos, type PhotoKind, type Photos } from '../local/photos'
import { previewBaseOf } from '../preview/manifest'
import { formatClock, nightsAway } from '../sim/clock'
import { INVENTED_NAMES, parseGuestList } from '../sim/names'
import { MAX_GUESTS } from '../sim/types'
import { dollars } from '../shop/catalog'
import { PLAN_FILE_ACCEPT, type ReadResult, type Underlay } from '../state/readPlan'
import { Camera, Check, ChevronDown, Pencil, Upload, X as XIcon } from './icons'
import { PHONE, useMedia } from './media'
import { BudgetPills, DatePills, GuestCount, StartPills, nightsAwayLabel } from './nightFields'
import { FROM_PICTURE, PHASE_WORDS, read, sampleFloorPlanFile, underlayFromFile, withDoubts } from './readFlow'
import { ReadStage, type Reading } from './PlanReader'
import { cssVars } from './cssVars'
import { DUR_ARRIVE, DUR_HERO, DUR_INSTANT } from './motion'
import { beginPlanInk, type InkTiming, type PlanMatch } from '../state/planInk'
import blueprintIcon from '../assets/icons/blueprint.webp'
import cameraIcon from '../assets/icons/camera.webp'
import './setup.css'

/**
 * Stage 1, "Your house": one screen over the dimmed, daylit house. The plan is the hero card; the photos are a
 * strip; the night is compact. Every field writes the same store fields the night's own controls use, so stage 2
 * opens already set. On a phone the three cards are an accordion, one open at a time, the plan first.
 *
 * Files dragged anywhere over the stage light both drop targets: the plan card takes a floor-plan picture (and
 * reads it), the photos card takes photos (and fills the empty frames).
 */

/** the editor unmounts this screen; coming back from it is not "entering the stage", so nothing arrives again */
let backFromEditor = false

type CardId = 'plan' | 'photos' | 'night'

export function Setup() {
  const [still] = useState(() => backFromEditor)
  useEffect(() => {
    backFromEditor = false
    return () => {
      backFromEditor = useToy.getState().editing
    }
  }, [])

  const phone = useMedia(PHONE)
  const [open, setOpen] = useState<CardId>('plan')
  const layout = useToy((s) => s.layout)
  const photos = usePhotos(previewBaseOf(layout))
  // the Polaroid under the pointer lights its place on the plan; the photos already in point at theirs as they land
  const [hot, setHot] = useState<PhotoKind | null>(null)
  const pinned = SLOTS.filter((s) => photos.srcOf(s.kind)).map((s) => s.kind)
  const plan = useToy((s) => s.plan)
  const date = useToy((s) => s.party.date)
  const target = useToy((s) => s.party.target)
  const away = nightsAway(date)
  const mine = layout.source === 'imported' && !!plan
  const nightOk = away >= 0 && target > 0

  // files over the stage: counted enters and leaves (children fire both), so the veil holds until the drag is gone
  const [dragging, setDragging] = useState(false)
  const drags = useRef(0)
  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes('Files')
  const onDragEnter = (e: DragEvent) => {
    if (!hasFiles(e)) return
    drags.current++
    setDragging(true)
  }
  const onDragLeave = (e: DragEvent) => {
    if (!hasFiles(e)) return
    drags.current = Math.max(0, drags.current - 1)
    if (!drags.current) setDragging(false)
  }
  const dropDone = () => {
    drags.current = 0
    setDragging(false)
  }

  const status: Record<CardId, string> = {
    // folded on a phone, the plan's header names the plan it is showing
    plan: mine ? 'My house' : layout.name,
    photos: `${photos.ready} of 4`,
    night: nightsAwayLabel(away),
  }
  const card = (id: CardId, i: number, label: string, children: ReactNode, wide = false) => (
    <Card id={id} i={i} label={label} status={id === 'plan' && !phone ? (mine ? 'your house' : 'sample') : status[id]} phone={phone} open={!phone || open === id} onOpen={() => setOpen(id)} wide={wide}>
      {children}
    </Card>
  )

  return (
    <div
      className={`stage-screen setup${still ? ' setup--still' : ''}${dragging ? ' is-dragging' : ''}`}
      data-testid="setup-screen"
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={(e) => hasFiles(e) && e.preventDefault()}
      onDrop={(e) => {
        // a drop that missed both cards: let go of the veil, nothing else
        e.preventDefault()
        dropDone()
      }}
    >
      <div className="stage-scrim" aria-hidden="true" />
      <div className="hero stage-hero">
        <h1>Start with your house.</h1>
        <p>The plan, a few photos, the night. Then watch it happen.</p>
      </div>
      <p className="setup__ready" data-testid="setup-readiness">
        <span className="on" style={cssVars({ '--i': 0 })}>
          Plan <Check className="tick" />
        </span>
        <i aria-hidden="true">·</i>
        <span className={photos.ready === 4 ? 'on' : ''} style={cssVars({ '--i': 1 })}>
          Photos {photos.ready} of 4{photos.ready === 4 && <Check className="tick" />}
        </span>
        <i aria-hidden="true">·</i>
        <span className={nightOk ? 'on' : ''} style={cssVars({ '--i': 2 })}>
          Night {nightOk ? <Check className="tick" /> : away < 0 ? 'needs a date' : 'needs guests'}
        </span>
      </p>
      <div className="setup__cards">
        {card('plan', 0, 'The plan', <PlanBody still={still} hot={hot} pinned={pinned} dragging={dragging} onDropped={dropDone} />, true)}
        <div className="setup__pair">
          {card('photos', 1, 'The photos', <PhotosBody photos={photos} onHot={setHot} dragging={dragging} onDropped={dropDone} />)}
          {card('night', 2, 'The night', <NightBody />)}
        </div>
      </div>
    </div>
  )
}

/** one card: a caps label with a right-aligned status, then the body; on a phone the label row opens it */
function Card({ id, i, label, status, phone, open, onOpen, wide, children }: { id: CardId; i: number; label: string; status: string; phone: boolean; open: boolean; onOpen: () => void; wide: boolean; children: ReactNode }) {
  const head = (
    <>
      <span>{label}</span>
      <small>{status}</small>
      {phone && <ChevronDown className="setup__chev" />}
    </>
  )
  return (
    <section className={`setup__card setup__card--${id}${wide ? ' wide' : ''}${open ? ' open' : ''}`} style={cssVars({ '--i': i })} data-testid={`setup-${id === 'plan' ? 'house' : id}`}>
      {phone ? (
        <button className="setup__head" aria-expanded={open} onClick={onOpen} data-testid={`setup-open-${id}`}>
          {head}
        </button>
      ) : (
        <p className="setup__head">{head}</p>
      )}
      {open && <div className="setup__body">{children}</div>}
    </section>
  )
}

/* ---------- the plan ---------- */

/** the one line the editor says about a picture it could not read, by the reader's reason */
const TRACE_NOTE: Record<Extract<ReadResult, { ok: false }>['reason'], string> = {
  unavailable: 'Reading pictures is not switched on here, so yours is under the plan as tracing paper. Drag the walls onto it.',
  unreadable: 'That did not read as a floor plan. It is under the plan as tracing paper; drag the walls to match it.',
  'too-large': 'The picture was too large to read, so it is under the plan as tracing paper. Drag the walls to match it.',
  failed: 'The reader did not answer. Your picture is under the plan as tracing paper; drag the walls to match it.',
}
const NO_PINS: readonly PhotoKind[] = []
const READ_NOTE = 'Your picture is under the plan. Check the things the reader was not sure of, then Done.'
/** the walls rising out of a read picture: longer than the cut into the night, this one is the moment */
const READ_INK: InkTiming = { hold: 0.45, paper: 0.5, fly: 2 }

function PlanBody({ still, hot, pinned, dragging, onDropped }: { still: boolean; hot: PhotoKind | null; pinned: readonly PhotoKind[]; dragging: boolean; onDropped: () => void }) {
  const layout = useToy((s) => s.layout)
  const plan = useToy((s) => s.plan)
  const setLayout = useToy((s) => s.setLayout)
  const applyPlan = useToy((s) => s.applyPlan)
  const loadPlan = useToy((s) => s.loadPlan)
  const setEditing = useToy((s) => s.setEditing)
  const file = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState<Reading | null>(null)
  const [over, setOver] = useState(false)
  // the read in flight; a result for an older one (cancelled, or traced instead) is dropped
  const run = useRef(0)
  // lets go of the read picture once the reading stage is done with it
  const held = useRef<(() => void) | null>(null)
  // back from the editor the plan is already drawn; picking another plan draws the new one in
  const artKey = `${layout.id}:${layout.walls.length}`
  const [firstKey] = useState(artKey)
  const mine = layout.source === 'imported' && !!plan
  const fromPicture = mine && plan.provenance === FROM_PICTURE
  const toCheck = fromPicture ? plan.corrections.length : 0
  // the user's own plan, drawn on its tile while a sample is showing
  const minePlan = useMemo(() => (plan ? levelOf(compilePlan(plan).layout, 0) : null), [plan])
  // the stage can leave under a read (the house's arrival takes the screen): let go of its picture then too
  useEffect(() => () => held.current?.(), [])
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(t)
  }, [error])

  /** open the editor on the picture as tracing paper (the current house is the plan to drag onto it) */
  const traceInstead = (underlay: Underlay, note: string) => {
    useEditor.getState().setTrace(underlay, note)
    setEditing(true)
  }

  /** a dropped or picked file: a plan file is loaded; a picture is read, and traced if it cannot be */
  const start = async (f: File | undefined) => {
    if (!f || reading) return
    setError(null)
    if (f.type === 'application/json' || f.name.endsWith('.json')) {
      const r = await parsePlanFile(f)
      if ('error' in r) return setError(r.error)
      const res = loadPlan(r.plan)
      if (!res.ok) setError(`Plan has problems: ${res.problems[0]}`)
      return
    }
    const id = ++run.current
    const local = await underlayFromFile(f)
    if (run.current !== id) return
    setReading({ file: f, pic: local, phase: 'preparing', startedAt: Date.now() })
    const result = await read(f, (phase) => run.current === id && setReading((r) => (r ? { ...r, phase } : r)))
    if (run.current !== id) return
    // the picture shown while reading is released once the sheet is done with it, unless it is the one kept as paper
    const release = (kept: Underlay | null) => local && local.src !== kept?.src && releaseUnderlay(local.src)
    held.current = null
    if (result.ok) {
      const res = loadPlan(withDoubts(result.plan, result.doubts))
      useEditor.getState().setTrace(result.underlay, READ_NOTE)
      if (!res.ok) {
        // the editor already opened on it (loadPlan does that for a plan guests cannot walk); the sheet is theirs now
        setReading(null)
        release(result.underlay)
        return
      }
      // the stage holds the picture until the walls have risen out of it (ReadStage calls finish)
      held.current = () => release(result.underlay)
      setReading((r) => (r ? { ...r, found: result.underlay } : r))
      return
    }
    setReading(null)
    const underlay = result.underlay ?? local
    release(underlay)
    if (underlay) return traceInstead(underlay, TRACE_NOTE[result.reason])
    setError(`${result.message} A PNG, JPG or WebP picture can still be traced by hand.`)
  }

  const cancel = () => {
    run.current++
    setReading(null)
  }

  /** the reading stage is over: stage 1 comes back with the new house on its sheet */
  const finish = () => {
    setReading(null)
    held.current?.()
    held.current = null
  }

  /** the walls rise out of the stage's sheet; null when there is no cut to play */
  const cut = (svg: SVGSVGElement) => {
    const s = useToy.getState()
    const m = s.reducedMotion || s.editing ? null : sheetMatch(svg, READ_INK)
    if (!m) return null
    beginPlanInk(m)
    return m.timing
  }

  const trace = () => {
    const r = reading
    if (!r) return
    cancel()
    void underlayFromFile(r.file).then((u) => (u ? traceInstead(u, 'You chose to trace it yourself. Drag the walls onto the picture; the scale is a guess until you fix one room.') : setError('That file has no picture to trace; PNG, JPG or WebP do.')))
  }

  const trySample = async () => {
    try {
      await start(await sampleFloorPlanFile())
    } catch {
      setError('The sample floor plan did not load.')
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setOver(false)
    onDropped()
    void start(e.dataTransfer.files?.[0])
  }

  const subline = reading
    ? null
    : mine
      ? `${fromPicture ? 'Read from your floor plan' : isHomePlan(layout.id) ? 'Starter plan' : 'Yours'} · ${layout.rooms.length} rooms${toCheck ? ` · ${toCheck} to check` : ''}`
      : `Fictional sample · ${layout.rooms.length} rooms`

  return (
    <>
      <div
        className={`setup__planart${reading ? ' is-reading' : ''}${dragging ? ' can-drop' : ''}${over ? ' is-over' : ''}`}
        style={cssVars({ '--draw-at': artKey === firstKey ? '290ms' : '0ms' })}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        data-testid="setup-plan-drop"
      >
        <i className="setup__tape" aria-hidden="true" />
        {/* on entering the stage the plan draws once the card has landed; a newly picked plan draws at once; while a
            picture is read the ink waits, and when the read lands the walls draw over the fading picture */}
        {!reading && <PlanLineArt key={artKey} layout={layout} draw={!(still && artKey === firstKey)} hot={hot} pinned={pinned} />}
        {reading && <ReadStage reading={reading} art={<PlanLineArt key={artKey} layout={layout} draw hot={null} pinned={NO_PINS} />} cut={cut} onTrace={trace} onDone={finish} />}
        {!reading && (
          <small className="setup__scale" aria-hidden="true">
            {layout.width.toFixed(0)} × {layout.depth.toFixed(0)} m
          </small>
        )}
        {dragging && !reading && (
          <div className="dropveil" aria-hidden="true">
            <img src={blueprintIcon} alt="" width={72} height={72} draggable={false} />
            <b>Drop your floor plan</b>
            <span>PNG, JPG, WebP or PDF</span>
          </div>
        )}
      </div>
      <div className="setup__planline">
        <div className="setup__plantext">
          {reading ? (
            <>
              <b>{reading.found ? 'Read from your picture' : 'Reading your floor plan'}</b>
              <span>{reading.found ? `${layout.rooms.length} rooms drawn` : PHASE_WORDS[reading.phase].title}</span>
            </>
          ) : (
            <>
              <b>{mine ? 'My house' : layout.name}</b>
              <span>{subline}</span>
            </>
          )}
        </div>
        {!reading && (
          <button className={`setup__btn${toCheck ? ' setup__btn--check' : ''}`} onClick={() => setEditing(true)} data-testid="setup-fix-plan">
            <Pencil /> {toCheck ? `Check ${toCheck} thing${toCheck === 1 ? '' : 's'}` : mine ? 'Fix the plan' : 'Edit the plan'}
          </button>
        )}
      </div>
      {/* three houses, one of them yours: the samples as toy tiles with their plans drawn on, and "My house" (a floor-plan
          picture dropped or picked, read into a plan; or the sample you are looking at, drawn over by hand) */}
      <div className={`houses${reading ? ' is-busy' : ''}`} role="radiogroup" aria-label="Which house" data-testid="setup-houses">
        {layouts.map((l, i) => {
          const on = !mine && l.id === layout.id
          return (
            <button key={l.id} role="radio" aria-checked={on} className={`house${on ? ' on' : ''}`} onClick={() => !on && !reading && setLayout(l.id)} style={cssVars({ '--i': i })} data-testid={`setup-plan-${l.id}`}>
              <span className="house__art">
                <Plan layout={l} size={64} />
              </span>
              <b>{l.name}</b>
              <small>Sample · {l.rooms.length} rooms</small>
            </button>
          )
        })}
        {plan && minePlan ? (
          <button role="radio" aria-checked={mine} className={`house house--mine${mine ? ' on' : ''}`} onClick={() => !mine && applyPlan(plan)} style={cssVars({ '--i': layouts.length })} data-testid="setup-plan-mine">
            <span className="house__art">
              <Plan layout={mine ? layout : minePlan} size={64} />
            </span>
            <b>My house</b>
            <small>{isHomePlan(plan.id) ? 'Starter plan' : 'Yours'} · {(mine ? layout : minePlan).rooms.length} rooms</small>
          </button>
        ) : (
          <div className={`house house--new${dragging ? ' can-drop' : ''}`} style={cssVars({ '--i': layouts.length })} data-testid="setup-plan-new">
            <img className="house__mark" src={blueprintIcon} alt="" width={48} height={48} draggable={false} />
            <b>Drop your floor plan</b>
            <small>a picture or a PDF</small>
            <span className="house__ways">
              <button onClick={() => file.current?.click()} disabled={!!reading} data-testid="setup-plan-import">
                <Upload /> Choose a file
              </button>
              <button onClick={() => setEditing(true)} disabled={!!reading} data-testid="setup-plan-draw">
                <Pencil /> Draw it
              </button>
            </span>
          </div>
        )}
        <input ref={file} type="file" accept={`${PLAN_FILE_ACCEPT},application/json,.json`} hidden onChange={(e) => (void start(e.target.files?.[0]), (e.target.value = ''))} data-testid="setup-plan-file" />
      </div>
      {/* an error takes this line's place for its five seconds, so the plan card does not grow up over the headline */}
      {!mine && !reading && !error && (
        <button className="setup__trysample" onClick={() => void trySample()} data-testid="setup-plan-sample-picture">
          No plan handy? Try a sample floor plan picture <span aria-hidden="true">→</span>
        </button>
      )}
      {error && (
        <p className="setup__error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

/** what a photo slot points at on the sheet: a room by kind; the front and back photos take the yard band along that edge */
const PIN_ROOM: Partial<Record<PhotoKind, RoomKind>> = { living: 'living', dining: 'dining' }

/** the plan as ink on paper: rooms as faint washes with their names lettered on (or their kind's mark when the name will
 * not fit), walls as strokes, windows as sills, doorways as dotted thresholds; draws itself in. The pins are the gold
 * washes a Polaroid lights up: on landing, and under the pointer. */
function PlanLineArt({ layout, draw, hot, pinned }: { layout: Layout; draw: boolean; hot: PhotoKind | null; pinned: readonly PhotoKind[] }) {
  const inks = inkLines(layout)
  const walls = inks.filter((l) => l.kind !== 'door')
  const doors = inks.filter((l) => l.kind === 'door')
  const n = Math.max(1, walls.length)
  const px = inkUnit(layout)
  const slotIndex = (k: PhotoKind) => SLOTS.findIndex((s) => s.kind === k)
  const pins: { key: string; kind: PhotoKind; x: number; y: number; w: number; h: number }[] = []
  for (const r of layout.rooms) {
    const k = (Object.keys(PIN_ROOM) as PhotoKind[]).find((k) => PIN_ROOM[k] === r.kind)
    if (k) pins.push({ key: r.id, kind: k, x: r.x, y: r.y, w: r.w, h: r.d })
  }
  const band = INK_PAD + px * 6
  pins.push({ key: 'back', kind: 'back', x: -INK_PAD, y: -band, w: layout.width + INK_PAD * 2, h: band })
  pins.push({ key: 'front', kind: 'front', x: -INK_PAD, y: layout.depth, w: layout.width + INK_PAD * 2, h: band })
  return (
    <svg
      className={`planart${draw ? ' draw' : ''}`}
      viewBox={`${-INK_PAD} ${-INK_PAD} ${layout.width + INK_PAD * 2} ${layout.depth + INK_PAD * 2}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Floor plan of ${layout.name}`}
      data-testid="setup-plan-art"
    >
      <g className="planart__rooms">
        {layout.rooms.map((r) => (
          <rect key={r.id} x={r.x} y={r.y} width={r.w} height={r.d} />
        ))}
      </g>
      <g className="planart__pins">
        {pins.map((p) => (
          <rect key={p.key} className={`${pinned.includes(p.kind) ? 'pin' : ''}${hot === p.kind ? ' is-hot' : ''}`} x={p.x} y={p.y} width={p.w} height={p.h} style={cssVars({ '--i': slotIndex(p.kind) })} />
        ))}
      </g>
      <g className="planart__doors">
        {doors.map((l, k) => (
          <line key={k} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} strokeWidth={px * INK_STROKE.door} strokeDasharray={`${px * INK_DASH[0]} ${px * INK_DASH[1]}`} />
        ))}
      </g>
      <g className="planart__names">
        {layout.rooms.map((r, k) => {
          const cx = r.x + r.w / 2
          const cy = r.y + r.d / 2
          const fit = fitLabel(r.name, r.w / px, 12.5, 10)
          const fs = fit.fs * px
          const style = cssVars({ '--i': k })
          if (!fit.fits || fit.lines.length * fs * 1.25 > r.d * 0.9) {
            // a room too small for its name carries its kind's mark instead, so no room on the sheet is blank
            const size = Math.min(px * 14, r.w * 0.6, r.d * 0.6)
            return (
              <g key={r.id} className="planart__glyph" style={style}>
                <KindGlyph kind={r.kind} x={cx} y={cy} size={size} />
              </g>
            )
          }
          return (
            <text key={r.id} x={cx} y={cy} fontSize={fs} textAnchor="middle" dominantBaseline="central" style={style}>
              {fit.lines.length === 1
                ? fit.lines[0]
                : fit.lines.map((line, j) => (
                    <tspan key={j} x={cx} dy={j === 0 ? -fs * 0.62 : fs * 1.24}>
                      {line}
                    </tspan>
                  ))}
            </text>
          )
        })}
        {/* an open-air court is lettered like a room, in the same hand */}
        {courtsOf(siteOf(layout)).map((z, k) => {
          const fit = fitLabel(zoneName(z), z.w / px, 12.5, 10)
          if (!fit.fits) return null
          return (
            <text key={z.id} x={z.x + z.w / 2} y={z.y + z.d / 2} fontSize={fit.fs * px} textAnchor="middle" dominantBaseline="central" style={cssVars({ '--i': layout.rooms.length + k })}>
              {fit.lines.join(' ')}
            </text>
          )
        })}
      </g>
      <g className="planart__walls">
        {walls.map((l, k) => (
          <line key={k} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} pathLength={1} className={l.kind === 'sill' ? 'sill' : undefined} strokeWidth={px * INK_STROKE[l.kind]} style={cssVars({ '--i': k / n })} />
        ))}
      </g>
    </svg>
  )
}



/**
 * Where the sheet's plan sits on screen, for the cut into the night (state/planInk.ts): the svg's scale and where plan
 * (0, 0) lands (its viewBox is plan metres, fitted xMidYMid meet), and the paper round it; null when no sheet shows.
 */
export function sheetMatch(svg = document.querySelector<SVGSVGElement>('[data-testid="setup-plan-art"]'), timing: InkTiming = { hold: DUR_INSTANT / 1000, paper: DUR_ARRIVE / 1000, fly: DUR_HERO / 1000 }): PlanMatch | null {
  const paper = svg?.closest<HTMLElement>('.setup__planart')
  const canvas = document.querySelector('canvas')
  if (!svg || !paper || !canvas) return null
  const vb = svg.viewBox.baseVal
  const r = svg.getBoundingClientRect()
  const p = paper.getBoundingClientRect()
  const c = canvas.getBoundingClientRect()
  if (!vb.width || !vb.height || r.width < 40 || r.height < 40) return null
  const scale = Math.min(r.width / vb.width, r.height / vb.height)
  return {
    scale,
    x: r.left - c.left + (r.width - vb.width * scale) / 2 - vb.x * scale,
    y: r.top - c.top + (r.height - vb.height * scale) / 2 - vb.y * scale,
    sheet: { x: p.left - c.left, y: p.top - c.top, w: p.width, h: p.height, r: parseFloat(getComputedStyle(paper).borderTopLeftRadius) || 0 },
    timing,
  }
}

/* ---------- the photos ---------- */

function PhotosBody({ photos, onHot, dragging, onDropped }: { photos: Photos; onHot: (kind: PhotoKind | null) => void; dragging: boolean; onDropped: () => void }) {
  // the photos that arrived in this sitting develop in their frames; the ones already here are just there
  const [fresh, setFresh] = useState<Partial<Record<PhotoKind, number>>>({})
  const [over, setOver] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), 4000)
    return () => clearTimeout(t)
  }, [note])

  const add = async (kind: PhotoKind, f: File | undefined) => {
    if (!f) return
    await photos.put(kind, f)
    setFresh((m) => ({ ...m, [kind]: Date.now() }))
  }
  /** a handful of photos dropped on the card fill the empty frames in order, front to back */
  const addMany = async (files: FileList | null) => {
    const list = Array.from(files ?? []).filter((f) => f.type.startsWith('image/'))
    if (!list.length) return
    const empty = SLOTS.filter((s) => !photos.srcOf(s.kind) || photos.removable(s.kind)).map((s) => s.kind)
    const targets = empty.length ? empty : SLOTS.map((s) => s.kind)
    const n = Math.min(list.length, targets.length)
    for (let i = 0; i < n; i++) await add(targets[i], list[i])
    if (list.length > n) setNote(`Four frames: the first ${n} went in.`)
  }

  return (
    <>
      <p className="setup__help">Four rooms the guests will walk through.</p>
      <div
        className={`slots${dragging ? ' can-drop' : ''}${over ? ' is-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOver(false)
          onDropped()
          void addMany(e.dataTransfer.files)
        }}
        data-testid="setup-photos-drop"
      >
        {SLOTS.map((s, i) => (
          <Slot key={s.kind} i={i} tilt={TILT[i % TILT.length]} label={s.label} short={s.short} kind={s.kind} src={photos.srcOf(s.kind)} fresh={fresh[s.kind]} removable={photos.removable(s.kind)} onFile={(k, f) => void add(k, f)} onRemove={photos.drop} onHot={onHot} onDropped={onDropped} />
        ))}
        {dragging && (
          <div className="dropveil dropveil--photos" aria-hidden="true">
            <img src={cameraIcon} alt="" width={64} height={64} draggable={false} />
            <b>Drop photos here</b>
            <span>they fill the empty frames</span>
          </div>
        )}
      </div>
      <p className={`setup__note${photos.error ? ' is-error' : ''}`} role={photos.error ? 'alert' : undefined}>
        {photos.error ?? note ?? 'Photos stay on this device.'}
      </p>
    </>
  )
}

/** each Polaroid leans its own way, like four pulled from a drawer */
const TILT = [-2.4, 1.6, -1.2, 2.2]

function Slot({ i, tilt, label, short, kind, src, fresh, removable, onFile, onRemove, onHot, onDropped }: { i: number; tilt: number; label: string; short: string; kind: PhotoKind; src: string | null; fresh?: number; removable: boolean; onFile: (kind: PhotoKind, f: File | undefined) => void; onRemove: (kind: PhotoKind) => void; onHot: (kind: PhotoKind | null) => void; onDropped: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div className={`slot${fresh ? ' is-fresh' : ''}`} style={cssVars({ '--i': i, '--tilt': `${tilt}deg` })} onPointerEnter={() => onHot(kind)} onPointerLeave={() => onHot(null)}>
      <button
        className={`slot__frame${src ? ' has' : ''}${over ? ' over' : ''}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          // dropped on one frame: that frame, whatever is in it
          e.preventDefault()
          e.stopPropagation()
          setOver(false)
          onDropped()
          onFile(kind, e.dataTransfer.files?.[0])
        }}
        aria-label={src ? `${label} photo, replace` : `Add a ${label.toLowerCase()} photo`}
        title={label}
        data-testid={`setup-photo-${kind}`}
      >
        <span className="slot__pic">
          {src ? (
            // keyed on the photo so a new one develops from dark; the key carries the drop time so a replaced photo does too
            <img key={`${src.length}:${fresh ?? 0}`} className={fresh ? 'develop' : undefined} src={src} alt={`${label}, as photographed`} draggable={false} />
          ) : (
            <span className="slot__empty">
              <Camera size={18} strokeWidth={1.3} />
            </span>
          )}
        </span>
        <span className="slot__label">{short}</span>
        {src && (
          <span className={`slot__ok${fresh ? ' is-fresh' : ''}`} aria-hidden="true">
            <Check className="tick" />
          </span>
        )}
      </button>
      {removable && (
        <button className="slot__x" onClick={() => onRemove(kind)} aria-label={`Remove the ${label.toLowerCase()} photo`}>
          <XIcon />
        </button>
      )}
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => (onFile(kind, e.target.files?.[0]), (e.target.value = ''))} />
    </div>
  )
}

/* ---------- the night ---------- */

/** "Saturday, Nov 14": the date as a host says it; the input underneath is for changing it */
function dateWords(iso: string) {
  const d = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(d.getTime())) return 'Pick a night'
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
}

function NightBody() {
  const names = useToy((s) => s.party.guestNames)
  const budget = useToy((s) => s.budget)
  const date = useToy((s) => s.party.date)
  const startMin = useToy((s) => s.party.startMin)
  const target = useToy((s) => s.party.target)
  const setNames = useToy((s) => s.setGuestNames)
  const [text, setText] = useState(() => names.join('\n'))
  // a list typed elsewhere (the timeline, a script) shows up here too
  useEffect(() => setText(names.join('\n')), [names])
  const parsed = parseGuestList(text, 1000)

  return (
    <>
      <p className="setup__date" aria-live="polite">
        <b>{dateWords(date)}</b>
        <span>from {formatClock(startMin, { minutes: 'nonzero' })}</span>
      </p>
      <div className="sfield sfield--pills">
        <span>Which night</span>
        <DatePills testid="setup-date" />
      </div>
      <div className="sfield sfield--pills">
        <span>Doors open</span>
        <StartPills testid="setup-start" />
      </div>
      <div className="setup__guests" style={cssVars({ '--fill': `${(target / MAX_GUESTS) * 100}%` })}>
        <GuestCount className="sfield sfield--count" label="Guests" testid="setup-guest-count" />
      </div>
      <textarea
        className="sfield__names"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => setNames(parsed)}
        placeholder={`Guest list: paste names, one per line or with commas\n${INVENTED_NAMES.slice(0, 2).join('\n')}`}
        rows={2}
        spellCheck={false}
        aria-label="Guest list"
        data-testid="setup-guest-names"
      />
      <div className="sfield sfield--pills sfield--budget">
        <span>
          Decor budget <b data-testid="setup-budget">{dollars(budget)}</b>
        </span>
        <BudgetPills testid="setup-budget-pills" />
      </div>
    </>
  )
}
