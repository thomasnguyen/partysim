/*
 * The night's own controls, shared by stage 1's night card (Setup.tsx) and the timeline's date and guest panels
 * (Timeline.tsx). Both write the same store fields, so either one opens already set by the other.
 * Stage 1 uses the pill rows (a weekend night, an hour, a budget you tap); the timeline keeps the compact fields.
 */
import { useRef } from 'react'
import { useToy } from '../state/store'
import { formatClock, isoDate, parseDate } from '../sim/clock'
import { MAX_GUESTS } from '../sim/types'
import { dollars } from '../shop/catalog'
import { Calendar } from './icons'
import { cssVars } from './cssVars'

/** 6:00 pm to 10:00 pm on the half hour */
const STARTS = Array.from({ length: 9 }, (_, k) => 18 * 60 + k * 30)
/** the hours a party starts at, for the pills; the half hour is a second tap on the chosen one */
const START_HOURS = [18, 19, 20, 21, 22]
/** the budgets a host picks between with one tap; any other amount (set elsewhere) shows as its own pill */
const BUDGETS = [200, 400, 600, 800]
const DAY_MS = 86_400_000

/** "3 nights away", "tonight", "in the past" */
export const nightsAwayLabel = (away: number) => (away > 0 ? `${away} ${away === 1 ? 'night' : 'nights'} away` : away === 0 ? 'tonight' : 'in the past')

export function DateInput({ testid }: { testid: string }) {
  const date = useToy((s) => s.party.date)
  const setDate = useToy((s) => s.setPartyDate)
  return <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} data-testid={testid} />
}

export function StartSelect({ testid }: { testid: string }) {
  const startMin = useToy((s) => s.party.startMin)
  const setStart = useToy((s) => s.setStartMin)
  return (
    <select value={startMin} onChange={(e) => setStart(Number(e.target.value))} data-testid={testid}>
      {STARTS.map((m) => (
        <option key={m} value={m}>
          {formatClock(m)}
        </option>
      ))}
    </select>
  )
}

/** how many guests: a 0..MAX_GUESTS slider in steps of one, its label, and the count */
export function GuestCount({ className, label, testid }: { className: string; label: string; testid: string }) {
  const target = useToy((s) => s.party.target)
  const setTarget = useToy((s) => s.setGuestTarget)
  return (
    <label className={className}>
      <span>{label}</span>
      <input type="range" min={0} max={MAX_GUESTS} step={1} value={target} onChange={(e) => setTarget(Number(e.target.value))} aria-label="Guest count" data-testid={testid} />
      <b>{target}</b>
    </label>
  )
}

/** the next `n` Friday and Saturday nights from today, as ISO dates (a Halloween in range is always among them) */
const weekendNights = (n: number, from = new Date()): string[] => {
  const out: string[] = []
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12)
  for (let k = 0; out.length < n && k < 60; k++) {
    const day = new Date(d.getTime() + k * DAY_MS)
    const dow = day.getDay()
    const halloween = day.getMonth() === 9 && day.getDate() === 31
    if (dow === 5 || dow === 6 || halloween) out.push(isoDate(day))
  }
  return out
}

/** "Sat 14" over "Nov" on a pill; Halloween gets its name */
const pillWords = (iso: string) => {
  const d = parseDate(iso)
  const halloween = d.getMonth() === 9 && d.getDate() === 31
  return { top: `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${d.getDate()}`, sub: halloween ? 'Halloween' : d.toLocaleDateString('en-US', { month: 'short' }) }
}

/**
 * The date as pills: the next weekend nights, and "Another day", which opens the native date picker (the one native
 * control left on the stage). A date picked there that is not a weekend shows as its own, chosen pill.
 */
export function DatePills({ testid }: { testid: string }) {
  const date = useToy((s) => s.party.date)
  const setDate = useToy((s) => s.setPartyDate)
  const input = useRef<HTMLInputElement>(null)
  const nights = weekendNights(4)
  const list = nights.includes(date) ? nights : [date, ...nights.slice(0, 3)]
  const open = () => {
    const el = input.current
    if (!el) return
    if ('showPicker' in el) {
      try {
        el.showPicker()
        return
      } catch {
        /* a picker needs a user gesture it did not get: fall back to focusing the field */
      }
    }
    el.focus()
    el.click()
  }
  return (
    <div className="pills pills--dates" role="radiogroup" aria-label="Party night" data-testid={testid}>
      {list.map((iso, i) => {
        const w = pillWords(iso)
        const on = iso === date
        return (
          <button key={iso} role="radio" aria-checked={on} className={`pill pill--date${on ? ' on' : ''}`} onClick={() => setDate(iso)} style={cssVars({ '--i': i })} data-testid={`${testid}-${iso}`}>
            <b>{w.top}</b>
            <small>{w.sub}</small>
          </button>
        )
      })}
      <button className="pill pill--other" onClick={open} aria-label="Pick another day" title="Another day" style={cssVars({ '--i': list.length })} data-testid={`${testid}-other`}>
        <Calendar />
        <small>Other</small>
      </button>
      <input ref={input} className="pills__native" type="date" tabIndex={-1} aria-hidden="true" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} data-testid={`${testid}-input`} />
    </div>
  )
}

/** the start as hour pills; a second tap on the chosen hour takes the half hour ("8:30 pm"), a third puts it back */
export function StartPills({ testid }: { testid: string }) {
  const startMin = useToy((s) => s.party.startMin)
  const setStart = useToy((s) => s.setStartMin)
  const hour = Math.floor(startMin / 60)
  const half = startMin % 60 === 30
  const hours = START_HOURS.includes(hour) ? START_HOURS : [...START_HOURS, hour].sort((a, b) => a - b)
  return (
    <div className="pills pills--starts" role="radiogroup" aria-label="Start time" data-testid={testid}>
      {hours.map((h, i) => {
        const on = h === hour
        return (
          <button
            key={h}
            role="radio"
            aria-checked={on}
            className={`pill pill--start${on ? ' on' : ''}`}
            onClick={() => setStart(on ? (half ? h * 60 : h * 60 + 30) : h * 60)}
            title={on ? (half ? 'Tap for on the hour' : 'Tap for the half hour') : formatClock(h * 60)}
            style={cssVars({ '--i': i })}
            data-testid={`${testid}-${h}`}
          >
            {on ? formatClock(startMin, { minutes: 'nonzero', suffix: false }) : String(h > 12 ? h - 12 : h)}
            {on && <small>{h >= 12 ? 'pm' : 'am'}</small>}
          </button>
        )
      })}
    </div>
  )
}

/** the decor budget as four pills; an amount set elsewhere shows as its own, chosen pill */
export function BudgetPills({ testid }: { testid: string }) {
  const budget = useToy((s) => s.budget)
  const setBudget = useToy((s) => s.setBudget)
  const list = BUDGETS.includes(budget) ? BUDGETS : [...BUDGETS, budget].sort((a, b) => a - b)
  return (
    <div className="pills pills--budget" role="radiogroup" aria-label="Decor budget" data-testid={testid}>
      {list.map((b, i) => {
        const on = b === budget
        return (
          <button key={b} role="radio" aria-checked={on} className={`pill pill--budget${on ? ' on' : ''}`} onClick={() => setBudget(b)} style={cssVars({ '--i': i })} data-testid={`${testid}-${b}`}>
            {dollars(b)}
          </button>
        )
      })}
    </div>
  )
}
