// The correction editor panel: fix an inferred plan without code.
// Mounted by the HUD while useToy(s => s.editing) is true. Every edit compiles; clean compiles preview
// quietly in the 3D house, Done commits with the arrival beat.
import { useEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import type { HousePlan, PlanOpening, PlanProblem, PlanRoom } from '../layout/plan'
import type { Layout, RoomKind } from '../layout/types'
import { downloadPlan, parsePlanFile } from '../local/houseStorage'
import { underlayFromFile } from '../ui/readFlow'
import { cssVars } from '../ui/cssVars'
import { planFromLayout } from './compile'
import { useEditor, useWorking, workingPlan, type Trace } from './editorStore'
import { addUpstairs, deleteBlocker, deleteOpening, deleteRoom, mergeCandidates, mergeRooms, patchOpening, patchRoom, setMargin, splitRoom } from './ops'
import { PlanEditor } from './PlanEditor'
import { Chevron, DoorAdd, Download, KIND_LABEL, Merge, Redo, SplitH, SplitV, Tick, Trash, Undo, UploadGlyph } from './glyphs'
import tracingPaperIcon from '../assets/icons/tracingpaper.webp'
import './editor.css'

const KINDS = Object.keys(KIND_LABEL) as RoomKind[]
const PREVIEW_MS = 80

/** this editing session (one editor is open at a time): the house to put back on close, the draft to reset to, and
 * whether the owner left on purpose (Done, or a sample) so closing must not undo it. Not render state. */
const session: { left: boolean; original: Layout | null; draft: HousePlan | null } = { left: false, original: null, draft: null }

export default function Editor() {
  const working = useEditor((s) => s.working)
  const ready = !!working

  // open: the user's plan, or the sample they are looking at as an editable plan
  useEffect(() => {
    const t = useToy.getState()
    const seed = t.plan ?? planFromLayout(t.house)
    session.original = t.house
    session.draft = t.draft ?? seed
    session.left = false
    useEditor.getState().open(seed)
    return () => {
      // closed without Done: put the house back the way it was
      if (!session.left && session.original) useToy.getState().previewHouse(session.original)
      // forget this session so the next open never renders (or previews) a stale plan
      useEditor.getState().close()
    }
  }, [])

  if (!ready) return null
  return <Panel />
}

function Panel() {
  const plan = useWorking()
  const level = useEditor((s) => s.level)
  const problems = useEditor((s) => s.problems)
  const lastGood = useEditor((s) => s.lastGoodLayout)
  const seed = useEditor((s) => s.seed)
  const past = useEditor((s) => s.past)
  const future = useEditor((s) => s.future)
  const tool = useEditor((s) => s.tool)
  const notice = useEditor((s) => s.notice)
  const trace = useEditor((s) => s.trace)
  const ed = useEditor.getState
  const [shake, setShake] = useState(0)
  const [importError, setImportError] = useState<string | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const picture = useRef<HTMLInputElement>(null)
  const problemsRef = useRef<HTMLDivElement>(null)
  const dirty = useRef(false)

  const fatal = problems.filter((p) => p.fatal)
  const warnings = problems.filter((p) => !p.fatal)

  // live preview: clean compiles only, debounced; a broken plan keeps the last good house on screen
  useEffect(() => {
    if (plan !== seed) dirty.current = true
    if (!dirty.current || fatal.length || !lastGood) return
    const t = setTimeout(() => useToy.getState().previewHouse(lastGood), PREVIEW_MS)
    return () => clearTimeout(t)
  }, [plan, seed, lastGood, fatal.length])

  // ⌘Z / ⇧⌘Z (Ctrl on other systems); Escape drops the door tool, then the selection
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      const typing = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault()
        if (e.shiftKey) ed().redo()
        else ed().undo()
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y' && !typing) {
        e.preventDefault()
        ed().redo()
      } else if (e.key === 'Escape') {
        if (ed().tool !== 'select') ed().setTool('select')
        else ed().select(null)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [ed])

  const done = () => {
    if (fatal.length) {
      setShake((n) => n + 1)
      ed().flag({ roomId: fatal[0].roomId, openingId: fatal[0].openingId })
      problemsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      return
    }
    const r = useToy.getState().applyPlan(plan)
    if (!r.ok) return setShake((n) => n + 1)
    session.left = true
    useToy.getState().setEditing(false)
  }

  const onImport = async (f: File | undefined) => {
    if (!f) return
    setImportError(null)
    const r = await parsePlanFile(f)
    if ('error' in r) return setImportError(r.error)
    const res = useToy.getState().loadPlan(r.plan)
    // a plan with problems still opens here so the owner can fix it; it reaches the 3D house on Done
    if (!res.ok) setImportError(`Imported, with ${res.problems.length} problem${res.problems.length === 1 ? '' : 's'} to fix before it can go in the house.`)
    else session.original = useToy.getState().house
    session.draft = r.plan
    dirty.current = false
    ed().open(r.plan)
  }

  /** a picture laid under the plan with no reading: the owner traces it by hand */
  const onPicture = async (f: File | undefined) => {
    if (!f) return
    setImportError(null)
    const u = await underlayFromFile(f)
    if (!u) return setImportError('That file is not a picture this browser can show. PNG, JPG or WebP work.')
    ed().setTrace(u, 'Your picture is under the plan as tracing paper. Drag the walls onto it; the scale is a guess until you fix one room.')
    ed().setTool('trace')
  }

  const upstairs = plan.rooms.some((r) => r.level === 1)
  const hint =
    tool === 'addDoor' ? 'Tap a wall to put a door there.'
    : tool === 'trace' ? 'Drag anywhere to slide the picture under the walls.'
    : level === 1 ? 'Upstairs is plan only, not rendered.'
    : 'Drag a wall to resize. Tap a room to edit it.'

  return (
    <aside className="ed" aria-label="Edit my house" data-testid="editor">
      <header className="ed__head">
        <h2 className="ed__title">My house</h2>
        <div className="ed__seg" role="group" aria-label="Floor">
          {[0, 1].map((l) => (
            <button key={l} aria-pressed={level === l} onClick={() => ed().setLevel(l)} data-testid={`editor-level-${l}`}>
              {l === 0 ? 'Ground floor' : 'Upstairs'}
            </button>
          ))}
        </div>
        <button
          key={shake}
          className={`ed__done${fatal.length ? ' is-blocked' : ''}${shake ? ' shake' : ''}`}
          aria-disabled={fatal.length > 0}
          onClick={done}
          data-testid="editor-done"
          title={fatal.length ? `Fix ${fatal.length} problem${fatal.length === 1 ? '' : 's'} first` : 'Put this plan in the 3D house'}
        >
          Done
        </button>
      </header>

      <div className="ed__body">
        <div className="ed__tools">
          <button className={`ed-btn${tool === 'addDoor' ? ' is-on' : ''}`} aria-pressed={tool === 'addDoor'} onClick={() => ed().setTool(tool === 'addDoor' ? 'select' : 'addDoor')} data-testid="editor-add-door">
            <DoorAdd /> Add door
          </button>
          <span className="ed__hint">{hint}</span>
          <span className="ed__spacer" />
          <button className="ed-btn ed-btn--icon" onClick={() => ed().undo()} disabled={!past.length} data-testid="editor-undo" title="Undo (⌘Z)" aria-label="Undo">
            <Undo />
          </button>
          <button className="ed-btn ed-btn--icon" onClick={() => ed().redo()} disabled={!future.length} data-testid="editor-redo" title="Redo (⇧⌘Z)" aria-label="Redo">
            <Redo />
          </button>
        </div>

        {trace && <TraceBar trace={trace} />}

        <div className="ed__plan">
          <PlanEditor />
          {level === 1 && !upstairs && (
            <div className="ed__empty">
              <p>No upstairs in this plan.</p>
              <button
                className="ed-btn"
                onClick={() => {
                  const r = addUpstairs(plan)
                  if ('error' in r) return ed().say(r.error)
                  ed().commit(r.plan)
                  ed().select({ kind: 'room', id: r.id! })
                }}
              >
                Sketch an upstairs
              </button>
            </div>
          )}
          {fatal.length > 0 && <div className="ed__stale">Fix {fatal.length} problem{fatal.length === 1 ? '' : 's'} to preview</div>}
        </div>
        {notice && <p className="ed__notice">{notice}</p>}

        <Inspector />

        <section className="ed__problems" ref={problemsRef} data-testid="editor-problems" key={`p${shake}`} data-shake={shake > 0 || undefined}>
          {!problems.length ? (
            <p className="ed__ok">
              <Tick /> Guests can walk this house.
            </p>
          ) : (
            <h3 className="ed__problemshead">
              {fatal.length ? 'Fix before Done' : 'Worth a look'} <small>{problems.length}</small>
            </h3>
          )}
          {[...fatal, ...warnings].map((p, i) => (
            <ProblemRow key={i} p={p} />
          ))}
        </section>

        <Yard />
        <Guesses />

        <footer className="ed__files">
          <button className="ed-link" onClick={() => session.draft && ed().commit(session.draft)} data-testid="editor-reset">
            Reset to draft
          </button>
          <button className="ed-link" onClick={() => picture.current?.click()} data-testid="editor-trace-picture">
            <UploadGlyph /> Trace a picture
          </button>
          <button className="ed-link" onClick={() => file.current?.click()} data-testid="editor-import">
            <UploadGlyph /> Import JSON
          </button>
          <button className="ed-link" onClick={() => downloadPlan(plan)} data-testid="editor-export">
            <Download /> Export JSON
          </button>
          <button
            className="ed-link"
            onClick={() => {
              session.left = true
              useToy.getState().clearHouse()
            }}
            data-testid="editor-sample"
          >
            Use a sample instead
          </button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => (onImport(e.target.files?.[0]), (e.target.value = ''))} />
          <input ref={picture} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => (void onPicture(e.target.files?.[0]), (e.target.value = ''))} data-testid="editor-trace-file" />
        </footer>
        {importError && <p className="ed__notice" role="alert">{importError}</p>}
      </div>
    </aside>
  )
}

/* ---------- tracing paper ---------- */

const NUDGE_M = 0.1
const SCALE_STEP = 1.03

/**
 * The picture under the plan and the hands on it: the one honest line about where it came from, how dark it prints,
 * the move tool, four nudges, two scale steps, and show/hide. Arrow keys nudge while the bar has focus.
 */
function TraceBar({ trace }: { trace: Trace }) {
  const tool = useEditor((s) => s.tool)
  const ed = useEditor.getState
  const nudge = (dx: number, dy: number) => ed().nudgeTrace({ shift: { x: trace.shift.x + dx, y: trace.shift.y + dy } })
  const scale = (k: number) => ed().nudgeTrace({ scale: Math.min(4, Math.max(0.25, trace.scale * k)) })
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? NUDGE_M * 5 : NUDGE_M
    const map: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    const d = map[e.key]
    if (!d) return
    e.preventDefault()
    nudge(d[0], d[1])
  }
  const moving = tool === 'trace'
  return (
    <section className={`ed__trace${trace.shown ? '' : ' is-hidden'}`} aria-label="Tracing paper" onKeyDown={onKey} data-testid="editor-trace-bar">
      <img className="ed__traceicon" src={tracingPaperIcon} alt="" width={34} height={34} draggable={false} />
      <div className="ed__tracetext">
        <b>Tracing paper</b>
        {trace.note && <span>{trace.note}</span>}
      </div>
      <div className="ed__tracehands">
        <button className={`ed-btn ed-btn--small${moving ? ' is-on' : ''}`} aria-pressed={moving} onClick={() => ed().setTool(moving ? 'select' : 'trace')} disabled={!trace.shown} data-testid="editor-trace-move" title="Drag the picture under the plan">
          Move
        </button>
        <span className="ed__pad" role="group" aria-label="Nudge the picture">
          <button onClick={() => nudge(-NUDGE_M, 0)} aria-label="Nudge left" data-testid="editor-trace-left" style={cssVars({ '--rot': '90deg' })}><Chevron /></button>
          <button onClick={() => nudge(0, -NUDGE_M)} aria-label="Nudge up" data-testid="editor-trace-up" style={cssVars({ '--rot': '180deg' })}><Chevron /></button>
          <button onClick={() => nudge(0, NUDGE_M)} aria-label="Nudge down" data-testid="editor-trace-down" style={cssVars({ '--rot': '0deg' })}><Chevron /></button>
          <button onClick={() => nudge(NUDGE_M, 0)} aria-label="Nudge right" data-testid="editor-trace-right" style={cssVars({ '--rot': '-90deg' })}><Chevron /></button>
        </span>
        <span className="ed-stepper ed-stepper--small" aria-label="Scale the picture">
          <button onClick={() => scale(1 / SCALE_STEP)} aria-label="Smaller" data-testid="editor-trace-smaller">−</button>
          <span>{Math.round(trace.scale * 100)}%</span>
          <button onClick={() => scale(SCALE_STEP)} aria-label="Bigger" data-testid="editor-trace-bigger">+</button>
        </span>
        <label className="ed__ink" title="How dark the picture prints">
          <input type="range" min={0.1} max={1} step={0.05} value={trace.opacity} onChange={(e) => ed().nudgeTrace({ opacity: Number(e.target.value) })} aria-label="Picture darkness" data-testid="editor-trace-opacity" />
        </label>
        <button className="ed-btn ed-btn--small" onClick={() => ed().nudgeTrace({ shown: !trace.shown })} aria-pressed={!trace.shown} data-testid="editor-trace-toggle">
          {trace.shown ? 'Hide' : 'Show'}
        </button>
        <button className="ed-btn ed-btn--small ed-btn--icon" onClick={() => ed().setTrace(null)} aria-label="Take the picture away" title="Take the picture away" data-testid="editor-trace-remove">
          <Trash />
        </button>
      </div>
    </section>
  )
}

function ProblemRow({ p }: { p: PlanProblem }) {
  const plan = useWorking()
  const ed = useEditor.getState
  const target = p.openingId ?? p.roomId
  return (
    <button
      className={`ed-problem${p.fatal ? ' is-fatal' : ''}`}
      disabled={!target}
      onClick={() => {
        const lv = p.openingId
          ? plan.rooms.find((r) => r.id === plan.openings.find((o) => o.id === p.openingId)?.room)?.level
          : plan.rooms.find((r) => r.id === p.roomId)?.level
        if (lv !== undefined && lv !== ed().level) ed().setLevel(lv)
        ed().select(p.openingId ? { kind: 'opening', id: p.openingId } : p.roomId ? { kind: 'room', id: p.roomId } : null)
        ed().flag({ roomId: p.roomId, openingId: p.openingId })
      }}
    >
      <i aria-hidden="true" />
      {p.message}
    </button>
  )
}

/* ---------- inspector ---------- */

function Inspector() {
  const plan = useWorking()
  const selection = useEditor((s) => s.selection)
  if (selection?.kind === 'room') {
    const r = plan.rooms.find((q) => q.id === selection.id)
    if (r) return <RoomInspector key={r.id} r={r} plan={plan} />
  }
  if (selection?.kind === 'opening') {
    const o = plan.openings.find((q) => q.id === selection.id)
    if (o) return <OpeningInspector key={o.id} o={o} plan={plan} />
  }
  return <div className="ed__inspector ed__inspector--empty">Tap a room to rename, confirm or split it. Tap a door to change it.</div>
}

function RoomInspector({ r, plan }: { r: PlanRoom; plan: HousePlan }) {
  const ed = useEditor.getState
  const typingFrom = useRef<HousePlan | null>(null)
  const merges = mergeCandidates(plan, r.id)
  const [mergeWith, setMergeWith] = useState<string>('')
  const target = merges.find((m) => m.id === mergeWith) ?? merges[0]
  const blocker = deleteBlocker(plan, r.id)
  const [why, setWhy] = useState(false)
  const confirmed = r.confidence === 'confirmed'

  const split = (dir: 'v' | 'h') => {
    const res = splitRoom(plan, r.id, dir)
    if ('error' in res) return ed().say(res.error)
    ed().commit(res.plan)
    ed().select({ kind: 'room', id: res.id! })
  }

  return (
    <div className="ed__inspector">
      <div className="ed__row">
        <input
          className="ed-input ed-input--name"
          value={r.name}
          aria-label="Room name"
          maxLength={32}
          onFocus={() => (typingFrom.current = workingPlan())}
          onChange={(e) => ed().preview(patchRoom(workingPlan(), r.id, { name: e.target.value }))}
          onBlur={() => typingFrom.current && ed().settle(typingFrom.current)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          data-testid="editor-room-name"
        />
        <select className="ed-input" value={r.kind} aria-label="Room kind" onChange={(e) => ed().commit(patchRoom(plan, r.id, { kind: e.target.value as RoomKind }))} data-testid="editor-room-kind">
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
        <button
          className={`ed-btn ed-btn--fact${confirmed ? ' is-on' : ''}`}
          aria-pressed={confirmed}
          onClick={() => ed().commit(patchRoom(plan, r.id, { confidence: confirmed ? 'estimated' : 'confirmed' }))}
          data-testid="editor-confirm"
        >
          <Tick /> I confirmed this
        </button>
      </div>
      <p className="ed__note">
        <span className={`ed-conf ed-conf--${r.confidence}`}>{r.confidence}</span>
        {r.note ?? `${r.w.toFixed(1)} × ${r.d.toFixed(1)} m, wall to wall`}
      </p>
      <div className="ed__row">
        <button className="ed-btn" onClick={() => split('v')} data-testid="editor-split-v" title="Split into west and east halves">
          <SplitV /> Split side by side
        </button>
        <button className="ed-btn" onClick={() => split('h')} data-testid="editor-split-h" title="Split into north and south halves">
          <SplitH /> Split front to back
        </button>
        <button className="ed-btn" disabled={!target} onClick={() => target && ed().commit(mergeRooms(plan, r.id, target.id))} data-testid="editor-merge" title={target ? `Merge with ${target.name}` : 'No neighbour lines up with this room'}>
          <Merge /> Merge{target ? ` with ${merges.length > 1 ? '' : target.name}` : ''}
        </button>
        {merges.length > 1 && (
          <select className="ed-input ed-input--small" value={target?.id} onChange={(e) => setMergeWith(e.target.value)} aria-label="Merge with">
            {merges.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        )}
        <span className="ed__spacer" />
        <button
          className={`ed-btn ed-btn--danger${blocker ? ' is-blocked' : ''}`}
          aria-disabled={!!blocker}
          onClick={() => (blocker ? setWhy(true) : ed().commit(deleteRoom(plan, r.id)))}
          data-testid="editor-delete-room"
        >
          <Trash /> Delete
        </button>
      </div>
      {why && blocker && <p className="ed__notice">{blocker}</p>}
    </div>
  )
}

function OpeningInspector({ o, plan }: { o: PlanOpening; plan: HousePlan }) {
  const ed = useEditor.getState
  const from = plan.rooms.find((r) => r.id === o.room)
  const to = o.to === 'outside' ? null : plan.rooms.find((r) => r.id === o.to)
  const outside = o.to === 'outside'
  const set = (patch: Parameters<typeof patchOpening>[2]) => ed().commit(patchOpening(plan, o.id, patch))
  return (
    <div className="ed__inspector">
      <p className="ed__note ed__note--lead">
        {from?.name ?? 'A room'} <span aria-hidden="true">→</span> {to ? to.name : 'outside'}
      </p>
      <div className="ed__row">
        <div className="ed__seg ed__seg--small" role="group" aria-label="Opening kind">
          {(['door', 'arch', 'window'] as const).map((k) => (
            <button key={k} aria-pressed={o.kind === k} onClick={() => set({ kind: k })} data-testid={`editor-opening-kind-${k}`}>
              {k === 'door' ? 'Door' : k === 'arch' ? 'Open arch' : 'Window'}
            </button>
          ))}
        </div>
        <div className="ed-stepper" aria-label="Width">
          <button onClick={() => set({ width: o.width - 0.1 })} aria-label="Narrower">−</button>
          <span>{o.width.toFixed(1)} m</span>
          <button onClick={() => set({ width: o.width + 0.1 })} aria-label="Wider">+</button>
        </div>
      </div>
      <div className="ed__row">
        {outside && o.kind !== 'window' && (
          <>
            <button className={`ed-btn${o.front ? ' is-on' : ''}`} aria-pressed={!!o.front} onClick={() => set({ front: !o.front })} data-testid="editor-front">
              Front door
            </button>
            <button className={`ed-btn${o.back ? ' is-on' : ''}`} aria-pressed={!!o.back} onClick={() => set({ back: !o.back })} data-testid="editor-back">
              Back door
            </button>
          </>
        )}
        {!outside && <span className="ed__hint">Drag it along the wall to move it.</span>}
        <span className="ed__spacer" />
        <button className="ed-btn ed-btn--danger" onClick={() => (ed().commit(deleteOpening(plan, o.id)), ed().select(null))} data-testid="editor-delete-opening">
          <Trash /> Delete
        </button>
      </div>
    </div>
  )
}

/* ---------- yard + guesses ---------- */

const MARGINS = [
  ['west', 'West lawn'],
  ['east', 'East lawn'],
  ['back', 'Backyard'],
  ['front', 'Front yard'],
] as const

function Yard() {
  const plan = useWorking()
  const ed = useEditor.getState
  return (
    <section className="ed__yard" aria-label="Yard">
      <h3>Yard</h3>
      <div className="ed__yardgrid">
        {MARGINS.map(([k, label]) => (
          <label key={k} className="ed-field">
            <span>{label}</span>
            <input
              type="number"
              className="ed-input ed-input--num"
              step={0.5}
              value={plan.site[k]}
              onChange={(e) => {
                const v = Number(e.target.value)
                if (Number.isFinite(v)) ed().commit(setMargin(plan, k, v))
              }}
              data-testid={`editor-margin-${k}`}
            />
            <em>m</em>
          </label>
        ))}
      </div>
    </section>
  )
}

function Guesses() {
  const plan = useWorking()
  const struck = useEditor((s) => s.struck)
  const ed = useEditor.getState
  const n = plan.assumptions.length + plan.corrections.length
  if (!n) return null
  const left = plan.corrections.filter((_, i) => !struck[i]).length
  // a plan read from a picture opens with its doubts showing: they are the first thing to do here
  return (
    <details className="ed__guesses" open={plan.provenance === 'floor-plan picture' && left > 0} data-testid="editor-guesses">
      <summary>
        {plan.corrections.length ? 'Things to check' : 'What we guessed'} <small>{plan.corrections.length ? `${left} left` : n}</small> <Chevron />
      </summary>
      {plan.corrections.length > 0 && (
        <>
          <h4>{plan.provenance === 'floor-plan picture' ? 'The reader was not sure about' : 'Worth checking'}</h4>
          <ul className="ed__checks">
            {plan.corrections.map((c, i) => (
              <li key={i}>
                <label className={struck[i] ? 'is-struck' : ''}>
                  <input type="checkbox" checked={!!struck[i]} onChange={() => ed().toggleStruck(i)} data-testid={`editor-check-${i}`} />
                  {c}
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
      {plan.assumptions.length > 0 && (
        <>
          <h4>Assumptions</h4>
          <ul className="ed__assume">
            {plan.assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </>
      )}
    </details>
  )
}

export { Editor }
