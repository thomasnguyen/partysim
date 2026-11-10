# pulse-waiting: "Still to hear from" with a copyable nudge
- **Why:** the host sees who has not answered and copies a reminder that carries that guest's own link.
- **Size:** M · **After:** none · **Overlaps lane:** none
- **Read first:**
  - `src/ui/GuestHost.tsx`: `export function Pulse() {` (line 39); `const [open, setOpen] = useState(false)` (line 49); the end of the counts grid followed by `<ul className="pulse__lines">` (about lines 117-119); the "Who" block in the detail, ending just before `{slots.length > 0 && (` (about lines 143-161).
  - `src/ui/guestKit.tsx` (import only): `export const firstOf = (name: string) => name.trim().split(/\s+/)[0] ?? ''` (line 14) and `export const sameName = (a: string | null | undefined, b: string | null | undefined) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase()` (line 15). `sameName` compares whole strings, so both sides must already be first names. Also `export function Disc({ name, ... })`.
  - `src/sim/clock.ts` (import only): `export const dateLabel = (iso: string): string =>` and `export const formatClock = (minOfDay: number, { minutes = 'always', suffix = true }: ClockFormat = {}): string =>`.
  - `src/ui/inviteLink.ts` (import only): `export const inviteLink = (to: string) => {`.
  - `src/party/seed.ts` (read only): the seeded replies have `CLEMENTINE` and `BASIL` as `'maybe'`; `MABEL` and `OZZIE` as `'going'`.
  - `src/ui/guest.css`: `.pulse__fine { ... }` (line 466) and `.pulse__who .disc { ... }` (line 463).
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=invite" --click pulse-see-all --eval "document.querySelector('[data-testid=pulse-nudge]')?.scrollIntoView({ block: 'center' })" --only before`
- **Steps:**
1. `src/ui/GuestHost.tsx`. Find:
```ts
import { Disc, countVotes, gamesOf, timeAgo, useFresh, useReady, useSignups } from './guestKit'
import { cssVars } from './cssVars'
```
Replace with:
```ts
import { Disc, countVotes, firstOf, gamesOf, sameName, timeAgo, useFresh, useReady, useSignups } from './guestKit'
import { cssVars } from './cssVars'
import { inviteLink } from './inviteLink'
import { dateLabel, formatClock } from '../sim/clock'
```
2. `src/ui/GuestHost.tsx`, in `Pulse`. Find:
```ts
  const [open, setOpen] = useState(false)
  const going = replies.filter((r) => r.answer === 'going').length
```
Replace with:
```ts
  const [open, setOpen] = useState(false)
  const going = replies.filter((r) => r.answer === 'going').length

  // who on the host's list has not answered, and who said maybe: the two a reminder is for
  const names = useToy((s) => s.party.guestNames).map(firstOf)
  const date = useToy((s) => s.party.date)
  const startMin = useToy((s) => s.party.startMin)
  const [nudged, setNudged] = useState<{ who: string; ok: boolean } | null>(null)
  // both sides as first names: a reply saved as "Mabel Hollow" still answers for "Mabel" on the list
  const waiting = names.filter((n) => n && !replies.some((r) => sameName(firstOf(r.by), n)))
  const maybes = replies.filter((r) => r.answer === 'maybe').map((r) => firstOf(r.by))
  const nudgeRows = [...waiting.map((who) => ({ who, why: 'no reply' })), ...maybes.map((who) => ({ who, why: 'maybe' }))]
  // clipboard only: nothing is sent anywhere. "Copied" only when the write really landed
  const nudge = async (who: string) => {
    const text = `${who}, the house gets haunted ${dateLabel(date)} from ${formatClock(startMin, { minutes: 'nonzero' })}. Are you in? ${inviteLink(who)}`
    let ok = true
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      ok = false
    }
    setNudged({ who, ok })
    window.setTimeout(() => setNudged((c) => (c?.who === who ? null : c)), 2600)
  }
```
3. `src/ui/GuestHost.tsx`. Find:
```tsx
      </div>

      <ul className="pulse__lines">
```
Replace with:
```tsx
      </div>

      {names.length > 0 && (
        <p className="pulse__fine" data-testid="pulse-waiting">
          {waiting.length ? `Waiting on ${waiting.length} · ${waiting.slice(0, 3).join(', ')}` : 'Everyone on the list has answered'}
        </p>
      )}

      <ul className="pulse__lines">
```
4. `src/ui/GuestHost.tsx`. Find:
```tsx
              )
            })}
          </div>

          {slots.length > 0 && (
```
Replace with:
```tsx
              )
            })}
          </div>

          {(nudgeRows.length > 0 || names.length === 0) && (
            <div className="pulse__block" data-testid="pulse-nudge">
              <p className="pulse__label">Still to hear from</p>
              {nudgeRows.map((row, i) => (
                <p key={`${row.why}-${row.who}-${i}`} className="pulse__nudgerow">
                  <Disc name={row.who} />
                  <b>{row.who}</b>
                  <small>{row.why}</small>
                  <button type="button" className="pulse__nudge" data-testid={`nudge-copy-${row.who.toLowerCase()}`} data-sfx="copy" onClick={() => void nudge(row.who)}>
                    {nudged?.who === row.who ? (nudged.ok ? 'Copied' : 'Could not copy') : 'Copy nudge'}
                  </button>
                </p>
              ))}
              {names.length === 0 && <p className="pulse__hint">Add your guest list in stage 1 to see who hasn't answered.</p>}
            </div>
          )}

          {slots.length > 0 && (
```
5. `src/ui/guest.css`. Find:
```css
.pulse__fine { margin: 0; font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--peach-faint); }
```
Replace with:
```css
.pulse__fine { margin: 0; font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--peach-faint); }
/* still to hear from: a disc, the name, why (no reply / maybe), and a quiet copy chip at the row's end */
.pulse__nudgerow { display: flex; align-items: center; gap: 7px; margin: 0; font-size: 12.5px; font-weight: 750; }
.pulse__nudgerow .disc { width: 18px; height: 18px; font-size: 9.5px; box-shadow: none; }
.pulse__nudgerow b { font-weight: 800; color: var(--peach); }
.pulse__nudgerow small { font-size: 12px; font-weight: 700; color: var(--peach-dim); }
.pulse__nudge { margin-left: auto; background: var(--chip); color: var(--peach); border: 0; border-radius: var(--r-pill); padding: 5px 11px; font: inherit; font-size: 12.5px; font-weight: 800; cursor: pointer; transition: background var(--dur-quick) var(--ease-glide); }
.pulse__nudge:hover { background: var(--chip-hover); }
.pulse__hint { margin: 0; font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--peach-faint); }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs`. Then the clipboard check: `node scripts/shots.mjs --tag copy --url "/?stage=invite" --eval "Object.defineProperty(navigator.clipboard, 'writeText', { value: async (t) => { window.__copied = t } })" --click pulse-see-all --click nudge-copy-basil --eval "(() => { throw new Error('CLIPBOARD ' + window.__copied) })()"`. The after's printed line must contain "Basil," and "to=Basil". Then the list check: `node scripts/shots.mjs --tag waiting --url "/?stage=invite" --eval "__toyStore.setState((s) => ({ party: { ...s.party, guestNames: ['Mabel Hollow', 'Ozzie', 'Hester', 'Corwin', 'Lune'] } }))"`. Open docs/local/evidence/pulse-waiting/compare.png and check:
  - after: the opened Pulse has a "STILL TO HEAR FROM" block with Clementine and Basil rows, each captioned "maybe" with a "Copy nudge" chip at the right.
  - after: under them, the hint "Add your guest list in stage 1 to see who hasn't answered."
  - unchanged: the phone frame, the Going / Maybe / Can't counts and the "Who" block.
  - In `compare-waiting.png`, after side: under the counts, the line "Waiting on 3 · Hester, Corwin, Lune" (Mabel, listed as "Mabel Hollow", is not in it). In `compare-copy.png`, after side: Basil's chip reads "Copied".
- **Watch out:**
  - Correction (new in this version): the old `waiting` line compared `sameName(r.by, n)`. `sameName` compares whole strings, so a reply saved as "Mabel Hollow" never matched "Mabel" on the list, and Mabel showed as waiting. Step 2 compares `sameName(firstOf(r.by), n)`. The waiting shot lists "Mabel Hollow" on purpose to show this.
  - Correction: the waiting line uses `className="pulse__fine"`, not `pulse__line`. `.pulse__line` is the `<li>` style of the feature list (a grid with a 34px min height and a staggered entrance keyed on `--i`), and on a `<p>` it would look broken.
  - Every new hook (`useToy`, `useState`) goes in the top block of `Pulse` as in step 2. `Pulse` has no early return, so keep it that way.
  - `onClick={() => void nudge(row.who)}`: passing the async function directly fails lint (`no-misused-promises`), and leaving off `void` fails `no-floating-promises`.
  - The `navigator.clipboard` stub in the copy shot is only for the shot. Do not add it to the app.
- **Do not touch:** `src/state/store.ts`, `src/party/*`, `src/ui/guestKit.tsx`, `src/ui/inviteLink.ts` (imports only); the existing Pulse lines, counts and their animations. Nothing is sent anywhere: clipboard only.
- **Stop and set the row to `blocked` if:** any find-snippet above is missing after `grep -n "pulse__lines\|slots.length > 0" src/ui/GuestHost.tsx`; `firstOf`/`sameName` are not exported from `src/ui/guestKit.tsx`; or importing `./inviteLink` creates an import cycle error.
- **Done when:** See all shows `pulse-nudge` with Clementine and Basil as "maybe", `nudge-copy-basil` copies a line with "Basil," and `to=Basil`, and a five-name list shows "Waiting on 3 · Hester, Corwin, Lune".
- **Report:** row id `pulse-waiting`; lane `lane/pulse-waiting`; commit hash; evidence `docs/local/evidence/pulse-waiting/` (compare.png, compare-copy.png, compare-waiting.png); the printed CLIPBOARD line; not verified: a real clipboard on a non-localhost origin, hosted (Convex) replies.
