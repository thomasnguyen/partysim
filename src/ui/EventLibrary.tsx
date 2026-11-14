// The event library both the rail's Events tray and the timeline's add menu render; the presets are EVENT_PRESETS in sim/types.ts,
// the games' rules GAME_RULES in sim/games.ts. Under Scares sits the game card: the back of the box for whichever row the pointer is on.
import { useEffect, useRef, useState } from 'react'
import { EVENT_PRESETS, PRESET_IDS, TROUBLE_KINDS, type PresetGroup, type PresetId } from '../sim/types'
import { GAME_RULES } from '../sim/games'
import { whereWord } from '../sim/runOfShow'
import { clockLabel } from '../sim/clock'
import { useToy } from '../state/store'
import { EventGlyph, eventTone } from './EventChip'
import { Arrow, Check, Guests, Plus, TWIST_FX_SAYS, TwistFxGlyph } from './icons'
import { PHONE, useMedia } from './media'
import { markNameFocus } from './nameFocus'
import { cssVars } from './cssVars'
import { TROUBLE_ART } from './cueGlyphs'
import { dropTrouble, rollTrouble, TROUBLE_LEN, TROUBLE_NAME, TROUBLE_SAYS, useTroubleNote } from '../state/troubleActions'
import diceArt from '../assets/icons/trouble-dice.webp'
import './events.css'

const GROUPS: { id: PresetGroup; label: string }[] = [
  { id: 'games', label: 'Games' },
  { id: 'moments', label: 'Moments' },
  { id: 'scares', label: 'Scares' },
]
/** the library, by group; 'custom' is not a row of its own, it is the "New game" row */
const BY_GROUP: Record<PresetGroup, PresetId[]> = {
  games: PRESET_IDS.filter((id) => EVENT_PRESETS[id].group === 'games' && id !== 'custom'),
  moments: PRESET_IDS.filter((id) => EVENT_PRESETS[id].group === 'moments'),
  scares: PRESET_IDS.filter((id) => EVENT_PRESETS[id].group === 'scares'),
}

/** what happens when a moment or a scare fires (games have rules instead): the body of its card, only what the sim shows */
const HAPPENS: Partial<Record<PresetId, string>> = {
  custom: 'Name it, pick who plays and write your own how-to in the editor; guests read it on the invite.',
  food: 'The potluck lands on the long table and most of the yard drifts over to it; the dishes guests claimed under Bring are what is on it.',
  costume: 'Everyone drifts to the stage, the crowd cheers, and the winner hops under a crown while confetti falls.',
  toast: 'Glasses up at the bar, one short speech, and the whole yard says the same word at once.',
  movie: 'Lights down in the living room; guests circle the screen and stay put until the credits.',
  dj: 'A booth goes up against the speaker (on the back lawn when there is none) and the dancers pack in round it, hopping on the speaker’s beat.',
  'last-call': 'The bar pours its last round and the yard empties slowly toward the gate, in costume, in the dark.',
  scare: 'The reaper lurches awake on cue; whoever is nearest jumps, then laughs about it for the rest of the night.',
}
/** column-2 rows wait this long before they take the card, so a pointer crossing them on its way down to the card does not flip it */
const HOVER_INTENT_MS = 130

/** one event's card: a game reads like the back of its box, a moment or scare says what happens */
function Card({ id, out, onOut }: { id: PresetId; out?: boolean; onOut?: () => void }) {
  const p = EVENT_PRESETS[id]
  const rules = GAME_RULES[id]
  /** the twist whose rule the setup line is showing: hovered on the desktop, tapped on the phone */
  const [hot, setHot] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)
  const twist = rules?.twists.find((t) => t.id === (hot ?? pinned))
  /** a game with a twist that changes the house: its setup line keeps a third line open for the clause, other cards stay two */
  const hasFx = !!rules?.twists.some((t) => t.fx)
  return (
    <div
      className={`evcard evcard--${out ? 'out' : 'in'}${hasFx ? ' evcard--fx' : ''} ${eventTone(p.kind)}`}
      data-testid={out ? undefined : 'evlib-card'}
      data-preset={id}
      onAnimationEnd={out ? (e) => e.target === e.currentTarget && onOut?.() : undefined}
      aria-hidden={out || undefined}
    >
      <div className="evcard__top">
        <span className="evcard__tile">
          <EventGlyph icon={p.icon} size={34} />
        </span>
        <div className="evcard__title">
          <b>{p.label}</b>
          <span className="evcard__players">
            <Guests />
            {rules ? rules.players : <>{p.duration} min <i>·</i> {whereWord({ place: 'auto', style: p.style })}</>}
          </span>
        </div>
      </div>
      {rules ? (
        <>
          {/* the setup line, or the hot twist's rule flipped over it in the tone; keyed so each swap flips */}
          <p key={twist?.id ?? 'setup'} className={`evcard__setup${twist ? ' is-twist' : ''}${twist?.fx ? ' has-fx' : ''}`} data-testid="evlib-setup">
            {twist ? twist.text : rules.setup}
            {/* a twist with fx says what the house does, led by the house mark */}
            {twist?.fx && (
              <span className="evcard__fx">
                <TwistFxGlyph />
                {TWIST_FX_SAYS[twist.fx]}
              </span>
            )}
          </p>
          <ol className="evcard__steps">
            {rules.steps.map((s, i) => (
              <li key={i} style={cssVars({ '--i': i })}>
                <i>{i + 1}</i>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <div className="evcard__twists" onMouseLeave={() => setHot(null)}>
            <span className="evcard__lab">Twists</span>
            {rules.twists.map((t) => {
              const on = t.id === (hot ?? pinned)
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`evcard__twist${on ? ' is-on' : ''}`}
                  data-testid={`evlib-twist-${t.id}`}
                  tabIndex={out ? -1 : 0}
                  onMouseEnter={() => setHot(t.id)}
                  onFocus={() => setHot(t.id)}
                  onBlur={() => setHot(null)}
                  onClick={() => setPinned((cur) => (cur === t.id ? null : t.id))}
                >
                  {on && <Check />}
                  {t.name}
                  {t.fx && <TwistFxGlyph className="evcard__twist-fx" />}
                </button>
              )
            })}
          </div>
          <p className="evcard__needs">
            <span className="evcard__lab">Needs</span>
            {rules.supplies.map((s, i) => (
              <span key={s.id} title={s.qty}>
                {i > 0 && <i> · </i>}
                {s.item}
              </span>
            ))}
          </p>
        </>
      ) : (
        <p className="evcard__happens">{HAPPENS[id]}</p>
      )}
    </div>
  )
}

/**
 * Everything the host can drop on the night, grouped Games · Moments · Scares, one row per preset.
 * The rail's Events tray and the timeline's add menu both render this, so the two never drift.
 * Picking a row adds it at the playhead and selects it (the editor opens over its pin); `onDone` closes the host.
 * Hovering or focusing a row shows its card under Scares; on the phone a tap opens the card in place with the add button.
 */
export function EventLibrary({ testPrefix, onDone }: { testPrefix: 'rail' | 'timeline'; onDone: () => void }) {
  const addEvent = useToy((s) => s.addEvent)
  const selectEvent = useToy((s) => s.selectEvent)
  const minute = useToy((s) => s.party.minute)
  const startMin = useToy((s) => s.party.startMin)
  const phone = useMedia(PHONE)
  /** the card on show, and the one fading out under it so the pane never flashes empty */
  const [shown, setShown] = useState<PresetId>('beer-pong')
  const [prev, setPrev] = useState<PresetId | null>(null)
  /** the phone: the row that was tapped, read in place; the last one so "All events" comes back to it */
  const [opened, setOpened] = useState<PresetId | null>(null)
  const lastOpened = useRef<PresetId | null>(null)
  const intent = useRef<ReturnType<typeof setTimeout> | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const clearIntent = () => {
    if (intent.current) clearTimeout(intent.current)
    intent.current = null
  }
  useEffect(() => clearIntent, [])
  /* back from a phone card: bring the row that was read back under the thumb */
  useEffect(() => {
    if (opened || !lastOpened.current || !listRef.current) return
    const id = lastOpened.current === 'custom' ? `${testPrefix}-new-game` : `${testPrefix}-preset-${lastOpened.current}`
    listRef.current.querySelector(`[data-testid="${id}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [opened, testPrefix])

  const show = (id: PresetId) => {
    clearIntent()
    if (id === shown) return
    setPrev(shown)
    setShown(id)
  }
  /** games take the card at once; moments and scares wait a beat, since the pointer crosses them to reach the card */
  const enter = (id: PresetId, group: PresetGroup) => {
    if (group === 'games') return show(id)
    clearIntent()
    intent.current = setTimeout(() => show(id), HOVER_INTENT_MS)
  }
  const add = (id: PresetId) => {
    const evId = addEvent(id, Math.floor(minute))
    if (id === 'custom') markNameFocus(evId)
    selectEvent(evId)
    onDone()
  }
  const open = (id: PresetId) => {
    lastOpened.current = id
    setOpened(id)
  }
  const pick = (id: PresetId) => (phone ? open(id) : add(id))
  const note = useTroubleNote((s) => s.note)
  /** a trouble landed: close like an event does, unless the hint has something to say first */
  const troubled = (ok: boolean) => {
    const n = useTroubleNote.getState().note
    if (ok && n && !n.keep) onDone()
  }
  const at = clockLabel(minute, startMin)

  if (phone && opened) {
    return (
      <div className="evlib evlib--open" data-testid={`${testPrefix}-library`}>
        <button className="evlib__back" data-testid="evlib-back" onClick={() => setOpened(null)}>
          <Arrow />
          All events
        </button>
        <Card key={opened} id={opened} />
        <button className="evlib__add" data-testid="evlib-add" onClick={() => add(opened)}>
          <Plus />
          Add at <b>{at}</b>
        </button>
      </div>
    )
  }

  let i = 0
  return (
    <div ref={listRef} className="evlib" data-testid={`${testPrefix}-library`}>
      {GROUPS.map((g) => (
        <section key={g.id} className={`evlib__group evlib__group--${g.id}`}>
          {/* oxlint-disable-next-line react/immutability -- a render-time stagger index, reset each render */}
          <h3 className="evlib__head" style={cssVars({ '--i': i++ })}>
            {g.label}
          </h3>
          {g.id === 'games' && phone && (
            <p className="evlib__hint" style={cssVars({ '--i': i++ })}>
              Tap one to read the box; it lands at <b>{at}</b>.
            </p>
          )}
          {g.id === 'games' && (
            <button
              className={`evlib__row evlib__row--new${!phone && shown === 'custom' ? ' is-shown' : ''}`}
              style={cssVars({ '--i': i++ })}
              data-testid={`${testPrefix}-new-game`}
              onClick={() => pick('custom')}
              onMouseEnter={() => enter('custom', 'games')}
              onFocus={() => show('custom')}
            >
              <span className="evlib__glyph">
                <Plus />
              </span>
              <span className="evlib__text">
                <b>New game</b>
                <small>Name it, place it, pick who plays</small>
              </span>
            </button>
          )}
          {BY_GROUP[g.id].map((id) => {
            const p = EVENT_PRESETS[id]
            return (
              <button
                key={id}
                className={`evlib__row${!phone && shown === id ? ' is-shown' : ''}`}
                style={cssVars({ '--i': i++ })}
                data-testid={`${testPrefix}-preset-${id}`}
                onClick={() => pick(id)}
                onMouseEnter={() => enter(id, g.id)}
                onMouseLeave={g.id === 'games' ? undefined : clearIntent}
                onFocus={() => show(id)}
              >
                <span className="evlib__glyph">
                  <EventGlyph icon={p.icon} size={18} />
                </span>
                <span className="evlib__text">
                  <b>{p.label}</b>
                  <small>{p.blurb}</small>
                </span>
                <span className="evlib__dur">{p.duration} min</span>
              </button>
            )
          })}
          {g.id === 'games' && !phone && (
            <p className="evlib__hint" style={cssVars({ '--i': i++ })}>
              Lands at <b>{at}</b>; drag its pin after.
            </p>
          )}
        </section>
      ))}
      {/* trouble: optional bad moments to rehearse, at the playhead; nothing is scored */}
      <section className="evlib__group evlib__group--trouble" data-testid="evlib-trouble">
        <h3 className="evlib__head" style={cssVars({ '--i': i++ })}>
          Trouble
        </h3>
        {TROUBLE_KINDS.map((k) => (
          // oxlint-disable-next-line react/immutability -- the render-time stagger index, as above
          <button key={k} className="evlib__row evlib__row--art" style={cssVars({ '--i': i++ })} data-testid={`trouble-${k}`} onClick={() => troubled(!!dropTrouble(k))}>
            <span className="evlib__glyph">
              <img src={TROUBLE_ART[k]} alt="" width={36} height={36} draggable={false} />
            </span>
            <span className="evlib__text">
              <b>{TROUBLE_NAME[k]}</b>
              <small>{TROUBLE_SAYS[k]}</small>
            </span>
            <span className="evlib__dur">{TROUBLE_LEN[k]}</span>
          </button>
        ))}
        <button
          className="evlib__row evlib__row--art evlib__row--roll"
          style={cssVars({ '--i': i++ })}
          data-testid="trouble-roll"
          onClick={() => {
            rollTrouble()
            troubled(!!useTroubleNote.getState().note?.ok)
          }}
        >
          <span className="evlib__glyph">
            <img src={diceArt} alt="" width={36} height={36} draggable={false} />
          </span>
          <span className="evlib__text">
            <b>Roll trouble</b>
            <small>The night's seed picks one and when</small>
          </span>
        </button>
        <p key={note?.n ?? 0} className={`evlib__hint${note && !note.ok ? ' is-no' : ''}`} style={cssVars({ '--i': i++ })} data-testid="trouble-hint" aria-live="polite">
          {note?.keep ? note.text : <>Optional. Nothing is scored; lands at <b>{at}</b>.</>}
        </p>
      </section>
      {!phone && (
        <div className="evlib__pane" style={cssVars({ '--i': i++ })}>
          {/* the leaving card keeps its key, so it is the same node fading out and never replays its entrance */}
          <div className="evlib__stack">
            {prev && <Card key={prev} id={prev} out onOut={() => setPrev(null)} />}
            <Card key={shown} id={shown} />
          </div>
        </div>
      )}
    </div>
  )
}
