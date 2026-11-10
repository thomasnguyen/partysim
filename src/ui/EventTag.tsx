// HUD tag anchored over the active / focused / selected event's spot (eventAnchor),
// draggable to pin the event somewhere else in the yard; and the quiet "Follow events" camera toggle.
import { useLayoutEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import type { PartyEvent } from '../sim/types'
import { twistOf } from '../sim/games'
import { detailOf, lightsSays } from '../sim/runOfShow'
import { clockLabel } from '../sim/clock'
import { eventDrag, pinOk, shownEvent, winnerOf } from '../scene/eventSpot'
import { eventSpotOf } from '../sim/places'
import { eventAnchor } from './anchorBridge'
import { EventGlyph } from './EventChip'
import { TwistFxGlyph } from './icons'
import './tags.css'
import './eventtag.css'

/** how many people an event has, in its own words */
const crowdWord = (ev: PartyEvent) => (ev.preset === 'food' ? 'eating' : ev.preset === 'movie' ? 'watching' : ev.style === 'dj' ? 'dancing' : ev.kind === 'game' ? 'playing' : ev.kind === 'costume' ? 'in costume' : 'here')

export function EventTag() {
  const events = useToy((s) => s.party.events)
  const selected = useToy((s) => s.party.selectedEventId)
  const focus = useToy((s) => s.party.focusEventId)
  const summary = useToy((s) => s.party.summary)
  const attraction = useToy((s) => s.party.attraction)
  const yardProps = useToy((s) => s.yardProps)
  const startMin = useToy((s) => s.party.startMin)
  const layout = useToy((s) => s.layout)
  const phase = useToy((s) => s.phase)
  const cinematic = useToy((s) => s.cinematic)
  const placing = useToy((s) => s.activeProp)
  const selectEvent = useToy((s) => s.selectEvent)
  const updateEvent = useToy((s) => s.updateEvent)
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ id: string; ok: boolean } | null>(null)
  const press = useRef<{ id: number; sx: number; sy: number; ox: number; oy: number; moved: boolean; spot: [number, number] } | null>(null)

  const hit = shownEvent(events, drag?.id ?? null, selected, focus, summary)
  const ev = hit?.ev ?? null
  const live = !!hit?.live
  // the winner's moment: the crowd draws its own crowned name tag in the scene; this one steps aside for it
  const crowning = !!ev && live && !drag && summary?.activeEvent !== ev.id && winnerOf(events, summary) === ev
  const show = phase === 'live' && !cinematic && !placing && !!ev && !crowning
  const spot = ev ? eventSpotOf(ev, layout, attraction, yardProps) : null
  const twist = ev ? twistOf(ev) : undefined
  // the house mark shows only while the twist is doing something to the house: the game is the one on now
  const fxLive = !!twist?.fx && live && !!ev && summary?.activeEvent === ev.id

  useLayoutEffect(() => {
    eventAnchor.el = show ? ref.current : null
    eventAnchor.point = show && spot ? [spot.x, spot.y] : null
    return () => {
      eventAnchor.el = null
      eventAnchor.point = null
    }
  }, [show, spot?.x, spot?.y]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <FollowToggle />
      {show && ev && spot && (
        <div ref={ref} className="tag-anchor" style={{ opacity: 0 }}>
          <button
            type="button"
            key={ev.id}
            className={`tag evtag${twist ? ' evtag--twist' : ''}${live ? ' live' : ''}${drag ? ' dragging' : ''}${drag && !drag.ok ? ' bad' : ''}`}
            data-testid="event-tag"
            aria-label={`${ev.label}${twist ? `, ${twist.name}` : ''}: edit, or drag to move it`}
            // keyboard: Enter / Space open the editor (pointer clicks are handled on pointer up, so a drag never opens it)
            onClick={(e) => {
              if (e.detail === 0) selectEvent(ev.id)
            }}
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              const p = eventDrag.planAt?.(e.clientX, e.clientY)
              press.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: p ? spot.x - p[0] : 0, oy: p ? spot.y - p[1] : 0, moved: false, spot: [spot.x, spot.y] }
            }}
            onPointerMove={(e) => {
              const pr = press.current
              if (!pr || pr.id !== e.pointerId) return
              if (!pr.moved && Math.hypot(e.clientX - pr.sx, e.clientY - pr.sy) < 5) return
              const p = eventDrag.planAt?.(e.clientX, e.clientY)
              if (!p) return
              const x = p[0] + pr.ox
              const y = p[1] + pr.oy
              const ok = pinOk(layout, x, y)
              eventDrag.id = ev.id
              eventDrag.x = x
              eventDrag.y = y
              eventDrag.ok = ok
              // the tag rides the pointer: AnchorFrame projects this point every frame
              if (eventAnchor.point) {
                eventAnchor.point[0] = x
                eventAnchor.point[1] = y
              }
              if (!pr.moved || !drag || drag.ok !== ok) setDrag({ id: ev.id, ok })
              pr.moved = true
            }}
            onPointerUp={(e) => {
              const pr = press.current
              press.current = null
              if (!pr || pr.id !== e.pointerId) return
              if (!pr.moved) {
                selectEvent(ev.id)
                return
              }
              if (eventDrag.ok) updateEvent(ev.id, { place: 'pin', spot: { x: Math.round(eventDrag.x * 10) / 10, y: Math.round(eventDrag.y * 10) / 10 } })
              else if (eventAnchor.point) {
                // not in the house, not off the site: back where it was
                eventAnchor.point[0] = pr.spot[0]
                eventAnchor.point[1] = pr.spot[1]
              }
              eventDrag.id = null
              setDrag(null)
            }}
            onPointerCancel={() => {
              const pr = press.current
              press.current = null
              if (pr && eventAnchor.point) {
                eventAnchor.point[0] = pr.spot[0]
                eventAnchor.point[1] = pr.spot[1]
              }
              eventDrag.id = null
              setDrag(null)
            }}
          >
            <span className="evtag__glyph">
              <EventGlyph icon={ev.icon} size={15} />
            </span>
            {/* with a twist the tag is two lines: the game, then its twist in the game tone leading the detail */}
            <span className="evtag__lines">
              <span className="evtag__label">{ev.label}</span>
              <span className="evtag__sub">
                {twist && (
                  <span className={`evtag__twist${twist.fx ? ' has-fx' : ''}${fxLive ? ' is-fx' : ''}`} key={twist.id} data-fx={twist.fx} data-testid="event-tag-twist">
                    {twist.name}
                    {twist.fx && <TwistFxGlyph className="evtag__fx" />}
                  </span>
                )}
                <TagDetail ev={ev} live={live} startMin={startMin} drag={drag} />
              </span>
            </span>
          </button>
        </div>
      )}
    </>
  )
}

function TagDetail({ ev, live, startMin, drag }: { ev: PartyEvent; live: boolean; startMin: number; drag: { ok: boolean } | null }) {
  const summary = useToy((s) => s.party.summary)
  const events = useToy((s) => s.party.events)
  if (drag) return <span className="evtag__meta">{drag.ok ? 'Drop to pin it here' : 'Keep it in the yard'}</span>
  const parts: string[] = []
  const winner = winnerOf(events, summary)
  const det = detailOf(ev)
  if (live && winner === ev && summary?.costumeWinner && summary.activeEvent !== ev.id) parts.push(`${summary.costumeWinner.name} won`)
  else if (live && summary) {
    if (summary.attending > 0 && ev.share > 0) parts.push(`${summary.attending} ${crowdWord(ev)}`)
    const left = Math.max(1, Math.ceil(ev.at + ev.duration - summary.minute))
    parts.push(`${left} min left`)
    // a friend's event: their name rides the live tag, so the host knows who to find
    if (det.runBy) parts.push(`${det.runBy} runs it`)
  } else {
    parts.push(clockLabel(ev.at, startMin))
    // planned, not yet on: the sheet's cues over the spot, what the host will call when it starts
    const cue = lightsSays(det.lights)
    if (cue) parts.push(cue)
    if (det.runBy) parts.push(det.runBy)
  }
  return (
    <>
      {parts.map((p, i) => (
        <span key={i} className="evtag__meta">
          {p}
        </span>
      ))}
    </>
  )
}

/** desktop only: the camera leans in to events as they start; this turns that off */
function FollowToggle() {
  const follow = useToy((s) => s.party.follow)
  const setFollow = useToy((s) => s.setFollow)
  const phase = useToy((s) => s.phase)
  const cinematic = useToy((s) => s.cinematic)
  if (phase !== 'live' || cinematic) return null
  return (
    <button
      type="button"
      className={`follow${follow ? ' on' : ''}`}
      aria-pressed={follow}
      onClick={() => setFollow(!follow)}
      data-testid="follow-events"
      title={follow ? 'The camera leans in when an event starts' : 'The camera stays where you leave it'}
    >
      <svg width="15" height="15" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M1.7 4.8h2.2l1.1-1.7h4l1.1 1.7h2.2v6.4H1.7z" />
        <circle cx="7" cy="7.9" r="2" />
      </svg>
      Follow events
      <span className="follow__dot" aria-hidden="true" />
    </button>
  )
}
