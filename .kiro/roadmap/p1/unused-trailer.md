# unused-trailer: the trailer modules export only what other files use
- **Why:** `npm run unused` (knip) lists 47 unused exports and 9 unused exported types on main, and the steering says to run it before every commit, so real findings drown in old ones. Thirteen exports in the trailer modules are read by nothing outside their own file. Three helpers in `timeline.ts` (`cardWeight`, `cardLines`, `cardFit`) are read by nothing at all: `fitCard` replaced them, and the screen (`ui/Cinematic.tsx`) and the MP4 (`trailer/recorder.ts`) both call `fitCard`. `store.ts` re-exports `TRAILER_TOTAL`, which every caller imports from `timeline.ts`. This row clears src/trailer so knip's list shrinks to what is left elsewhere. Nothing a viewer sees changes.
- **Size:** S · **After:** none · **Overlaps lane:** none. The other `unused-*` rows and `guests-80-copy` edit other files (`guests-80-copy` edits `src/sim/tuning.ts`, which this row does not touch). A test apply of every row on main 4150bbd passed `npm run check` together and alone.
- **Files:** `src/trailer/flight.ts`, `src/trailer/framing.ts`, `src/trailer/recorder.ts`, `src/trailer/store.ts`, `src/trailer/timeline.ts`. Nothing else.
- **Read first:**
  - `knip.json` and `package.json`'s `unused` script (read only).
  - Each Find below. Every symbol it un-exports is used only inside its own file (`grep -rnw <name> src scripts convex` shows only that file, apart from words in comments and `w.cueLog`, which is the world's own field, not this symbol).
  - Deleted outright, because nothing reads them at all: `cardWeight`, `cardLines` and `cardFit` in `src/trailer/timeline.ts`, and the `export { TRAILER_TOTAL }` line in `src/trailer/store.ts` with `TRAILER_TOTAL` dropped from that file's import.
- **Before you change code:**
  - `mkdir -p docs/local/evidence/unused-trailer && npx knip > docs/local/evidence/unused-trailer/knip-before.txt; true`
  - `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --same --note "nothing a viewer sees changes" --only before`
- **Steps:** every Find matches exactly once. Apply them in order.
1. `src/trailer/flight.ts`. Find:
```ts
 */
export function guestRoute(layout: Layout, worldGrid: SimGrid | null): [number, number][] {
  const site = siteOf(layout)
```
Replace with:
```ts
 */
function guestRoute(layout: Layout, worldGrid: SimGrid | null): [number, number][] {
  const site = siteOf(layout)
```
2. `src/trailer/framing.ts`. Find:
```ts
export const POL0 = THREE.MathUtils.degToRad(41)
export const RADIUS = 40
/** the home azimuth on a deep, narrow lot: its long axis runs along the screen's diagonal instead of up it */
export const AZ_DEEP = THREE.MathUtils.degToRad(40)

/**
 * How deep the lot is for its width: 0 for the samples' squarish lots (depth/width up to 1.45), 1 from 1.8 up.
 * A deep lot framed like a square one puts the house small at the bottom and the backyard over everything.
 */
export function deepness(layout: Layout) {
  const s = siteOf(layout)
```
Replace with:
```ts
export const POL0 = THREE.MathUtils.degToRad(41)
const RADIUS = 40
/** the home azimuth on a deep, narrow lot: its long axis runs along the screen's diagonal instead of up it */
const AZ_DEEP = THREE.MathUtils.degToRad(40)

/**
 * How deep the lot is for its width: 0 for the samples' squarish lots (depth/width up to 1.45), 1 from 1.8 up.
 * A deep lot framed like a square one puts the house small at the bottom and the backyard over everything.
 */
function deepness(layout: Layout) {
  const s = siteOf(layout)
```
3. `src/trailer/recorder.ts`. Find:
```ts

export const EXPORT_W = 1280
export const EXPORT_H = 720
// mp4 with AAC first (the file people actually share), then opus-in-mp4, then what the encoder has always used
```
Replace with:
```ts

const EXPORT_W = 1280
const EXPORT_H = 720
// mp4 with AAC first (the file people actually share), then opus-in-mp4, then what the encoder has always used
```
4. `src/trailer/store.ts`. Find:
```ts
import { simFrame } from '../sim/host'
import { SCARE_FIRE_AT, TRAILER_TOTAL, djTakeMinute, headlineSet } from './timeline'
import { exposeDev } from '../dev'
```
Replace with:
```ts
import { simFrame } from '../sim/host'
import { SCARE_FIRE_AT, djTakeMinute, headlineSet } from './timeline'
import { exposeDev } from '../dev'
```
5. `src/trailer/store.ts`. Find:
```ts

export { TRAILER_TOTAL }
```
Delete it (replace with nothing).
6. `src/trailer/timeline.ts`. Find:
```ts
/** the weekday and date without the time: "Saturday, November 14" (or "This Halloween"); the date card's day */
export const dayLine = (iso: string | undefined): string => dateLine(iso, undefined)

```
Replace with:
```ts
/** the weekday and date without the time: "Saturday, November 14" (or "This Halloween"); the date card's day */
const dayLine = (iso: string | undefined): string => dateLine(iso, undefined)

```
7. `src/trailer/timeline.ts`. Find:
```ts
}
export const cardWeight = (kind: CardKind) => (kind === 'last' ? 750 : kind === 'info' ? 850 : kind === 'hot' ? 1000 : 900)
export const CARD_FONT = '"Nunito Variable", ui-rounded, "SF Pro Rounded", system-ui, sans-serif'
```
Replace with:
```ts
}
export const CARD_FONT = '"Nunito Variable", ui-rounded, "SF Pro Rounded", system-ui, sans-serif'
```
8. `src/trailer/timeline.ts`. Find:
```ts

/** the lines of a card, fitted to the viewport (delegates to fitCard) */
export const cardLines = (card: Card, vw: number): string[] => fitCard(card, vw).lines

/** a factor (≤ 1) that shrinks a card with explicit lines until its widest line fits 86% of the viewport */
export const cardFit = (card: Card, vw: number): number => {
  if (!card.lines) return 1
  const ctx = measurer()
  if (!ctx) return 1
  let k = 1
  const size = card.size ?? 1
  card.lines.forEach((line, i) => {
    const st = lineStyle(card.kind, lineRole(card, i), vw)
    ctx.font = `${st.weight} ${st.px * size}px ${CARD_FONT}`
    ctx.letterSpacing = `${st.tracking * st.px * size}px`
    const w = ctx.measureText(st.upper ? line.toUpperCase() : line).width
    if (w > vw * 0.86) k = Math.min(k, (vw * 0.86) / w)
  })
  return k
}

```
Delete it (replace with nothing).
9. `src/trailer/timeline.ts`. Find:
```ts
/** in seconds: how long a card takes to arrive and to leave */
export const CARD_IN = 0.55
export const CARD_OUT = 0.5
/** seconds between one line's arrival and the next, by how the card enters */
```
Replace with:
```ts
/** in seconds: how long a card takes to arrive and to leave */
const CARD_IN = 0.55
const CARD_OUT = 0.5
/** seconds between one line's arrival and the next, by how the card enters */
```
- **Check:** `npm run check` passes. Then:
  - `npx knip > docs/local/evidence/unused-trailer/knip-after.txt; true` and compare it with `knip-before.txt`: "Unused exports" goes from 47 to 34 and "Unused exported types" from 9 to 9. Every line that disappeared is in src/trailer; no new line appears.
  - `node scripts/shots.mjs --only after`

  Open `docs/local/evidence/unused-trailer/compare.png` and check: both sides show the same night at 10 pm (the house, the guests, the timeline, the Vibe pill). The guests are at the same spots because the same seed replays the same night.
- **Watch out:**
  - Drop only the word `export ` (with its space). Leave doc comments, types and bodies as they are, except the deletions listed in Read first.
  - If `npm run check` says a symbol is "declared but its value is never read" and it is not in the delete list above, stop: the code moved since this brief was written.
  - Title cards render twice (ARCHITECTURE.md, Couplings): this row deletes only helpers neither renderer calls. If `src/ui/Cinematic.tsx` or `src/trailer/recorder.ts` imports `cardLines`, `cardFit` or `cardWeight` when you start, stop.
- **Do not touch:** any file not listed in Files, `knip.json`, `package.json`, `.design/`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; knip's counts before are not 47 and 9; or the after shot differs from the before.
- **Done when:** knip no longer lists anything in src/trailer, and the app looks the same.
- **Report:** row id `unused-trailer`; lane `lane/unused-trailer`; commit hash; evidence `docs/local/evidence/unused-trailer/` (compare.png, knip-before.txt, knip-after.txt); the two knip counts before and after.
