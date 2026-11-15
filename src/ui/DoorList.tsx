// Pulse's "At the door" fold: on the night the host ticks who arrived. Ticks stay on this device (party/doorList.ts).
// Names match by first name, so two guests who share one first name tick together.
import { useState, type FormEvent } from 'react'
import { readDoorTicks, saveDoorTicks } from '../party/doorList'
import type { ReplyDoc } from '../party/seed'
import { Disc, firstOf, whoKey } from './guestKit'

const nice = (key: string) => key.charAt(0).toUpperCase() + key.slice(1)

export function DoorList({ replies, names }: { replies: readonly ReplyDoc[]; names: readonly string[] }) {
  const [open, setOpen] = useState(false)
  const [ticks, setTicks] = useState(readDoorTicks)
  const [walkIn, setWalkIn] = useState('')
  const goingKeys = [...new Set(replies.filter((r) => r.answer === 'going').map((r) => whoKey(r.by)))]
  const listKeys = [...new Set(names.map(whoKey).filter((k) => k && !goingKeys.includes(k)))]
  // a ticked name on neither list was added at the door
  const walkKeys = ticks.filter((k) => !goingKeys.includes(k) && !listKeys.includes(k))
  const rows = [
    ...goingKeys.map((k) => ({ k, note: '' })),
    ...listKeys.map((k) => ({ k, note: replies.some((r) => whoKey(r.by) === k) ? 'not going' : 'no reply' })),
    ...walkKeys.map((k) => ({ k, note: 'added at the door' })),
  ]
  const here = goingKeys.filter((k) => ticks.includes(k)).length
  const save = (next: string[]) => {
    setTicks(next)
    saveDoorTicks(next)
  }
  const toggle = (k: string) => save(ticks.includes(k) ? ticks.filter((t) => t !== k) : [...ticks, k])
  const add = (e: FormEvent) => {
    e.preventDefault()
    const k = whoKey(firstOf(walkIn.trim().slice(0, 40)))
    if (!k) return
    if (!ticks.includes(k)) save([...ticks, k])
    setWalkIn('')
  }
  return (
    <div className="doorlist" data-testid="door-list">
      <button type="button" className="doorlist__toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="door-list-toggle">
        <span>At the door</span>
        <small data-testid="door-here">{goingKeys.length ? `${here} of ${goingKeys.length} here` : 'No one going yet'}</small>
      </button>
      {open && (
        <div className="doorlist__body">
          {rows.map(({ k, note }) => (
            <label key={k} className="doorlist__row">
              <input type="checkbox" checked={ticks.includes(k)} onChange={() => toggle(k)} data-testid={`door-tick-${k}`} />
              <Disc name={nice(k)} />
              <b>{nice(k)}</b>
              {note && <small>{note}</small>}
            </label>
          ))}
          <form className="gadd pulse__add" onSubmit={add}>
            <input value={walkIn} maxLength={40} placeholder="Added at the door" aria-label="A walk-in's name" onChange={(e) => setWalkIn(e.target.value)} data-testid="door-add" />
            <button type="submit" disabled={!walkIn.trim()} data-testid="door-add-go">
              Add
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
