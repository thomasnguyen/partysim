# guest-calendar: "Add to calendar" pill under the date
- **Why:** the party lands in the guest's calendar with a reminder the day before.
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/Invite.tsx` (3 lanes)
- **Read first:**
  - `src/ui/Invite.tsx`: the imports (`import { parseDate } from '../sim/clock'`, `import { Play } from './icons'`, and `import { inviteLink, readLink, useAddressee, useInvite } from './inviteLink'`, which is already there); in `function GuestCard(`, the line `const name = to ? \`${to.toUpperCase()}.\` : shoutDate(date)` and the paragraph `<p className="gcard__when" style={cssVars({ '--i': 1 })}>`.
  - `src/ui/DoorLayer.tsx` (read only): the guest page opens behind a door (`data-testid="guest-door"`). Tapping it starts the trailer, and Escape skips the trailer.
  - `src/ui/icons.tsx` (read only): `export const Calendar = () => (`, a 14px glyph that takes no props.
  - `src/sim/types.ts` (read only): `export const PARTY_LENGTH_MIN = PARTY_END_MIN - PARTY_START_MIN` (360).
  - `src/ui/invite.css`: `.gcard__events { ... }` (line 180), the stagger rule starting `.gcard__body > h2, .gcard__when, .gcard__events, .gcard__body > .gstick {` (line 181), and the reduced-motion list (line 299).
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?invite=1&to=Mabel&on=2026-11-14&at=20:00" --phone --click guest-door --press Escape --eval "document.querySelector('.gcard__when')?.scrollIntoView({ block: 'center' })" --only before`
- **Steps:**
1. Create `src/party/ics.ts` with exactly this content:
```ts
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
    'PRODID:-//Hauntplan//EN',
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
```
2. `src/ui/Invite.tsx`. Find:
```ts
import { parseDate } from '../sim/clock'
import { Cinematic } from './Cinematic'
import { Play } from './icons'
```
Replace with:
```ts
import { parseDate } from '../sim/clock'
import { PARTY_LENGTH_MIN } from '../sim/types'
import { icsFor } from '../party/ics'
import { Cinematic } from './Cinematic'
import { Calendar, Play } from './icons'
```
3. `src/ui/Invite.tsx`, inside `GuestCard`. Find:
```tsx
  const name = to ? `${to.toUpperCase()}.` : shoutDate(date)
```
Replace with:
```tsx
  const name = to ? `${to.toUpperCase()}.` : shoutDate(date)
  // the night into the guest's calendar: a .ics made on the phone, with a reminder the day before and no address
  const saveToCalendar = () => {
    const ics = icsFor({
      date,
      startMin,
      lengthMin: PARTY_LENGTH_MIN,
      title: 'Halloween party',
      description: [events, inviteLink(to)].filter(Boolean).join('\n'),
      uid: `${date}-${startMin}@hauntplan`,
    })
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'halloween-party.ics'
    document.body.append(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
```
4. `src/ui/Invite.tsx`, inside `GuestCard`. Find:
```tsx
        <p className="gcard__when" style={cssVars({ '--i': 1 })}>
          {dateLine(date, startMin)}
        </p>
```
Replace with:
```tsx
        <p className="gcard__when" style={cssVars({ '--i': 1 })}>
          {dateLine(date, startMin)}
        </p>
        <button type="button" className="gcard__cal" onClick={saveToCalendar} data-testid="guest-calendar" style={cssVars({ '--i': 1 })}>
          <Calendar /> Add to calendar
        </button>
```
5. `src/ui/invite.css`. Find:
```css
.gcard__body > h2, .gcard__when, .gcard__events, .gcard__body > .gstick {
```
Replace with:
```css
.gcard__cal {
  display: inline-flex; align-items: center; gap: 6px; align-self: flex-start;
  padding: 6px 12px; border: 0; border-radius: var(--r-pill); background: var(--chip); color: var(--peach);
  font: inherit; font-size: 13px; font-weight: 800; cursor: pointer; transition: transform var(--dur-quick) var(--ease-glide);
}
.gcard__cal:active { transform: scale(.97); }
.gcard__cal svg { width: 16px; height: 16px; }
.gcard__body > h2, .gcard__when, .gcard__cal, .gcard__events, .gcard__body > .gstick {
```
6. `src/ui/invite.css`, in the `@media (prefers-reduced-motion: reduce)` block. Find:
```css
  .gcard__kicker, .gcard__name, .gcard__date, .gcard__rule, .gcard__play, .gcard__body > h2, .gcard__when, .gcard__events, .gcard__body > .gstick { animation: none; }
```
Replace with:
```css
  .gcard__kicker, .gcard__name, .gcard__date, .gcard__rule, .gcard__play, .gcard__body > h2, .gcard__when, .gcard__cal, .gcard__events, .gcard__body > .gstick { animation: none; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs`, then the file check: `node scripts/shots.mjs --tag ics --phone --url "/?invite=1&to=Mabel&on=2026-11-14&at=20:00" --click guest-door --press Escape --eval "(async () => { let blob = null; const make = URL.createObjectURL; URL.createObjectURL = (b) => { blob = b; return make.call(URL, b) }; document.querySelector('[data-testid=guest-calendar]').click(); await new Promise((r) => setTimeout(r, 300)); throw new Error('ICS ' + (blob ? (await blob.text()).replaceAll('\r\n', ' | ') : 'none')) })()"`. In the after's printed ICS line confirm `DTSTART:20261114T200000`, `DTEND:20261115T020000`, `TRIGGER:-P1D`, and no `LOCATION`. Paste that line into `docs/local/evidence/guest-calendar/halloween-party.txt`. Open docs/local/evidence/guest-calendar/compare.png and check:
  - after: a soft peach-on-chip pill with a calendar glyph and "Add to calendar" sits directly under the orange date line.
  - after: the pill is left-aligned and hugs its text. It is not full width and has no orange fill.
  - unchanged: the "Coming to your house." heading, the events line and the Going / Maybe / Can't row look the same, apart from moving down by the pill's height.
- **Watch out:**
  - Correction: the guest page now opens behind a door (`DoorLayer`). The card stays hidden until `guest-door` is tapped, and the tap starts the trailer. The shots steps tap the door and press Escape to skip the trailer. Keep those two steps.
  - Correction: the description uses `inviteLink(to)`, not `location.href`. The same `GuestCard` renders inside the host's stage 3 phone frame, where `location.href` would be the host's own URL.
  - Correction: the brief adds `DTSTAMP` (required for a VEVENT) and line folding. It revokes the object URL after 1 s, not at once, so the download is not cancelled.
  - Do not use `new Date(y, m - 1, d, 0, startMin)` with `getTime() + …` for the end. Step 1 builds the end from wall-clock minutes on purpose.
  - The layer rule: `src/party/ics.ts` imports nothing. `src/ui/Invite.tsx` may import it.
- **Do not touch:** `src/sim/*`, `src/ui/DoorLayer.tsx`, `src/ui/inviteLink.ts`; the `.gcard__fine` line; no LOCATION or address anywhere; no orange on the pill.
- **Stop and set the row to `blocked` if:** the `gcard__when` paragraph or the stagger selector is not found after `grep -n "gcard__when" src/ui/Invite.tsx src/ui/invite.css`; `Calendar` is missing from `src/ui/icons.tsx`; or the card cannot be reached after `guest-door` + Escape.
- **Done when:** the 390x844 guest page shows the pill under the date, and the generated .ics has `DTSTART:20261114T200000`, a `DTEND:20261115T...`, `TRIGGER:-P1D` and no `LOCATION`.
- **Report:** row id `guest-calendar`; lane `lane/guest-calendar`; commit hash; evidence `docs/local/evidence/guest-calendar/` (compare.png, compare-ics.png, halloween-party.txt); not verified: importing the file into a real phone calendar app, and whether iOS Safari opens a blob .ics as "Add to Calendar" or only as a preview.
