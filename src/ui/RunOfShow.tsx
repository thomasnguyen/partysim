// The run of show: the host's night as one readable sheet over the timeline, one row per event in order (time, toy,
// name and twist, where, who runs it, the cues, what it needs), a tap opens that event's editor, and Copy puts the
// whole sheet on the clipboard as plain text for a group chat or the fridge door.
import { useState } from 'react'
import { useToy } from '../state/store'
import { clockLabel, dateLabel, formatClock } from '../sim/clock'
import { rulesOf, twistOf, type GameRules } from '../sim/games'
import { detailOf, lightsSays, runOfShowText, whereWord } from '../sim/runOfShow'
import type { PartyEvent } from '../sim/types'
import { partyDb, useCollection } from '../party/db'
import type { SlotDoc } from '../party/seed'
import { prepOf, suppliesOf } from '../shop/prep'
import { EventGlyph, eventTone } from './EventChip'
import { useShopLines } from './shopLines'
import { Check, Link } from './icons'
import { cssVars } from './cssVars'
import { NightCheck } from './NightCheck'
import { copyText } from './inviteLink'
import './runofshow.css'

/** the cue column: music, then lights, in words the host calls out */
const cueOf = (ev: PartyEvent) => {
  const det = detailOf(ev)
  return [det.music && `music: ${det.music}`, lightsSays(det.lights)].filter(Boolean).join(' · ')
}
/** what a game needs, for the twist in play */
const needsOf = (ev: PartyEvent) => suppliesOf(ev).join(', ')

/** the device pref that keeps the ticked checklist lines, by their text */
const PREP_KEY = 'prep-done'
const readTicked = (): string[] => {
  try {
    const v: unknown = JSON.parse(partyDb.pref(PREP_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string') : []
  } catch {
    return []
  }
}
/** the checklist's three groups, in the order prepOf returns them */
const WHEN = [
  { id: 'week', label: 'This week' },
  { id: 'day', label: 'The day before' },
  { id: 'hour', label: 'The last hour' },
] as const

/** a game's supplies for the twist in play, each with how many ("Party cups (40 cups)"), for the printed rules card */
const suppliesWithQty = (ev: PartyEvent, rules: GameRules) =>
  rules.supplies
    .filter((s) => !s.twist || s.twist === ev.twist)
    .map((s) => (s.qty ? `${s.item} (${s.qty})` : s.item))
    .join(', ')

export function RunOfShow({ onDone }: { onDone: () => void }) {
  const events = useToy((s) => s.party.events)
  const startMin = useToy((s) => s.party.startMin)
  const date = useToy((s) => s.party.date)
  const minute = useToy((s) => s.party.minute)
  const select = useToy((s) => s.selectEvent)
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)
  const sorted = [...events].sort((a, b) => a.at - b.at)
  const copy = async () => {
    const text = runOfShowText(events, startMin, `${dateLabel(date)} · from ${formatClock(startMin, { minutes: 'nonzero' })}`)
    // "Copied" only when the browser took it; a refusal says so (the sheet is still on screen to read off)
    const ok = await copyText(text)
    setCopied(ok)
    setFailed(!ok)
    window.setTimeout(() => {
      setCopied(false)
      setFailed(false)
    }, 2600)
  }
  // the row the night is inside right now, so the sheet reads like a stage manager's: this is where we are
  const nowId = sorted.filter((e) => minute >= e.at && minute < e.at + e.duration).at(-1)?.id ?? null
  // before the doors: a checklist from what is planned, ticks kept on this device
  const props = useToy((s) => s.props)
  const yardProps = useToy((s) => s.yardProps)
  const { lines } = useShopLines()
  const slots = useCollection<SlotDoc>('potluck')
  const [prepOpen, setPrepOpen] = useState(false)
  const [ticked, setTicked] = useState<string[]>(readTicked)
  const unclaimed = slots.filter((s) => s.claimedBy === null).map((s) => s.item)
  const prep = prepOf({ events: sorted, startMin, props, yardProps, lines, unclaimed })
  const tick = (text: string) => {
    const next = ticked.includes(text) ? ticked.filter((t) => t !== text) : [...ticked, text]
    setTicked(next)
    partyDb.setPref(PREP_KEY, JSON.stringify(next))
  }
  return (
    <div className="tl-fpop ros" role="dialog" aria-label="Run of show" data-testid="run-of-show">
      <p className="ros__printhead">
        {dateLabel(date)} · doors open {formatClock(startMin, { minutes: 'nonzero' })}
      </p>
      <div className="tl-fpop__title">
        Run of show
        <small>
          {sorted.length} {sorted.length === 1 ? 'event' : 'events'} · tap one to edit it
        </small>
      </div>
      <button type="button" className="ros__fold" data-testid="ros-prep-toggle" aria-expanded={prepOpen} onClick={() => setPrepOpen((o) => !o)}>
        Before the doors · {prep.length} things
      </button>
      {prepOpen && (
        <div className="ros__prep" data-testid="ros-prep">
          {WHEN.map((g) => {
            const items = prep.map((p, i) => ({ ...p, i })).filter((p) => p.when === g.id)
            if (!items.length) return null
            return (
              <div key={g.id} className="ros__prepgroup">
                <p className="ros__prephead">{g.label}</p>
                {items.map((p) => {
                  const done = ticked.includes(p.text)
                  return (
                    <label key={p.i} className={`ros__prepitem${done ? ' is-done' : ''}`}>
                      <input type="checkbox" checked={done} onChange={() => tick(p.text)} data-testid={`ros-prep-${p.i}`} /> {p.text}
                    </label>
                  )
                })}
              </div>
            )
          })}
        </div>
      )}
      <ol className="ros__list">
        <li className="ros__row ros__row--doors" style={cssVars({ '--i': 0 })}>
          <time>{clockLabel(0, startMin)}</time>
          <span className="ros__dot" aria-hidden="true" />
          <span className="ros__text">
            <b>Doors open</b>
            <small>{dateLabel(date)} · the street gate, then the drinks</small>
          </span>
        </li>
        {sorted.map((ev, i) => {
          const det = detailOf(ev)
          const twist = twistOf(ev)
          const cue = cueOf(ev)
          const needs = needsOf(ev)
          const done = minute >= ev.at + ev.duration
          return (
            <li key={ev.id} className={`ros__row${ev.id === nowId ? ' is-now' : ''}${done ? ' is-done' : ''}${det.secret ? ' is-secret' : ''}`} style={cssVars({ '--i': i + 1 })}>
              <time>{clockLabel(ev.at, startMin)}</time>
              <button
                type="button"
                className={`ros__glyph ${eventTone(ev.kind)}`}
                aria-label={`Edit ${ev.label}`}
                onClick={() => {
                  select(ev.id)
                  onDone()
                }}
                data-testid={`ros-${ev.id}`}
              >
                <EventGlyph icon={ev.icon} size={14} />
              </button>
              <span className="ros__text">
                <b>
                  {ev.label}
                  {twist && <em>{twist.name}</em>}
                  {det.secret && <i className="ros__secret">surprise</i>}
                </b>
                <small>
                  {ev.duration} min {whereWord(ev)} · {det.runBy ? `${det.runBy} runs it` : 'you run it'}
                </small>
                {(cue || needs || det.prize) && (
                  <small className="ros__cues">
                    {cue && <span>{cue}</span>}
                    {needs && <span>needs {needs}</span>}
                    {det.prize && <span>prize: {det.prize}</span>}
                  </small>
                )}
              </span>
            </li>
          )
        })}
      </ol>
      <NightCheck />
      <div className="ros__cards" data-testid="ros-cards">
        {sorted.map((ev) => {
          const rules = rulesOf(ev)
          if (!rules) return null
          const twist = twistOf(ev)
          return (
            <article key={ev.id} className="ros__card">
              <h3>{`${ev.label} · ${formatClock(startMin + ev.at, { minutes: 'nonzero' })}`}</h3>
              <p>
                <b>Players:</b> {rules.players}
              </p>
              <p>
                <b>Set up:</b> {rules.setup}
              </p>
              <ol>
                {rules.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              {twist && (
                <p>
                  <b>{twist.name}:</b> {twist.text}
                </p>
              )}
              <p>You need: {suppliesWithQty(ev, rules)}</p>
              <p>Runs it: {detailOf(ev).runBy || 'the host'}</p>
            </article>
          )
        })}
      </div>
      <div className="tl-fpop__row ros__foot">
        <span className="tl-fpop__hint">Guests see the same night under Tonight on the invite.</span>
        <button type="button" className="tl-fpop__ghost ros__print" onClick={() => window.print()} data-testid="ros-print">
          Print
        </button>
        <button type="button" className={`tl-fpop__ghost ros__copy${copied ? ' is-copied' : ''}`} onClick={() => void copy()} data-testid="ros-copy" aria-live="polite">
          {copied ? <Check /> : <Link />}
          {copied ? 'Copied' : failed ? 'Could not copy' : 'Copy as text'}
        </button>
      </div>
    </div>
  )
}
