// The party's calendar: its date, the clock labels for a start time, and when the sun goes down.
// No location and no network: sunset is a mid-northern-latitude approximation (40°N, on the time zone's
// central meridian) that lands within ~20 minutes for most of the US and Europe. Daylight saving comes from
// the browser's own time zone rules.
import { PARTY_LENGTH_MIN, PARTY_START_MIN } from './types'

const LAT = (40 * Math.PI) / 180
const DAY_MS = 86_400_000

/** "2026-10-31" -> local Date at noon (noon keeps DST edges and time zones from shifting the day) */
export const parseDate = (iso: string): Date => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, 12)
}

export const isoDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** the next Saturday after today (a week out when today is Saturday) */
export const nextSaturday = (from = new Date()): string => {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12)
  const ahead = (6 - d.getDay() + 7) % 7 || 7
  return isoDate(new Date(d.getTime() + ahead * DAY_MS))
}

/** whole nights from today to the party date; 0 on the night, negative once it is past */
export const nightsAway = (iso: string, from = new Date()): number => {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12)
  return Math.round((parseDate(iso).getTime() - today.getTime()) / DAY_MS)
}

/** "Sat Oct 31" */
export const dateLabel = (iso: string): string => {
  const d = parseDate(iso)
  return `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${d.toLocaleDateString('en-US', { month: 'short' })} ${d.getDate()}`
}

export interface ClockFormat {
  /** 'always' = "8:00 pm"; 'nonzero' = "8 pm" on the hour, "8:30 pm" otherwise */
  minutes?: 'always' | 'nonzero'
  /** add " am" / " pm" */
  suffix?: boolean
}

/** minutes of day -> "8:00 pm" (wraps past midnight). The one clock formatter; opts pick the short forms. */
export const formatClock = (minOfDay: number, { minutes = 'always', suffix = true }: ClockFormat = {}): string => {
  const m = ((Math.round(minOfDay) % 1440) + 1440) % 1440
  const h24 = Math.floor(m / 60)
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  const mm = m % 60
  const t = mm || minutes === 'always' ? `${h12}:${String(mm).padStart(2, '0')}` : `${h12}`
  return suffix ? `${t} ${h24 < 12 ? 'am' : 'pm'}` : t
}

/** party minutes -> "10:42 pm", for a party that starts at startMin (minutes of day); the playhead's minute floors */
export const clockLabel = (minute: number, startMin = PARTY_START_MIN): string =>
  formatClock(startMin + Math.floor(Math.max(0, minute) + 1e-3))

/** @deprecated same as formatClock(min); kept until src/ui moves over */

/** sunset on that date, minutes of local clock time (e.g. 1075 = 5:55 pm) */
export const sunsetMin = (iso: string): number => {
  const d = parseDate(iso)
  const start = new Date(d.getFullYear(), 0, 1, 12)
  const doy = Math.round((d.getTime() - start.getTime()) / DAY_MS) + 1
  const decl = ((23.44 * Math.PI) / 180) * Math.sin((2 * Math.PI * (284 + doy)) / 365)
  // the sun's centre 0.833° below the horizon (refraction + its radius)
  const h0 = (-0.833 * Math.PI) / 180
  const cosH = (Math.sin(h0) - Math.sin(LAT) * Math.sin(decl)) / (Math.cos(LAT) * Math.cos(decl))
  const H = (Math.acos(Math.max(-1, Math.min(1, cosH))) * 180) / Math.PI
  // equation of time, minutes
  const B = (2 * Math.PI * (doy - 81)) / 364
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B)
  // daylight saving: this date's UTC offset against the zone's winter offset
  const winter = Math.max(new Date(d.getFullYear(), 0, 1).getTimezoneOffset(), new Date(d.getFullYear(), 6, 1).getTimezoneOffset())
  const dst = winter - d.getTimezoneOffset()
  return 720 - eot + H * 4 + dst
}

/** 0 before sunset, 1 from 50 minutes after it: how dark the sky is at a party minute (for the sky clock) */
export const duskProgress = (iso: string, startMin: number, minute: number): number => {
  const t = startMin + minute
  // a party running past midnight is still the same evening's dark
  const sunset = sunsetMin(iso)
  return Math.max(0, Math.min(1, (t - sunset) / 50))
}

/** tick marks for the track: every full hour (major, labelled) and half hour inside start..start+length */
export const hourMarks = (startMin = PARTY_START_MIN, length = PARTY_LENGTH_MIN) => {
  const out: { at: number; label: string | null }[] = []
  const first = Math.ceil(startMin / 30) * 30
  for (let t = first; t <= startMin + length; t += 30) {
    const h24 = Math.floor(t / 60) % 24
    const major = t % 60 === 0
    let label: string | null = null
    if (major) {
      // the first label and every noon/midnight crossing carry am/pm
      label = formatClock(t, { minutes: 'nonzero', suffix: out.every((o) => !o.label) || h24 === 0 || h24 === 12 })
    }
    out.push({ at: t - startMin, label })
  }
  return out
}
