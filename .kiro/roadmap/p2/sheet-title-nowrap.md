# sheet-title-nowrap: the setup sheet's title keeps "8 pm" together on a phone
- **Why:** at 390x844 the sheet's title wraps as "Sat Nov 14, 8" / "pm", leaving "pm" alone on the second line.
- **Size:** S · **After:** none · **Overlaps lane:** sheet-pins-apart (same file `src/ui/SetupSheet.tsx`, different lines; merges clean)
- **Read first:**
  - `src/ui/SetupSheet.tsx`: the title (lines 174-176):
    ```tsx
                <h1>
                  {dateLabel(party.date)}, {clock(0)}
                </h1>
    ```
    and `const clock = (m: number) => formatClock(party.startMin + m, { minutes: 'nonzero' })` (line 146).
  - `src/sim/clock.ts` (read only): `formatClock` returns `${t} ${h24 < 12 ? 'am' : 'pm'}` (line 52), so the time always has exactly one plain space ("8 pm", "8:30 pm").
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?sheet=1" --phone --focus ".sheet__title" --only before`
- **Steps:**
1. `src/ui/SetupSheet.tsx`. Find:
```tsx
              {dateLabel(party.date)}, {clock(0)}
```
Replace with:
```tsx
              {/* a non-breaking space keeps "8 pm" together when the title wraps on a phone */}
              {dateLabel(party.date)}, {clock(0).replace(' ', '\u00a0')}
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the after, with the saved settings) and the desktop: `node scripts/shots.mjs --tag desk --url "/?sheet=1" --focus ".sheet__title"`. Open `docs/local/evidence/sheet-title-nowrap/compare.png` and `compare-desk.png` and check:
  - phone after: the title reads "Sat Nov 14," on the first line and "8 pm" whole on the second; "pm" is never alone.
  - desktop after: "Sat Nov 14, 8 pm" on one line, as before.
  - unchanged: the kicker "SETUP SHEET", the "50 guests expected · ..." line on the right, the map below.
- **Watch out:**
  - Write the replacement exactly as `'\u00a0'` inside the JS string (a JS escape, six characters in the source). Do not paste a literal non-breaking space character, and do not write `&nbsp;` (JSX would print it as text inside `{}`).
  - Change only the title. The Run of show table's time cells already have `white-space: nowrap` (`src/ui/setupSheet.css` line 62).
  - The facts line on the right ("50 guests expected · My house") also wraps on a phone; that is not this row.
- **Do not touch:** `src/sim/clock.ts`, `src/ui/setupSheet.css`, the `clock` helper.
- **Stop and set the row to `blocked` if:** `{dateLabel(party.date)}, {clock(0)}` is not found by `grep -nF "{dateLabel(party.date)}, {clock(0)}" src/ui/SetupSheet.tsx`.
- **Done when:** at 390x844 `/?sheet=1` the title's second line reads "8 pm" whole.
- **Report:** row id `sheet-title-nowrap`; lane `lane/sheet-title-nowrap`; commit hash; evidence `docs/local/evidence/sheet-title-nowrap/` (compare.png, compare-desk.png); not verified: a start time with minutes ("8:30 pm"), which takes the same path.
