// The left build rail and its trays: decor (room toys, yard things and scares), events, looks, shop, crowd flow, the plan editor, and Jack.
import { useEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { useInsight } from '../insight/store'
import { roomPhrase } from '../layout/derive'
import type { PropKind } from '../layout/types'
import { EventLibrary } from './EventLibrary'
import { ShopList } from './ShopList'
import { LooksTray } from './LooksTray'
import { LensPill } from './LensPill'
import { addBar, addFood, addSpeaker, removeBars, removeFoods, removeSpeakers } from '../state/musicBeat'
import { usePlaces } from '../state/placeDecor'
import { useCohost } from '../state/cohost'
import { SCARE_NAME, useScareBox } from '../state/scareActions'
import type { ScareKind } from '../sim/types'
import { SCARE_ART } from './cueGlyphs'
import { LightBrush } from './LightBrush'
import pumpkinPng from '../assets/icons/pumpkin.webp'
import candlesPng from '../assets/icons/candles.webp'
import ghostPng from '../assets/icons/ghost.webp'
import fogPng from '../assets/icons/fog.webp'
import animatronicPng from '../assets/icons/animatronic.webp'
import speakerPng from '../assets/icons/speaker.webp'
import drinksPng from '../assets/icons/drinks.webp'
import applesPng from '../assets/icons/apples.webp'
import ticketPng from '../assets/icons/ticket.webp'
import trailsPng from '../assets/icons/trails.webp'
import planPng from '../assets/icons/plan.webp'
import bagPng from '../assets/icons/bag.webp'
import jackPng from '../assets/icons/jack.webp'
import { cssVars } from './cssVars'
import './rail.css'

/* Toy art: generated raster set (provenance in src/assets/icons/prompts.json). */
const TOYS: { kind: PropKind; label: string; one: string; src: string; scale?: number }[] = [
  { kind: 'pumpkin', label: 'Pumpkins', one: 'pumpkin', src: pumpkinPng },
  { kind: 'candle', label: 'Candles', one: 'candle cluster', src: candlesPng },
  { kind: 'ghost', label: 'Ghosts', one: 'ghost', src: ghostPng },
  { kind: 'fog', label: 'Fog', one: 'fog puff', src: fogPng, scale: 1.2 },
]

/* The scare box: each scare, and what the hint says while it is held. Only a fog roll has a product to buy. */
const SCARES: { kind: ScareKind; where: string; shop: string }[] = [
  { kind: 'flicker', where: 'Tap a room', shop: 'Not on the shopping list yet' },
  { kind: 'slam', where: 'Tap a room near its door', shop: 'Not on the shopping list yet' },
  { kind: 'fog', where: 'Tap a room or the yard', shop: 'The shop adds a fog machine' },
]

type Group = 'decor' | 'events' | 'looks' | null

/**
 * The left rail: everything you can put into the world, SimCity-style. One tile per family;
 * a tile opens a tray of its toys beside it. Crowd flow and the plan editor live here too.
 */
export function BuildRail() {
  const [open, setOpen] = useState<Group>(null)
  const activeProp = useToy((s) => s.activeProp)
  const setActiveProp = useToy((s) => s.setActiveProp)
  const attractionSelected = useToy((s) => s.party.attractionSelected)
  const selectAttraction = useToy((s) => s.selectAttraction)
  const setEditing = useToy((s) => s.setEditing)
  const lastPlacedId = useToy((s) => s.lastPlacedId)
  const props = useToy((s) => s.props)
  const layout = useToy((s) => s.layout)
  const showFlow = useInsight((s) => s.show)
  const toggleFlow = useInsight((s) => s.toggle)
  const hasSpeaker = useToy((s) => s.yardProps.some((p) => p.kind === 'speaker'))
  const hasBar = useToy((s) => s.yardProps.some((p) => p.kind === 'bar'))
  const hasFood2 = useToy((s) => s.yardProps.filter((p) => p.kind === 'food').length > 1)
  const shopOpen = useToy((s) => s.shopOpen)
  const setShopOpen = useToy((s) => s.setShopOpen)
  const jackOpen = useCohost((s) => s.open)
  const scare = useScareBox((s) => s.held)
  const scareNote = useScareBox((s) => s.note)
  const holdScare = useScareBox((s) => s.hold)
  const [dropped, setDropped] = useState<{ text: string; id: string | null } | null>(null)
  // the toy the hint last named: a later change to the props (an undo, a look) never names it again
  const shownId = useRef<string | null>(null)
  const hintTimer = useRef(0)

  useEffect(() => {
    if (!lastPlacedId || lastPlacedId === shownId.current) return
    const p = props.find((x) => x.id === lastPlacedId)
    if (!p) return
    shownId.current = lastPlacedId
    const room = layout.rooms.find((r) => r.id === p.roomId)
    setDropped({ text: `Dropped a ${TOYS.find((t) => t.kind === p.kind)?.one ?? p.kind} in the ${room ? roomPhrase(room.name) : 'room'}`, id: p.id })
    window.clearTimeout(hintTimer.current)
    hintTimer.current = window.setTimeout(() => setDropped(null), 5000)
  }, [lastPlacedId, props, layout])
  // the hint's timer never outlives the tray
  useEffect(() => () => window.clearTimeout(hintTimer.current), [])

  // take the last toy back out of its room; the store's prop change plays the remove sound (audio/sfx.ts)
  const undoDrop = (id: string) => {
    window.clearTimeout(hintTimer.current)
    useToy.getState().removeProp(id)
    setDropped({ text: 'Took it back.', id: null })
    hintTimer.current = window.setTimeout(() => setDropped(null), 2600)
  }
  const undoId = dropped?.id ?? null

  // a scare is held only while the decor tray is open; Escape puts it down
  useEffect(() => {
    if (open !== 'decor') useScareBox.getState().hold(null)
  }, [open])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && useScareBox.getState().held) useScareBox.getState().hold(null)
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
      useScareBox.getState().hold(null)
    }
  }, [])
  // the scare's note (set, or why not) stays a few seconds, like a dropped toy's
  useEffect(() => {
    if (!scareNote) return
    const id = window.setTimeout(() => useScareBox.setState({ note: null }), 5000)
    return () => window.clearTimeout(id)
  }, [scareNote])

  // decorating (the Decor or Looks tray open): every room and yard shows its tag, bare ones with a hollow ring
  useEffect(() => {
    usePlaces.getState().setTags(open === 'decor' || open === 'looks')
    return () => usePlaces.getState().setTags(false)
  }, [open])

  // Jack and the trays share the space beside the rail: opening one closes the other (the nudge opens Jack too)
  useEffect(
    () =>
      useCohost.subscribe((s, was) => {
        if (s.open && !was.open) {
          setOpen(null)
          if (useToy.getState().activeProp) useToy.getState().setActiveProp(null)
          useScareBox.getState().hold(null)
        }
      }),
    [],
  )

  const toggleGroup = (g: Group) => {
    setOpen((o) => (o === g ? null : g))
    if (g !== 'decor' && activeProp) setActiveProp(null)
    if (open !== g) useCohost.getState().setOpen(false)
  }

  // i is the tile's place in the rail, for the settle-in stagger (index.css)
  const tile = (i: number, g: Exclude<Group, null>, label: string, art: React.ReactNode, on = false, testid?: string) => (
    <button
      className={`rail__tile${open === g ? ' open' : ''}${on ? ' on' : ''}`}
      onClick={() => toggleGroup(g)}
      aria-expanded={open === g}
      data-testid={testid ?? `rail-${g}`}
      style={cssVars({ '--i': i })}
    >
      <span className="rail__art">{art}</span>
      <span className="rail__label">{label}</span>
    </button>
  )

  return (
    <>
    <div className="rail" data-testid="build-rail" style={cssVars({ '--i': 3 })}>
      <div className="rail__tiles">
        {/* candles, not the pumpkin: Jack is the pumpkin at the foot of the rail */}
        {tile(0, 'decor', 'Decor', <img src={candlesPng} alt="" draggable={false} />, !!activeProp || attractionSelected || !!scare)}
        {tile(1, 'events', 'Events', <img src={ticketPng} alt="" draggable={false} />)}
        {tile(2, 'looks', 'Looks', <img src={ghostPng} alt="" draggable={false} />)}
        <span className="rail__gap" />
        <button className={`rail__tile${showFlow ? ' on' : ''}`} onClick={toggleFlow} aria-pressed={showFlow} data-testid="insight-toggle" style={cssVars({ '--i': 3 })}>
          <span className="rail__art"><img src={trailsPng} alt="" draggable={false} /></span>
          <span className="rail__label">Flow</span>
        </button>
        <button className="rail__tile" onClick={() => setEditing(true)} data-testid="edit-house" style={cssVars({ '--i': 4 })}>
          <span className="rail__art"><img src={planPng} alt="" draggable={false} /></span>
          <span className="rail__label">Plan</span>
        </button>
        <button
          className={`rail__tile${shopOpen ? ' open' : ''}`}
          onClick={() => {
            setOpen(null)
            setShopOpen(!shopOpen)
          }}
          aria-expanded={shopOpen}
          data-testid="rail-shop"
          style={cssVars({ '--i': 5 })}
        >
          <span className="rail__art"><img src={bagPng} alt="" draggable={false} /></span>
          <span className="rail__label">Shop</span>
        </button>
        {/* Jack the co-host: the one tile with a face; his panel and nudge are ui/Cohost.tsx */}
        <span className="rail__gap rail__gap--jack" />
        <button
          className={`rail__tile rail__tile--jack${jackOpen ? ' open' : ''}`}
          onClick={() => useCohost.getState().setOpen(!jackOpen)}
          aria-expanded={jackOpen}
          data-testid="rail-jack"
          data-sfx={jackOpen ? 'close' : 'open'}
          style={cssVars({ '--i': 6 })}
        >
          <span className="rail__art">
            <span className="rail__candle" aria-hidden="true" />
            <img src={jackPng} alt="" draggable={false} />
          </span>
          <span className="rail__label">Ask Jack</span>
        </button>
      </div>

      {open === 'decor' && (
        <div className="tray tray--decor" data-testid="tray-decor" style={cssVars({ '--row': 0 })}>
          {/* what goes in a room, a hairline, then what stands in the yard; each half keeps its own hint */}
          <div className="tray__half">
            <div className="tray__items">
              {TOYS.map(({ kind, label, src, scale }, i) => (
                <button
                  key={kind}
                  className={`toy${activeProp === kind ? ' active' : ''}`}
                  aria-pressed={activeProp === kind}
                  data-testid={`toy-${kind}`}
                  onClick={() => {
                    if (attractionSelected) selectAttraction(false)
                    holdScare(null)
                    setActiveProp(activeProp === kind ? null : kind)
                  }}
                  style={cssVars({ '--i': i })}
                >
                  <span className="toy__art"><img src={src} alt="" draggable={false} style={scale ? cssVars({ '--art-scale': scale }) : undefined} /></span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
            <p className="tray__hint" aria-live="polite">
              {dropped ? (
                <span className="tray__done" key={dropped.text}>
                  {dropped.text}
                  {undoId !== null && (
                    <button type="button" className="tray__undo" data-testid="tray-undo" data-sfx="none" onClick={() => undoDrop(undoId)}>
                      Undo
                    </button>
                  )}
                </span>
              ) : activeProp ? <>Tap a room to drop a <b>{TOYS.find((t) => t.kind === activeProp)?.one}</b> · Esc puts it down</> : 'Pick a toy, then tap a room.'}
            </p>
          </div>
          <span className="tray__rule" aria-hidden="true" />
          <div className="tray__half">
            <div className="tray__items">
              <button
                className={`toy${attractionSelected ? ' active' : ''}`}
                aria-pressed={attractionSelected}
                data-testid="toy-reaper"
                style={cssVars({ '--i': 4 })}
                onClick={() => {
                  if (activeProp) setActiveProp(null)
                  holdScare(null)
                  selectAttraction(!attractionSelected)
                }}
              >
                <span className="toy__art toy__art--tall"><img src={animatronicPng} alt="" draggable={false} /></span>
                <span>Reaper</span>
              </button>
              <button
                className={`toy${hasSpeaker ? ' active' : ''}`}
                aria-pressed={hasSpeaker}
                data-testid="toy-speaker"
                style={cssVars({ '--i': 5 })}
                onClick={() => {
                  if (hasSpeaker) removeSpeakers()
                  else {
                    selectAttraction(false)
                    addSpeaker()
                  }
                }}
              >
                <span className="toy__art"><img src={speakerPng} alt="" draggable={false} /></span>
                <span>Speaker</span>
              </button>
              <button
                className={`toy${hasBar ? ' active' : ''}`}
                aria-pressed={hasBar}
                data-testid="toy-bar"
                style={cssVars({ '--i': 6 })}
                onClick={() => {
                  if (hasBar) removeBars()
                  else {
                    selectAttraction(false)
                    addBar()
                  }
                }}
              >
                <span className="toy__art"><img src={drinksPng} alt="" draggable={false} /></span>
                <span>Second bar</span>
              </button>
              <button
                className={`toy${hasFood2 ? ' active' : ''}`}
                aria-pressed={hasFood2}
                data-testid="toy-food"
                style={cssVars({ '--i': 7 })}
                onClick={() => {
                  if (hasFood2) removeFoods()
                  else {
                    selectAttraction(false)
                    addFood()
                  }
                }}
              >
                <span className="toy__art"><img src={applesPng} alt="" draggable={false} /></span>
                <span>Second food table</span>
              </button>
            </div>
            <p className="tray__hint">
              {attractionSelected
                ? 'Drag it anywhere in the yard. Rotate from its tag.'
                : hasSpeaker || hasBar || hasFood2
                  ? 'Drag a speaker or a table to move it; the same night replays with it there.'
                  : 'The reaper fires when a guest wanders close. A speaker makes a dance floor; a second bar or food table splits the line.'}
            </p>
          </div>
          <span className="tray__rule" aria-hidden="true" />
          {/* the scares: pick one, tap where; it lands on the timeline at the playhead and plays on every replay */}
          <div className="tray__half tray__half--scares" data-testid="tray-scares">
            <div className="tray__items">
              {SCARES.map(({ kind }, i) => (
                <button
                  key={kind}
                  className={`toy toy--scare${scare === kind ? ' active' : ''}`}
                  aria-pressed={scare === kind}
                  data-testid={`scare-${kind}`}
                  style={cssVars({ '--i': 8 + i })}
                  onClick={() => {
                    if (activeProp) setActiveProp(null)
                    if (attractionSelected) selectAttraction(false)
                    holdScare(scare === kind ? null : kind)
                  }}
                >
                  <span className="toy__art"><img src={SCARE_ART[kind]} alt="" draggable={false} /></span>
                  <span>{SCARE_NAME[kind]}</span>
                </button>
              ))}
            </div>
            <p className="tray__hint" data-testid="scare-hint" aria-live="polite">
              {scareNote ? (
                <span className={scareNote.ok ? 'tray__done' : 'tray__done tray__done--no'} key={scareNote.n}>
                  {scareNote.text}
                </span>
              ) : scare ? (
                <>
                  {SCARES.find((s) => s.kind === scare)?.where} · Esc puts it down. <span className="tray__aside">{SCARES.find((s) => s.kind === scare)?.shop}</span>
                </>
              ) : (
                'Pick a scare, then tap where. It plays at the playhead, and again on every replay.'
              )}
            </p>
          </div>
          <span className="tray__rule" aria-hidden="true" />
          {/* the light brush: pick a light, sweep it across rooms; one replay when it lifts */}
          <LightBrush />
        </div>
      )}

      {showFlow && <LensPill tucked={open !== null || jackOpen} />}

      {open === 'events' && (
        <div className="tray tray--lib" data-testid="tray-events">
          <EventLibrary testPrefix="rail" onDone={() => setOpen(null)} />
        </div>
      )}
      {open === 'looks' && (
        <div className="tray tray--looks" data-testid="tray-looks" style={cssVars({ '--row': 3 })}>
          <LooksTray />
        </div>
      )}
    </div>
    <ShopList />
    </>
  )
}
