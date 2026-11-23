# unused-layout-editor: the plan model and the editor export only what other files use
- **Why:** `npm run unused` (knip) lists 47 unused exports and 9 unused exported types on main, and the steering says to run it before every commit, so real findings drown in old ones. Nine exports and four exported types in the plan model and the editor are read by nothing outside their own file; three (`levelsOf`, `roomSideSpan`, `sideAxis`) are read by nothing at all, and `plan.ts` re-exports `Site`, which nobody imports from there. This row clears src/layout and src/editor so knip's list shrinks to what is left elsewhere. Nothing a viewer sees changes.
- **Size:** S · **After:** none · **Overlaps lane:** none. The other `unused-*` rows and `guests-80-copy` edit other files (`guests-80-copy` edits `src/sim/tuning.ts`, which this row does not touch). A test apply of every row on main 4150bbd passed `npm run check` together and alone.
- **Files:** `src/layout/derive.ts`, `src/layout/plan.ts`, `src/layout/types.ts`, `src/editor/geom.ts`, `src/editor/ops.ts`, `src/editor/editorStore.ts`. Nothing else.
- **Read first:**
  - `knip.json` and `package.json`'s `unused` script (read only).
  - Each Find below. Every symbol it un-exports is used only inside its own file (`grep -rnw <name> src scripts convex` shows only that file, apart from words in comments and `w.cueLog`, which is the world's own field, not this symbol).
  - Deleted outright, because nothing reads them at all: `levelsOf` in `src/layout/derive.ts`, `roomSideSpan` in `src/layout/plan.ts`, `sideAxis` in `src/editor/geom.ts`, and the `export type { Site }` line in `src/layout/plan.ts` with `Site` dropped from that file's type import.
- **Before you change code:**
  - `mkdir -p docs/local/evidence/unused-layout-editor && npx knip > docs/local/evidence/unused-layout-editor/knip-before.txt; true`
  - `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --same --note "nothing a viewer sees changes" --only before`
- **Steps:** every Find matches exactly once. Apply them in order.
1. `src/editor/editorStore.ts`. Find:
```ts
/** trace: dragging on the sheet moves the tracing paper, not a wall */
export type Tool = 'select' | 'addDoor' | 'trace'

```
Replace with:
```ts
/** trace: dragging on the sheet moves the tracing paper, not a wall */
type Tool = 'select' | 'addDoor' | 'trace'

```
2. `src/editor/geom.ts`. Find:
```ts
/** an opening stays this far from the centre line of the walls at either end of its span */
export const OPENING_MARGIN = 0.2
export const SNAP = 0.1
export const EPS = 0.005
```
Replace with:
```ts
/** an opening stays this far from the centre line of the walls at either end of its span */
const OPENING_MARGIN = 0.2
const SNAP = 0.1
export const EPS = 0.005
```
3. `src/editor/geom.ts`. Find:
```ts

export const sideAxis = (s: Side): Axis => (s === 'n' || s === 's' ? 'h' : 'v')

```
Delete it (replace with nothing).
4. `src/editor/ops.ts`. Find:
```ts
/** re-attach every opening of `before` after a geometry change produced `after` (see file header) */
export function reseat(before: HousePlan, after: HousePlan): HousePlan {
  const abs = new Map<string, { c: number; u: number; level: number }>()
```
Replace with:
```ts
/** re-attach every opening of `before` after a geometry change produced `after` (see file header) */
function reseat(before: HousePlan, after: HousePlan): HousePlan {
  const abs = new Map<string, { c: number; u: number; level: number }>()
```
5. `src/layout/derive.ts`. Find:
```ts
/** the wall carrying the back door, if any */
export const backDoor = (layout: Layout) => {
  for (const w of layout.walls) {
```
Replace with:
```ts
/** the wall carrying the back door, if any */
const backDoor = (layout: Layout) => {
  for (const w of layout.walls) {
```
6. `src/layout/derive.ts`. Find:
```ts
/** two tables on the back lawn: a long one for games near the patio, a round one further out */
export const defaultTables = (W: number, backY: number, patioX: number, patioW: number): Table[] => [
  { x: Math.min(W - 1.5, patioX + patioW + 2.4), y: backY + 2.6, yaw: 0, kind: 'long' },
```
Replace with:
```ts
/** two tables on the back lawn: a long one for games near the patio, a round one further out */
const defaultTables = (W: number, backY: number, patioX: number, patioW: number): Table[] => [
  { x: Math.min(W - 1.5, patioX + patioW + 2.4), y: backY + 2.6, yaw: 0, kind: 'long' },
```
7. `src/layout/derive.ts`. Find:
```ts

export const roomLevel = (r: Room) => r.level ?? 0
export const wallLevel = (w: Wall) => w.level ?? 0

/** the storeys present in a layout, ascending */
export const levelsOf = (layout: Layout): number[] =>
  [...new Set([...layout.rooms.map(roomLevel), ...layout.walls.map(wallLevel)])].sort((a, b) => a - b)

```
Replace with:
```ts

const roomLevel = (r: Room) => r.level ?? 0
export const wallLevel = (w: Wall) => w.level ?? 0

```
8. `src/layout/plan.ts`. Find:
```ts
// ONLY in gitignored docs/local and in the browser's localStorage, never in src/ or public/.
import type { Confidence, Feature, RoomKind, Site } from './types'

```
Replace with:
```ts
// ONLY in gitignored docs/local and in the browser's localStorage, never in src/ or public/.
import type { Confidence, Feature, RoomKind } from './types'

```
9. `src/layout/plan.ts`. Find:
```ts

export interface PlanLevel {
  level: number
```
Replace with:
```ts

interface PlanLevel {
  level: number
```
10. `src/layout/plan.ts`. Find:
```ts

/** plan rectangle helpers */
export const roomSideSpan = (r: PlanRoom, side: Side): { from: [number, number]; to: [number, number] } => {
  switch (side) {
    case 'n':
      return { from: [r.x, r.y], to: [r.x + r.w, r.y] }
    case 's':
      return { from: [r.x, r.y + r.d], to: [r.x + r.w, r.y + r.d] }
    case 'w':
      return { from: [r.x, r.y], to: [r.x, r.y + r.d] }
    case 'e':
      return { from: [r.x + r.w, r.y], to: [r.x + r.w, r.y + r.d] }
  }
}

export const opposite = (s: Side): Side => (s === 'n' ? 's' : s === 's' ? 'n' : s === 'e' ? 'w' : 'e')

export type { Site }
```
Replace with:
```ts

export const opposite = (s: Side): Side => (s === 'n' ? 's' : s === 's' ? 'n' : s === 'e' ? 'w' : 'e')

```
11. `src/layout/types.ts`. Find:
```ts
/** `garageDoor` is derived (never authored): a roll-up door where a garage meets the street face over a driveway */
export type FeatureKind = 'chimney' | 'steps' | 'shrub' | 'porchLight' | 'tree' | 'garageDoor'

```
Replace with:
```ts
/** `garageDoor` is derived (never authored): a roll-up door where a garage meets the street face over a driveway */
type FeatureKind = 'chimney' | 'steps' | 'shrub' | 'porchLight' | 'tree' | 'garageDoor'

```
- **Check:** `npm run check` passes. Then:
  - `npx knip > docs/local/evidence/unused-layout-editor/knip-after.txt; true` and compare it with `knip-before.txt`: "Unused exports" goes from 47 to 38 and "Unused exported types" from 9 to 5. Every line that disappeared is in src/layout and src/editor; no new line appears.
  - `node scripts/shots.mjs --only after`

  Open `docs/local/evidence/unused-layout-editor/compare.png` and check: both sides show the same night at 10 pm (the house, the guests, the timeline, the Vibe pill). The guests are at the same spots because the same seed replays the same night.
- **Watch out:**
  - Drop only the word `export ` (with its space). Leave doc comments, types and bodies as they are, except the deletions listed in Read first.
  - If `npm run check` says a symbol is "declared but its value is never read" and it is not in the delete list above, stop: the code moved since this brief was written.
- **Do not touch:** any file not listed in Files, `knip.json`, `package.json`, `.design/`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; knip's counts before are not 47 and 9; or the after shot differs from the before.
- **Done when:** knip no longer lists anything in src/layout and src/editor, and the app looks the same.
- **Report:** row id `unused-layout-editor`; lane `lane/unused-layout-editor`; commit hash; evidence `docs/local/evidence/unused-layout-editor/` (compare.png, knip-before.txt, knip-after.txt); the two knip counts before and after.
