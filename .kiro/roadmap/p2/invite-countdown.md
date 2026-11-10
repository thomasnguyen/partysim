# invite-countdown: the guest kicker counts the nights
- **Why:** the guest sees how close the party is before reading anything else.
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/Invite.tsx` (3 lanes): one line, one import, two new lines
- **Read first:**
  - `src/sim/clock.ts`. Find this function. It is the whole function as it is today:
```ts
/** whole nights from today to the party date; 0 on the night, negative once it is past */
export const nightsAway = (iso: string, from = new Date()): number => {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 12)
  return Math.round((parseDate(iso).getTime() - today.getTime()) / DAY_MS)
}
```
    - Both dates are at local noon, and the result is rounded, so it is always a whole number.
    - `parseDate('')` gives a date in the year 1900, never NaN. An empty date therefore gives a large negative number and the text "You were invited".
  - `src/ui/Invite.tsx`. Find `import { parseDate } from '../sim/clock'`.
  - `src/ui/Invite.tsx`. Find three things:
    - `function GuestCard({ to, date, startMin, events, cover, live }`;
    - the line ``const name = to ? `${to.toUpperCase()}.` : shoutDate(date)``;
    - `<p className="gcard__kicker">You're invited</p>`.
  - `src/ui/Invite.tsx` renders `GuestCard` twice:
    - stage 3's phone preview, with `date={party.date}`;
    - the guest page, with `date={date}`, from the link's `on=` (`src/ui/inviteLink.ts`, `q.get('on')`).
    - `Hud.tsx`'s `<GuestCard />` is a different component (`./GuestCard`); ignore it.
  - `src/ui/invite.css`. Find `.gcard__kicker {`. Its first declaration line has `letter-spacing: .14em; text-transform: uppercase;`. The `.gcard--live .gcard__kicker` rule sits inside `@media (min-width: 721px)` and does not apply at 390 px.
- **Before you change code, shoot the before:**
  - `node scripts/shots.mjs --phone --url "/?invite=1&to=Mabel&on=$(date -v+4d +%F)" --click guest-door --eval "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))" --only before`
  - `node scripts/shots.mjs --tag tonight --phone --url "/?invite=1&to=Mabel&on=$(date +%F)" --click guest-door --eval "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))" --only before`
  - `node scripts/shots.mjs --tag far --phone --url "/?invite=1&to=Mabel&on=$(date -v+12d +%F)" --click guest-door --eval "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))" --only before`
- **Steps:**
  1. `src/ui/Invite.tsx`. Find:
```tsx
import { parseDate } from '../sim/clock'
```
Replace with:
```tsx
import { nightsAway, parseDate } from '../sim/clock'
```
  2. `src/ui/Invite.tsx`, inside `GuestCard`. Find:
```tsx
  const name = to ? `${to.toUpperCase()}.` : shoutDate(date)
```
Replace with:
```tsx
  const name = to ? `${to.toUpperCase()}.` : shoutDate(date)
  // how close the night is, read before anything else; the date itself is the line under the name
  const away = nightsAway(date)
  const kicker = away > 1 ? `You're invited · ${away} nights away` : away === 1 ? "You're invited · tomorrow night" : away === 0 ? "Tonight. You're invited" : 'You were invited'
```
  3. `src/ui/Invite.tsx`. Find:
```tsx
          <p className="gcard__kicker">You're invited</p>
```
Replace with:
```tsx
          <p className="gcard__kicker" data-testid="guest-kicker">{kicker}</p>
```
  4. Do this step only if the `far` after shot (see Check) shows the kicker on two lines:
     - In `src/ui/invite.css`, inside `.gcard__kicker {`, change `letter-spacing: .14em;` to `letter-spacing: .12em;`, then re-shoot `far`.
     - If it still wraps, change it to `.10em`.
     - Change nothing else in that file.
- **Check:** `npm run check` passes. Then run:
  - `node scripts/shots.mjs`
  - `node scripts/shots.mjs --tag tonight`
  - `node scripts/shots.mjs --tag far`

  Open `docs/local/evidence/invite-countdown/compare.png`:
  - After half: above the big name "MABEL.", the small kicker reads "YOU'RE INVITED · 4 NIGHTS AWAY" on one line. The before half reads "YOU'RE INVITED".
  - Unchanged: the name, the date line under it and the "Watch the trailer" button keep their size and place.

  Open `compare-tonight.png`:
  - After half: the kicker reads "TONIGHT. YOU'RE INVITED" on one line.

  Open `compare-far.png`:
  - After half: the kicker reads "YOU'RE INVITED · 12 NIGHTS AWAY" on one line. If it does not, do step 4.
- **Watch out:**
  - Correction to the old brief: `nightsAway`'s body is now quoted in Read first.
    - It rounds to whole nights, so there is no fraction.
    - An empty or malformed date gives a large negative number, never NaN, so the text falls to "You were invited". That is accepted; do not add a special case.
  - Run the shots commands in zsh or bash on macOS, where `$(date -v+4d +%F)` makes the date.
    - shots.json saves the literal date, so re-running `node scripts/shots.mjs` on a later day shows a different count.
    - If the day has changed, re-shoot with the full command.
  - The guest page sits behind a door. The click on `guest-door` starts the trailer, and the Escape eval ends it. Do not edit `DoorLayer.tsx`.
  - Stage 3's phone preview uses the same `GuestCard`, so the kicker there now counts the nights to the store's date too. That is expected; do not special-case it.
  - Do not use `nightsAwayLabel` (it is in `ui/nightFields.tsx`). Keep the text in sentence case in code; the CSS `text-transform: uppercase` makes the capitals.
- **Do not touch:**
  - `src/sim/clock.ts`;
  - the kicker's colour, size, animation and `will-change`;
  - every other rule in `invite.css`.
- **Stop and set the row to `blocked` if:**
  - `nightsAway` is not exported from `src/sim/clock.ts`;
  - or `<p className="gcard__kicker">You're invited</p>` is not in `Invite.tsx` (check with `grep -n "gcard__kicker" src/ui/Invite.tsx`).
- **Done when:** at 390x844, the guest page with `on=` set to today plus 4 shows "YOU'RE INVITED · 4 NIGHTS AWAY" on one line above the name, and with today's date it shows "TONIGHT. YOU'RE INVITED".
- **Report:**
  - row id: invite-countdown
  - lane: lane/invite-countdown
  - commit: <sha>
  - evidence: `docs/local/evidence/invite-countdown/` (`compare.png`, `compare-tonight.png`, `compare-far.png`)
  - not verified: the "tomorrow night" and "You were invited" texts; the laptop guest pane; whether the stage 3 phone preview wraps the kicker.
