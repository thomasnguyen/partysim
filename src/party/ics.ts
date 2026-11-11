// The party as a calendar file for the guest: one event and a reminder the day before. Pure text; never an address.

const pad = (n: number) => String(n).padStart(2, '0')

/** local wall-clock time as YYYYMMDDTHHMMSS: no Z and no TZID, so 8 pm stays 8 pm wherever the guest opens it */
const local = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`

/** a text value with the characters iCalendar reserves escaped (the backslash first) */
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** a long line folded at 73 characters, each continuation starting with a space, as the format asks */
const fold = (line: string) => (line.match(/.{1,73}/g) ?? [line]).join('\r\n ')

/** `date` is YYYY-MM-DD, `startMin` minutes after midnight, `lengthMin` how long the night runs */
export function icsFor({ date, startMin, lengthMin, title, description, uid }: { date: string; startMin: number; lengthMin: number; title: string; description: string; uid: string }): string {
  const y = Number(date.slice(0, 4))
  const m = Number(date.slice(5, 7))
  const d = Number(date.slice(8, 10))
  const start = new Date(y, m - 1, d, 0, startMin)
  const end = new Date(y, m - 1, d, 0, startMin + lengthMin)
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Partysim//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${local(start)}`,
    `DTEND:${local(end)}`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(description)}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    'DESCRIPTION:Tomorrow night: the house is haunted.',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(fold).join('\r\n') + '\r\n'
}
