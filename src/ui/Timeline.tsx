// The night's bottom bar: transport, the six-hour rail with its event pins and the event actions; under it, the plan (date, guests) and the tally.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { usePlaySpeed } from '../state/playSpeed'
import { MAX_GUESTS, PARTY_LENGTH_MIN } from '../sim/types'
import { Calendar, Camera, Dice, Guests, Pause, Play, Plus, Restart, Sheet } from './icons'
import { EventGlyph, EventPin, eventTone } from './EventChip'
import { EventLibrary } from './EventLibrary'
import { EventPopover } from './EventPopover'
import { RunOfShow } from './RunOfShow'
import { DateInput, GuestCount, StartSelect, nightsAwayLabel } from './nightFields'
import { clockLabel, dateLabel, formatClock, hourMarks, nightsAway, sunsetMin } from '../sim/clock'
import { INVENTED_NAMES, parseGuestList } from '../sim/names'
import { twistOf } from '../sim/games'
import { smoothstep } from '../scene/env'
import { BudgetChip } from './BudgetChip'
import { cssVars } from './cssVars'
import { PHONE, useMedia } from './media'
// the house is fully dark DARK_BY minutes in: the knob turns from sun to moon on the same curve as SkyClock's haunt
import { DARK_BY } from './SkyClock'
import { CuePins } from './CuePins'
import './timeline.css'

/**
 * The night as one bar, SimCity's bottom strip: play and restart on the left, the six-hour rail from the chosen start
 * (6 to 10 pm) with the events pinned on it, and what acts on events at the right end (add, run of show, follow).
 * One caption row underneath: the plan on the left (date, guests invited), the live tally on the right.
 * The event editor over a pin is EventPopover.tsx.
 * Scrub to any minute (the sim replays deterministically); drag a pin to move its event.
 */
/** px between the playhead and a pin's centre under which the pin hides the knob (half a pin and the knob's ring) */
const KNOB_CLEAR = 26

export function Timeline() {
  const party = useToy((s) => s.party)
  const play = useToy((s) => s.playParty)
  const pause = useToy((s) => s.pauseParty)
  const restart = useToy((s) => s.restartParty)
  const reseed = useToy((s) => s.reseedParty)
  const seek = useToy((s) => s.seekParty)
  const selectEvent = useToy((s) => s.selectEvent)
  const moveEvent = useToy((s) => s.moveEvent)
  const setFollow = useToy((s) => s.setFollow)
  const speed = usePlaySpeed((s) => s.speed)
  const cycle = usePlaySpeed((s) => s.cycle)

  const phone = useMedia(PHONE)
  const rootRef = useRef<HTMLDivElement>(null)
  const scaleRef = useRef<HTMLDivElement>(null)
  const readoutRef = useRef<HTMLDivElement>(null)
  const [scaleW, setScaleW] = useState(440)
  const [scaleLeft, setScaleLeft] = useState(120)
  const [scrub, setScrub] = useState<number | null>(null)
  const [menu, setMenu] = useState(false)
  const [panel, setPanel] = useState<'date' | 'guests' | 'show' | null>(null)
  const [readoutW, setReadoutW] = useState(60)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [dragging, setDragging] = useState<{ id: string; at: number } | null>(null)
  const [tallyOpen, setTallyOpen] = useState(false)
  // bumps when a seek finishes: the knob and its bubble land with a pop
  const [landKey, setLandKey] = useState(0)
  const wasSeeking = useRef(false)
  useEffect(() => {
    if (wasSeeking.current && !party.seeking) setLandKey((k) => k + 1)
    wasSeeking.current = party.seeking
  }, [party.seeking])

  useLayoutEffect(() => {
    const el = scaleRef.current
    const root = rootRef.current
    if (!el || !root) return
    const measure = () => {
      setScaleW(el.clientWidth)
      setScaleLeft(el.getBoundingClientRect().left - root.getBoundingClientRect().left)
    }
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    ro.observe(root)
    measure()
    return () => ro.disconnect()
  }, [])

  // a click anywhere else closes the event editor, the add menu and the panels; Escape too
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null
      if (!t?.closest) return
      const s = useToy.getState()
      if (s.party.selectedEventId && !t.closest('[data-popover-root="event"]')) s.selectEvent(null)
      if (!t.closest('[data-popover-root="add"]')) setMenu(false)
      if (!t.closest('[data-popover-root="night"]')) setPanel(null)
      if (!t.closest('[data-popover-root="tally"]')) setTallyOpen(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false)
        setPanel(null)
        setTallyOpen(false)
        useToy.getState().selectEvent(null)
        const f = document.activeElement as HTMLElement | null
        if (f && rootRef.current?.contains(f)) f.blur()
        return
      }
      // the night from the keyboard: Space plays or pauses, Left and Right move 10 minutes, Home goes to the start.
      // Never while typing, never over a focused button (Space would press it as well), never with a modifier held.
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target
      if (t instanceof HTMLElement && (t.isContentEditable || t.closest('input, textarea, select, button') !== null)) return
      const s = useToy.getState()
      if (s.editing || s.cinematic || s.stage !== 'plan') return
      if (e.key === ' ') {
        e.preventDefault()
        if (s.party.playing) s.pauseParty()
        else if (s.party.minute >= PARTY_LENGTH_MIN) s.restartParty()
        else s.playParty()
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        const step = e.key === 'ArrowRight' ? 10 : -10
        s.seekParty(Math.max(0, Math.min(PARTY_LENGTH_MIN, s.party.minute + step)))
      } else if (e.key === 'Home') {
        e.preventDefault()
        s.seekParty(0)
      }
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('keydown', key)
    }
  }, [])

  const pxPerMin = scaleW / PARTY_LENGTH_MIN
  const shown = scrub ?? (party.seeking && party.seekTo !== null ? party.seekTo : party.minute)
  const headX = Math.min(PARTY_LENGTH_MIN, Math.max(0, shown)) * pxPerMin
  const sum = party.summary
  const activeId = scrub === null && !party.seeking ? (sum?.activeEvent ?? null) : null
  // the knob's sun-to-moon, on the scene's own flip curve
  const flip = smoothstep(0, DARK_BY, shown)
  // one "now" marker: while the playhead is under a pin, the pin is the playhead and the knob steps out
  const covered = scrub === null && party.events.some((e) => Math.abs(e.at * pxPerMin - headX) < KNOB_CLEAR)

  // the costume contest just crowned someone: the readout names them for the winner's three minutes
  const winner = scrub === null && !party.seeking ? (sum?.costumeWinner ?? null) : null
  const contest = winner
    ? [...party.events].reverse().find((e) => e.kind === 'costume' && e.at + e.duration <= shown + 0.5)
    : undefined
  const readout = clockLabel(shown, party.startMin)
  useLayoutEffect(() => {
    if (readoutRef.current) setReadoutW(readoutRef.current.offsetWidth)
  }, [readout, scrub, winner?.name])
  const marks = hourMarks(party.startMin)
  const readoutX = Math.max(-6, Math.min(scaleW - readoutW + 6, headX - readoutW / 2))
  // the bubble's pointer stays over the knob even when the bubble is held inside the track
  const tipX = Math.max(10, Math.min(readoutW - 10, headX - readoutX))

  const minuteAt = (clientX: number) => {
    const r = scaleRef.current!.getBoundingClientRect()
    return Math.round(Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * PARTY_LENGTH_MIN)
  }

  const selected = party.events.find((e) => e.id === party.selectedEventId) ?? null
  // one floating label at a time: the pin being dragged, else the one under the pointer
  const tipEv = dragging ? party.events.find((e) => e.id === dragging.id) : hoverId ? party.events.find((e) => e.id === hoverId) : undefined
  const tipAt = dragging ? dragging.at : tipEv?.at ?? 0
  const tipTwist = tipEv ? twistOf(tipEv) : undefined
  const showTip = !!tipEv && (!!dragging || tipEv.id !== party.selectedEventId)

  const atEnd = party.minute >= PARTY_LENGTH_MIN
  const toggle = () => {
    if (party.playing) pause()
    else if (atEnd) restart()
    else play()
  }

  const live = sum?.total ?? 0
  const moving = sum ? sum.byState.arriving + sum.byState.walking - (sum.leaving ?? 0) : 0
  const drinks = sum ? sum.byState.queuing + sum.byState.drinking : 0
  const social = sum ? sum.byState.socializing + sum.byState.wandering : 0
  const startled = sum?.byState.startled ?? 0
  const leaving = sum?.leaving ?? 0
  const scares = sum?.scares ?? 0

  // run of show: an icon at the bar's right end; on a phone it drops to the caption row so the rail keeps its length
  const showButton = (
    <span className="tl-fwrap" data-popover-root="night">
      <button className={`tl__ico tl__show${panel === 'show' ? ' open' : ''}`} onClick={() => setPanel((p) => (p === 'show' ? null : 'show'))} data-testid="timeline-show" aria-expanded={panel === 'show'} aria-label="Run of show" title="Run of show: the night as one sheet, who runs what, where, with what">
        <Sheet />
      </button>
      {panel === 'show' && <RunOfShow onDone={() => setPanel(null)} />}
    </span>
  )

  return (
    <div ref={rootRef} className={`tl${party.seeking ? ' seeking' : ''}${scrub !== null ? ' scrubbing' : ''}`} data-testid="timeline" data-measure="timeline">
      <div className="tl__bar" data-measure="timeline-bar">
        <button className={`tl__play${party.playing ? ' on' : ''}`} onClick={toggle} data-testid="party-toggle" aria-label={party.playing ? 'Pause party' : atEnd ? 'Replay the night' : 'Play party'} title="Play or pause (Space)">
          {party.playing ? <Pause /> : <Play />}
        </button>
        <div className="tl__side">
          <button className="tl__ico" onClick={restart} data-testid="party-restart" title={`Restart at ${formatClock(party.startMin)}, same guests`} aria-label="Restart the night">
            <Restart />
          </button>
          <button className={`tl__ico tl__speed${speed > 1 ? ' on' : ''}`} onClick={cycle} data-testid="party-speed" aria-label="Night speed" title="How fast the night plays: 1x, 4x, 8x">
            {speed}x
          </button>
        </div>

        <div
          className="tl__track"
          data-testid="timeline-track"
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            setScrub(minuteAt(e.clientX))
          }}
          onPointerMove={(e) => {
            if (scrub === null || !e.currentTarget.hasPointerCapture(e.pointerId)) return
            setScrub(minuteAt(e.clientX))
          }}
          onPointerUp={(e) => {
            if (scrub === null) return
            const m = minuteAt(e.clientX)
            setScrub(null)
            seek(m)
          }}
          onPointerCancel={() => setScrub(null)}
        >
          <div className="tl__scale" ref={scaleRef}>
            <div className="tl__readout-row">
              <div ref={readoutRef} key={landKey} className={`tl__readout${landKey ? ' land' : ''}`} data-testid="timeline-clock" style={cssVars({ transform: `translateX(${readoutX}px)`, '--tip': `${tipX}px` })}>
                <b>{readout}</b>
                {winner && (
                  <span data-testid="timeline-winner">
                    {' '}· {contest?.label ?? 'Costume contest'} · winner: <strong>{winner.name}</strong>
                  </span>
                )}
              </div>
            </div>
            <div className="tl__rail">
              <div className="tl__sky" aria-hidden="true" />
              <div className="tl__past" style={cssVars({ '--p': `${(100 * headX) / Math.max(1, scaleW)}%` })} />
              {party.events.map((ev) => {
                const at = dragging?.id === ev.id ? dragging.at : ev.at
                return (
                  <span
                    key={ev.id}
                    className={`tl__span ${eventTone(ev.kind)}${ev.id === activeId ? ' on' : ''}${ev.id === party.selectedEventId || ev.id === hoverId ? ' sel' : ''}`}
                    style={{ left: `${(at / PARTY_LENGTH_MIN) * 100}%`, width: `max(4px, ${(Math.min(ev.duration, PARTY_LENGTH_MIN - at) / PARTY_LENGTH_MIN) * 100}%)` }}
                  />
                )
              })}
              {marks.map((m) => (
                <i key={m.at} className={m.label ? '' : 'half'} style={{ left: `${(m.at / PARTY_LENGTH_MIN) * 100}%` }} />
              ))}
            </div>
            <div className="tl__hours" aria-hidden="true">
              {marks.map((m) =>
                m.label ? (
                  <span key={m.at} className={m.at <= shown ? 'past' : undefined} style={{ left: `${(m.at / PARTY_LENGTH_MIN) * 100}%` }}>
                    {m.label}
                  </span>
                ) : null,
              )}
            </div>
            <div className={`tl__head${covered ? ' covered' : ''}`} data-testid="timeline-playhead" style={cssVars({ transform: `translateX(${headX}px)`, '--flip': flip.toFixed(3) })} aria-label={`Party time ${readout}`}>
              <span className={`tl__knob${landKey ? ' land' : ''}`} key={landKey} />
            </div>
            <div className="tl__pins" data-testid="timeline-pins">
              {party.events.map((ev) => (
                <EventPin
                  key={ev.id}
                  ev={ev}
                  pxPerMin={pxPerMin}
                  startMin={party.startMin}
                  active={ev.id === activeId}
                  selected={ev.id === party.selectedEventId}
                  onSelect={() => selectEvent(party.selectedEventId === ev.id ? null : ev.id)}
                  onMove={(at) => moveEvent(ev.id, at)}
                  onHover={(on) => setHoverId((h) => (on ? ev.id : h === ev.id ? null : h))}
                  onDrag={(at) => setDragging(at === null ? null : { id: ev.id, at })}
                />
              ))}
              <CuePins pxPerMin={pxPerMin} />
            </div>
          </div>
        </div>

        <div className="tl__acts">
          <div className="tl__add-wrap" data-popover-root="add">
            <button className={`tl__add${menu ? ' open' : ''}`} onClick={() => setMenu((m) => !m)} data-testid="timeline-add" aria-expanded={menu} title="Add an event at the playhead">
              <Plus /> <span>Event</span>
            </button>
            {menu && (
              <div className="tl-menu tl-menu--lib" data-testid="timeline-menu">
                <EventLibrary testPrefix="timeline" onDone={() => setMenu(false)} />
              </div>
            )}
          </div>
          {!phone && showButton}
          {/* the camera leans in to events as they start; this turns that off. The dot is the live state */}
          <button
            className={`tl__ico tl__follow${party.follow ? ' on' : ''}`}
            aria-pressed={party.follow}
            onClick={() => setFollow(!party.follow)}
            data-testid="follow-events"
            aria-label="Follow events"
            title={party.follow ? 'Follow events: the camera leans in when an event starts' : 'Follow events is off: the camera stays where you leave it'}
          >
            <Camera />
            <i aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="tl__foot">
        <div className="tl__plan" data-testid="timeline-night">
          <span className="tl-fwrap" data-popover-root="night">
            <button className={`tl__pill tl__date${panel === 'date' ? ' open' : ''}`} onClick={() => setPanel((p) => (p === 'date' ? null : 'date'))} data-testid="timeline-date" aria-expanded={panel === 'date'} title="Party date and start time">
              <Calendar /> <span>{dateLabel(party.date)}</span> <i>·</i> <span>{formatClock(party.startMin)}</span>
            </button>
            {panel === 'date' && <DatePanel />}
          </span>
          <span className="tl-fwrap" data-popover-root="night">
            <button className={`tl__pill${panel === 'guests' ? ' open' : ''}`} onClick={() => setPanel((p) => (p === 'guests' ? null : 'guests'))} data-testid="timeline-guests" aria-expanded={panel === 'guests'} title="Guest count and list">
              <Guests /> <span data-testid="party-target">{party.target} invited</span>
            </button>
            {panel === 'guests' && <GuestsPanel onDone={() => setPanel(null)} seed={party.seed} onReseed={reseed} />}
          </span>
          {phone && showButton}
        </div>

        <button
          type="button"
          className={`tl__tally${tallyOpen ? ' open' : ''}${leaving > 0 || startled > 0 ? ' news' : ''}`}
          data-popover-root="tally"
          aria-live="polite"
          data-testid="party-tally"
          title="Illustrative simulation: a rough picture of how the night flows, not a forecast"
          onClick={() => setTallyOpen((o) => !o)}
        >
          <span>
            <b>{live}</b>&nbsp;here
          </span>
          {leaving > 0 ? (
            <span>
              <i /> <em>{leaving} leaving</em>
            </span>
          ) : startled > 0 ? (
            <span>
              <i /> <em>{startled} startled</em>
            </span>
          ) : (
            <span>
              <i /> {scares} {scares === 1 ? 'scare' : 'scares'}
            </span>
          )}
          <span className="tl__detail">
            <i /> {moving} moving
          </span>
          <span className="tl__detail">
            <i /> {drinks} at drinks
          </span>
          <span className="tl__detail">
            <i /> {social} mingling
          </span>
          {leaving > 0 && startled > 0 && (
            <span className="tl__detail">
              <i /> {startled} startled
            </span>
          )}
          <span className="tl__note" data-testid="party-tally-note" aria-label="Illustrative simulation">
            i
          </span>
        </button>
      </div>

      {/* the budget: under the plan caption on a desktop, beside the tally in the foot row on a phone */}
      <BudgetChip />

      {showTip && tipEv && (
        <div className={`tl__tip${dragging ? ' dragging' : ''}`} style={cssVars({ '--x': `${scaleLeft + tipAt * pxPerMin}px` })} data-testid="timeline-event-tip" aria-hidden="true">
          <EventGlyph icon={tipEv.icon} size={13} />
          <b>
            {tipEv.label}
            {tipTwist && ` · ${tipTwist.name}`}
          </b>
          <span>
            {' '}· {clockLabel(tipAt, party.startMin)}
            {!dragging && ` · ${tipEv.duration} min`}
          </span>
        </div>
      )}

      {selected && <EventPopover ev={selected} x={scaleLeft + selected.at * pxPerMin} minute={party.minute} startMin={party.startMin} target={party.target} />}
    </div>
  )
}

/** the night itself: a date and a start time; the track, readout and pins follow the start */
function DatePanel() {
  const date = useToy((s) => s.party.date)
  const startMin = useToy((s) => s.party.startMin)
  const sunset = sunsetMin(date)
  const away = nightsAway(date)
  return (
    <div className="tl-fpop tl-fpop--date" role="dialog" aria-label="Party date and time">
      <div className="tl-fpop__title">
        The night
        <small data-testid="timeline-nights-away">{nightsAwayLabel(away)}</small>
      </div>
      <label className="tl-fpop__field">
        <span>Date</span>
        <DateInput testid="timeline-date-input" />
      </label>
      <label className="tl-fpop__field">
        <span>Starts</span>
        <StartSelect testid="timeline-start-select" />
      </label>
      <p className="tl-fpop__hint">
        Sunset that night about <b>{formatClock(sunset)}</b>; the party runs to {formatClock(startMin + PARTY_LENGTH_MIN)}.
      </p>
    </div>
  )
}

/** the guest list: how many, then one name per line; the count follows the names, each name always wears the same costume */
function GuestsPanel({ onDone, seed, onReseed }: { onDone: () => void; seed: number; onReseed: () => void }) {
  const names = useToy((s) => s.party.guestNames)
  const setNames = useToy((s) => s.setGuestNames)
  const [text, setText] = useState(() => names.join('\n'))
  const parsed = parseGuestList(text, 1000)
  const used = Math.min(parsed.length, MAX_GUESTS)
  return (
    <div className="tl-fpop tl-fpop--guests" role="dialog" aria-label="Guest list">
      <div className="tl-fpop__title">
        Guests
        <small data-testid="timeline-guests-count">
          {parsed.length ? `${used} ${used === 1 ? 'name' : 'names'}${parsed.length > MAX_GUESTS ? ` · first ${MAX_GUESTS} of ${parsed.length}` : ''}` : 'invented names'}
        </small>
      </div>
      <GuestCount className="tl-fpop__count" label="How many" testid="party-count" />
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={`Paste names, one per line or with commas\n${INVENTED_NAMES.slice(0, 3).join('\n')}`}
        rows={6}
        spellCheck={false}
        data-testid="timeline-guests-text"
      />
      <div className="tl-fpop__row">
        {/* same count, different people: a new seed */}
        <button className="tl-fpop__ghost tl-fpop__dice" onClick={onReseed} data-testid="party-reseed" title={`A different crowd, same count (seed ${seed})`}>
          <Dice /> New crowd
        </button>
        <button
          className="tl-fpop__ghost"
          onClick={() => {
            setText('')
            setNames([])
          }}
        >
          Clear
        </button>
        <button
          className="tl-fpop__go"
          onClick={() => {
            setNames(parsed)
            onDone()
          }}
          disabled={!parsed.length}
          data-testid="timeline-guests-apply"
        >
          {parsed.length ? `Invite ${used}` : 'Invite'}
        </button>
      </div>
    </div>
  )
}
