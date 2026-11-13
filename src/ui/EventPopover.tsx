// The event editor over a timeline pin: name, glyph, when, where, who joins, a game's twist and how to play, and jump / duplicate / delete.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { EVENT_PRESETS, ICONS, PARTY_LENGTH_MIN, PLACES, type EventDetail, type PartyEvent, type PlaceId, type PresetId } from '../sim/types'
import { NOTES_MAX, rulesOf, twistOf, type GameRules, type Twist } from '../sim/games'
import { LIGHTS, changedFields, detailOf, lightsSays, withDetail } from '../sim/runOfShow'
import { firstOf } from './guestKit'
import { clockLabel } from '../sim/clock'
import { ChevronDown, Dice, Jump, TWIST_FX_SAYS, TwistFxGlyph, X as XIcon } from './icons'
import { EventGlyph, eventTone } from './EventChip'
import { takeNameFocus } from './nameFocus'
import { cssVars } from './cssVars'
import { DUR_ARRIVE, EASE_GLIDE } from './motion'
import { REDUCED, matches } from './media'
import './eventpop.css'

const POP_W = 328

const SHARE_STOPS = [
  { v: 0.25, label: 'A few', id: 'few' },
  { v: 0.5, label: 'Half', id: 'half' },
  { v: 0.9, label: 'Everyone', id: 'all' },
] as const
const FUN_STOPS = [
  { v: 0.6, label: 'Chore', id: 'chore' },
  { v: 1, label: 'Fun', id: 'fun' },
  { v: 1.5, label: 'Highlight', id: 'highlight' },
] as const
/** the stop nearest a free value, so presets that sit between stops still light one */
const nearest = (stops: readonly { v: number }[], v: number) => {
  let best = 0
  for (let k = 1; k < stops.length; k++) if (Math.abs(stops[k].v - v) < Math.abs(stops[best].v - v)) best = k
  return best
}
const NAMED_PLACES = PLACES.filter((p) => p.id !== 'pin')
/** the first chip of every twist row: the game as written, said plainly (it is not a dare anyone made) */
const CLASSIC: Twist = { id: '', name: 'Classic', text: 'As written. Pick a twist to haunt it.' }
const PRESET_IDS = Object.keys(EVENT_PRESETS) as PresetId[]
/** a game saved before events remembered their preset: read it back off the label, so beer pong keeps its rules */
const legacyPreset = (ev: PartyEvent) => (ev.preset || ev.kind !== 'game' ? ev.preset : PRESET_IDS.find((id) => EVENT_PRESETS[id].label === ev.label))
/** how a game's players split, read off its rules line ("2 teams of 2, winners stay on" -> "teams of 2") */
const teamWord = (players: string) => {
  const teams = /teams? of (\d+(?: (?:to|or) \d+)?)/i.exec(players)
  if (teams) return `teams of ${teams[1]}`
  if (/pairs/i.test(players)) return 'in pairs'
  return null
}
/** the fold's caption: what Who's caption did not already say ("winners stay on"), or the whole players line */
const foldCaption = (players: string, teams: string | null) => (teams ? players.split(/,\s*/).slice(1).join(', ') || 'setup and three steps' : players)
/** a twist's inner straight quotes become single curly ones, since the whole line sits in the sun-coloured pair */
const innerQuotes = (text: string) => text.replace(/"([^"]*)"/g, '\u2018$1\u2019')
/** the roll: hops that slow down, like a die settling (ms between lit chips) */
const ROLL_HOPS = [60, 70, 85, 100, 120, 150]

/** A three-stop segmented control: one pill, the chosen stop lit by a sliding thumb. */
function Stops({ stops, value, onPick, testid, label }: { stops: readonly { v: number; label: string; id: string }[]; value: number; onPick: (v: number) => void; testid: string; label: string }) {
  const on = nearest(stops, value)
  return (
    <div className="evpop__seg" role="radiogroup" aria-label={label} style={cssVars({ '--on': on })}>
      <span className="evpop__thumb" aria-hidden="true" />
      {stops.map((s, k) => (
        <button key={s.id} role="radio" aria-checked={k === on} className={k === on ? 'on' : ''} onClick={() => onPick(s.v)} data-testid={`${testid}-${s.id}`}>
          {s.label}
        </button>
      ))}
    </div>
  )
}

/**
 * The event editor, anchored over its pin and opening upward (a bottom sheet on the phone):
 * name and glyph, when and how long, where, who joins and how much they love it, then jump / duplicate / delete.
 */
export function EventPopover({ ev, x, minute, startMin, target }: { ev: PartyEvent; x: number; minute: number; startMin: number; target: number }) {
  const update = useToy((s) => s.updateEvent)
  const names = useToy((s) => s.party.guestNames)
  const remove = useToy((s) => s.removeEvent)
  const select = useToy((s) => s.selectEvent)
  const duplicate = useToy((s) => s.duplicateEvent)
  const seek = useToy((s) => s.seekParty)
  const focus = useToy((s) => s.focusEvent)
  const nameRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const lastH = useRef(0)
  useEffect(() => {
    if (!takeNameFocus(ev.id)) return
    nameRef.current?.focus()
    nameRef.current?.select()
  }, [ev.id])
  // the editor opens upward, so anything that grows it (the rules, a longer twist) would teleport its top: FLIP the
  // whole pill instead, from where it was to where it is, so the control under the pointer glides rather than jumps
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const h = el.offsetHeight
    const prev = lastH.current
    lastH.current = h
    if (!prev || Math.abs(h - prev) < 2 || matches(REDUCED)) return
    el.animate([{ transform: `translateY(${h - prev}px)` }, { transform: 'none' }], { duration: DUR_ARRIVE, easing: EASE_GLIDE })
  })

  const here = Math.round(Math.min(PARTY_LENGTH_MIN, minute) / 5) * 5
  const step = ev.duration >= 20 ? 5 : 1
  const at5 = (d: number) => update(ev.id, { at: Math.round((ev.at + d) / 5) * 5 })
  const scare = ev.kind === 'scare'
  const joining = Math.round(ev.share * target)
  const pinned = ev.place === 'pin'
  const preset = legacyPreset(ev)
  const game = { preset, twist: ev.twist }
  const rules = rulesOf(game)
  const teams = rules ? teamWord(rules.players) : null
  // a game of the host's own: no rules to show, so they write the how-to (a moment like the movie has neither)
  const custom = preset === 'custom' || (ev.kind === 'game' && !preset)

  return (
    <div ref={rootRef} className="tl-pop evpop" data-popover-root="event" style={cssVars({ '--x': `${x}px`, '--w': `${POP_W}px` })} role="dialog" aria-label={`Edit ${ev.label}`} data-testid="event-editor">
      <div className="evpop__head">
        <span className={`evpop__glyph ${eventTone(ev.kind)}`} key={ev.icon}>
          <EventGlyph icon={ev.icon} size={18} />
        </span>
        <input
          ref={nameRef}
          className="evpop__name"
          value={ev.label}
          maxLength={28}
          onChange={(e) => update(ev.id, { label: e.target.value })}
          onBlur={(e) => !e.target.value.trim() && update(ev.id, { label: preset ? EVENT_PRESETS[preset].label : 'Event' })}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-label="Event name"
          data-testid="timeline-event-label"
        />
        <button className="tl-pop__x" onClick={() => select(null)} aria-label="Close" data-testid="event-close">
          <XIcon />
        </button>
      </div>

      <div className="evpop__icons" role="radiogroup" aria-label="Glyph" style={cssVars({ '--n': ICONS.length })}>
        {ICONS.map((id, k) => (
          <button key={id} role="radio" aria-checked={ev.icon === id} aria-label={id} className={ev.icon === id ? 'on' : ''} style={cssVars({ '--i': k })} onClick={() => update(ev.id, { icon: id })} data-testid={`event-icon-${id}`}>
            <EventGlyph icon={id} size={14} />
          </button>
        ))}
      </div>

      <div className="evpop__rows">
        <div className="evpop__row" style={cssVars({ '--i': 0 })}>
          <span className="evpop__key">When</span>
          <div className="tl-pop__stepper evpop__when">
            <button onClick={() => at5(-5)} aria-label="5 minutes earlier" disabled={ev.at <= 0} data-testid="event-at-earlier">
              −
            </button>
            <b data-testid="event-at">{clockLabel(ev.at, startMin)}</b>
            <button onClick={() => at5(5)} aria-label="5 minutes later" disabled={ev.at >= PARTY_LENGTH_MIN - Math.min(ev.duration, 60)} data-testid="event-at-later">
              +
            </button>
          </div>
          <button className="evpop__ghost" onClick={() => update(ev.id, { at: here })} disabled={here === ev.at} title="Move it to the playhead" data-testid="event-at-playhead">
            To playhead
          </button>
        </div>

        <div className="evpop__row" style={cssVars({ '--i': 1 })}>
          <span className="evpop__key">Lasts</span>
          <div className="tl-pop__stepper">
            <button onClick={() => update(ev.id, { duration: ev.duration - step })} aria-label="Shorter" disabled={ev.duration <= 1} data-testid="event-duration-shorter">
              −
            </button>
            <input
              type="number"
              min={1}
              max={120}
              value={ev.duration}
              onChange={(e) => Number.isFinite(e.target.valueAsNumber) && update(ev.id, { duration: e.target.valueAsNumber })}
              aria-label="Minutes"
              data-testid="timeline-event-duration"
            />
            <span>min</span>
            <button onClick={() => update(ev.id, { duration: ev.duration + step })} aria-label="Longer" disabled={ev.duration >= 120} data-testid="event-duration-longer">
              +
            </button>
          </div>
          <span className="evpop__cap">till {clockLabel(ev.at + ev.duration, startMin)}</span>
        </div>

        {scare ? (
          <>
            <p className="evpop__note" style={cssVars({ '--i': 2 })}>The reaper fires on cue, wherever it stands. Anyone close jumps.</p>
            <DetailRows ev={ev} names={names} i={3} onDetail={(patch) => update(ev.id, { detail: withDetail(ev, patch) })} />
          </>
        ) : (
          <>
            <div className="evpop__row" style={cssVars({ '--i': 2 })}>
              <span className="evpop__key">Where</span>
              {pinned ? (
                <>
                  <span className="evpop__pinned" data-testid="event-pinned">
                    <b>Pinned on the map</b>
                    <small>drag its tag to move it</small>
                  </span>
                  <button className="evpop__ghost" onClick={() => update(ev.id, { place: 'auto', spot: undefined })} data-testid="event-unpin">
                    Where it fits
                  </button>
                </>
              ) : (
                <label className="evpop__select">
                  <select value={ev.place} onChange={(e) => update(ev.id, { place: e.target.value as PlaceId, spot: undefined })} aria-label="Where" data-testid="event-place">
                    {NAMED_PLACES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={10} strokeWidth={2.24} />
                </label>
              )}
            </div>

            <div className="evpop__row evpop__row--top" style={cssVars({ '--i': 3 })}>
              <span className="evpop__key">Who</span>
              <div className="evpop__stack">
                <Stops stops={SHARE_STOPS} value={ev.share} onPick={(v) => update(ev.id, { share: v })} testid="event-share" label="Who joins" />
                <small className="evpop__cap" data-testid="event-share-count">
                  {target ? <>about <b>{Math.max(1, joining)}</b> of {target} guests</> : 'nobody invited yet'}
                  {teams && <span className="evpop__teams">{teams}</span>}
                </small>
              </div>
            </div>

            <div className="evpop__row" style={cssVars({ '--i': 4 })}>
              <span className="evpop__key">Fun</span>
              <Stops stops={FUN_STOPS} value={ev.fun} onPick={(v) => update(ev.id, { fun: v })} testid="event-fun" label="How fun" />
            </div>

            {rules && <GameRows game={game} rules={rules} teams={teams} onTwist={(twist) => update(ev.id, { twist })} />}
            {custom && <CustomRows ev={ev} onNotes={(notes) => update(ev.id, { notes })} />}
            <DetailRows ev={ev} names={names} i={rules ? 7 : custom ? 6 : 5} onDetail={(patch) => update(ev.id, { detail: withDetail(ev, patch) })} />
          </>
        )}
      </div>

      <div className="evpop__foot">
        <button
          className="evpop__jump"
          onClick={() => {
            seek(ev.at)
            focus(ev.id)
          }}
          data-testid="event-jump"
        >
          <Jump /> Jump to it
        </button>
        <button className="evpop__ghost" onClick={() => duplicate(ev.id)} data-testid="event-duplicate">
          Duplicate
        </button>
        <button className="evpop__ghost evpop__delete" onClick={() => remove(ev.id)} data-testid="timeline-event-delete">
          Delete
        </button>
      </div>
    </div>
  )
}

/**
 * A game's own rows: the twist chips (Classic first, the chosen one lit like a stop, a die at the end that rolls one),
 * the chosen twist's one line swapping in under them, and "How to play" folded under that: setup and the three steps.
 */
function GameRows({ game, rules, teams, onTwist }: { game: { preset?: PresetId; twist?: string }; rules: GameRules; teams: string | null; onTwist: (twist: string | undefined) => void }) {
  const [open, setOpen] = useState(false)
  // the die: which chip the lit fill is hopping over right now, and the chip it just landed on (for the squash)
  const [hop, setHop] = useState<number | null>(null)
  const [landed, setLanded] = useState<string | null>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const chosen = twistOf(game) ?? CLASSIC
  const chips = [CLASSIC, ...rules.twists]
  const roll = () => {
    if (hop !== null) return
    timers.current.forEach(clearTimeout)
    timers.current = []
    // land on a twist that is not the current one; the run may pass over Classic on the way
    const others = rules.twists.filter((t) => t.id !== chosen.id)
    const pick = others[Math.floor(Math.random() * others.length)] ?? rules.twists[0]
    const land = () => {
      setHop(null)
      setLanded(pick.id)
      onTwist(pick.id)
    }
    if (matches(REDUCED)) {
      land()
      return
    }
    let at = 0
    let last = chips.indexOf(chosen)
    ROLL_HOPS.forEach((ms, k) => {
      at += ms
      timers.current.push(
        window.setTimeout(() => {
          // every hop lands somewhere new; the last one is the pick
          let next = k === ROLL_HOPS.length - 1 ? chips.indexOf(pick) : Math.floor(Math.random() * chips.length)
          if (next === last && k < ROLL_HOPS.length - 1) next = (next + 1) % chips.length
          last = next
          setHop(next)
        }, at),
      )
    })
    timers.current.push(window.setTimeout(land, at + 40))
  }
  return (
    <>
      <div className="evpop__row evpop__row--top" style={cssVars({ '--i': 5 })}>
        <span className="evpop__key">Twist</span>
        <div className="evpop__stack">
          <div className={`evpop__chips${hop !== null ? ' rolling' : ''}`} role="radiogroup" aria-label="Twist">
            {chips.map((t, k) => {
              const lit = hop !== null ? hop === k : chosen.id === t.id
              return (
                <button
                  key={t.id || 'classic'}
                  role="radio"
                  aria-checked={chosen.id === t.id}
                  className={`${lit ? 'on' : ''}${landed === t.id && hop === null ? ' landed' : ''}`}
                  style={cssVars({ '--i': k })}
                  onClick={() => {
                    setLanded(null)
                    onTwist(t.id || undefined)
                  }}
                  data-testid={`event-twist-${t.id || 'classic'}`}
                >
                  {t.name}
                  {t.fx && <TwistFxGlyph className="evpop__chip-fx" />}
                </button>
              )
            })}
            <button type="button" className="evpop__roll" onClick={roll} disabled={hop !== null} title="Roll a twist" aria-label="Roll a twist" style={cssVars({ '--i': chips.length })} data-testid="event-twist-roll">
              <Dice />
            </button>
          </div>
          <p className={`evpop__twist${chosen.id && hop === null ? '' : ' evpop__twist--plain'}`} key={hop !== null ? 'rolling' : chosen.id} data-testid="event-twist-text">
            <span className="evpop__dare">{hop !== null ? 'Rolling\u2026' : innerQuotes(chosen.text)}</span>
            {/* a twist with fx: what the house does while the game is on, after the closing quote */}
            {hop === null && chosen.fx && (
              <span className="evpop__fx">
                <TwistFxGlyph />
                {TWIST_FX_SAYS[chosen.fx]}
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="evpop__howto" style={cssVars({ '--i': 6 })}>
        <button type="button" className={`evpop__fold${open ? ' open' : ''}`} aria-expanded={open} onClick={() => setOpen((o) => !o)} data-testid="event-howto">
          <span className="evpop__key">How to play</span>
          <small>{foldCaption(rules.players, teams)}</small>
          <ChevronDown size={12} strokeWidth={2} />
        </button>
        {open && (
          <div className="evpop__rules">
            <p className="evpop__setup">{rules.setup}</p>
            <ol>
              {rules.steps.map((step, k) => (
                <li key={k} style={cssVars({ '--i': k })}>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </>
  )
}

/** the fold's caption at rest: who runs it and the cues, or how much of the sheet the host rewrote */
const detailCaption = (det: EventDetail, changed: number) => {
  if (changed) return `${changed} of yours · run by ${det.runBy || 'you'}`
  const bits = [`run by ${det.runBy || 'you'}`, lightsSays(det.lights), det.prize && 'a prize', det.secret && 'off the invite'].filter(Boolean)
  return bits.join(' · ')
}
const PITCH_MAX = 110
const SHORT_MAX = 48

/**
 * The run-of-show sheet for this event, folded under the rules: what guests read, who runs it, what they bring, the
 * prize, the music and lights cues, the contest's categories, and whether it is on the invite at all. Every field
 * arrives filled from the preset, so the host edits a sheet rather than facing a form; a changed field wears a gold dot.
 */
function DetailRows({ ev, names, i, onDetail }: { ev: PartyEvent; names: string[]; i: number; onDetail: (patch: Partial<EventDetail>) => void }) {
  const [open, setOpen] = useState(false)
  const det = detailOf(ev)
  const changed = new Set(changedFields(ev))
  // the host's own chip plus the first four names on the guest list; a run-by not among them shows as its own lit chip
  const chips = ['', ...names.slice(0, 4).map(firstOf).filter(Boolean)]
  const extra = det.runBy && !chips.includes(det.runBy) ? det.runBy : null
  const mark = (k: keyof EventDetail) => (changed.has(k) ? <i className="evpop__dot" aria-label="changed" /> : null)
  const text = (k: 'bring' | 'prize' | 'music', label: string, placeholder: string, max = SHORT_MAX) => (
    <label className="evpop__field">
      <span className="evpop__key">
        {label}
        {mark(k)}
      </span>
      <input value={det[k]} maxLength={max} placeholder={placeholder} onChange={(e) => onDetail({ [k]: e.target.value })} data-testid={`event-${k}`} />
    </label>
  )
  const costume = ev.kind === 'costume'
  return (
    <div className="evpop__howto evpop__sheet" style={cssVars({ '--i': i })}>
      <button type="button" className={`evpop__fold${open ? ' open' : ''}`} aria-expanded={open} onClick={() => setOpen((o) => !o)} data-testid="event-details">
        <span className="evpop__key">On the night</span>
        <small>{detailCaption(det, changed.size)}</small>
        <ChevronDown size={12} strokeWidth={2} />
      </button>
      {open && (
        <div className="evpop__rules evpop__sheetin" data-testid="event-details-open">
          <label className="evpop__field evpop__field--top">
            <span className="evpop__key">
              Guests read{mark('pitch')}
            </span>
            <textarea className="evpop__pitch" value={det.pitch} rows={2} maxLength={PITCH_MAX} placeholder="One line under the name" onChange={(e) => onDetail({ pitch: e.target.value.replace(/\n/g, ' ') })} aria-label="What guests read" data-testid="event-pitch" />
          </label>
          <div className="evpop__field evpop__field--chips">
            <span className="evpop__key">
              Run by{mark('runBy')}
            </span>
            <div className="evpop__chips evpop__chips--quiet" role="radiogroup" aria-label="Who runs it">
              {chips.map((n, k) => (
                <button key={n || 'you'} type="button" role="radio" aria-checked={det.runBy === n} className={det.runBy === n ? 'on' : ''} style={cssVars({ '--i': k })} onClick={() => onDetail({ runBy: n })} data-testid={`event-runby-${n ? n.toLowerCase() : 'you'}`}>
                  {n || 'You'}
                </button>
              ))}
              {extra && (
                <button type="button" role="radio" aria-checked className="on" data-testid="event-runby-other">
                  {extra}
                </button>
              )}
              <input
                className="evpop__chipin"
                placeholder="A guest's name"
                maxLength={24}
                aria-label="Someone else runs it"
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  const n = firstOf(e.currentTarget.value)
                  if (n) onDetail({ runBy: n.charAt(0).toUpperCase() + n.slice(1) })
                  e.currentTarget.value = ''
                  e.currentTarget.blur()
                }}
                data-testid="event-runby-input"
              />
            </div>
          </div>
          {text('bring', 'Bring', 'Nothing to bring')}
          {text('prize', 'Prize', 'No prize')}
          {text('music', 'Music', 'Whatever is on')}
          <div className="evpop__field">
            <span className="evpop__key">
              Lights{mark('lights')}
            </span>
            <div className="evpop__seg" role="radiogroup" aria-label="Lights cue" style={cssVars({ '--n': LIGHTS.length, '--on': LIGHTS.findIndex((l) => l.id === det.lights) })}>
              <span className="evpop__thumb" aria-hidden="true" />
              {LIGHTS.map((l) => (
                <button key={l.id} type="button" role="radio" aria-checked={det.lights === l.id} className={det.lights === l.id ? 'on' : ''} onClick={() => onDetail({ lights: l.id })} data-testid={`event-lights-${l.id}`}>
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          {costume && (
            <label className="evpop__field">
              <span className="evpop__key">
                Judged{mark('categories')}
              </span>
              <input
                defaultValue={det.categories.join(', ')}
                key={ev.id}
                maxLength={120}
                placeholder="Scariest, Funniest"
                onBlur={(e) => onDetail({ categories: e.target.value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 6) })}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                aria-label="Contest categories, comma separated"
                data-testid="event-categories"
              />
            </label>
          )}
          <div className="evpop__field">
            <span className="evpop__key">
              Invite{mark('secret')}
            </span>
            <div className="evpop__seg" role="radiogroup" aria-label="On the invite" style={cssVars({ '--n': 2, '--on': det.secret ? 1 : 0 })}>
              <span className="evpop__thumb" aria-hidden="true" />
              <button type="button" role="radio" aria-checked={!det.secret} className={det.secret ? '' : 'on'} onClick={() => onDetail({ secret: false })} data-testid="event-secret-off">
                Guests see it
              </button>
              <button type="button" role="radio" aria-checked={det.secret} className={det.secret ? 'on' : ''} onClick={() => onDetail({ secret: true })} data-testid="event-secret-on">
                A surprise
              </button>
            </div>
          </div>
          {changed.size > 0 && (
            <button type="button" className="evpop__ghost evpop__reset" onClick={() => onDetail(Object.fromEntries([...changed].map((k) => [k, undefined])))} data-testid="event-details-reset">
              Back to the preset
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** a game of the host's own: how to play, in their words, with the characters left as the caption */
function CustomRows({ ev, onNotes }: { ev: PartyEvent; onNotes: (notes: string) => void }) {
  const notes = ev.notes ?? ''
  const left = NOTES_MAX - notes.length
  return (
    <div className="evpop__howto" style={cssVars({ '--i': 5 })}>
      <div className="evpop__fold evpop__fold--still">
        <span className="evpop__key">How to play</span>
        <small className={left <= 20 ? 'evpop__cap--low' : ''} data-testid="event-notes-left">
          {notes ? `${left} left` : `up to ${NOTES_MAX} characters`}
        </small>
      </div>
      <textarea
        className="evpop__notes"
        value={notes}
        maxLength={NOTES_MAX}
        rows={3}
        placeholder="Who plays, how you win, what the losers do."
        onChange={(e) => onNotes(e.target.value)}
        aria-label="How to play"
        data-testid="event-notes"
      />
    </div>
  )
}
