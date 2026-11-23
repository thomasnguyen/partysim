# unused-views: the scene, the shop and the store export only what other files use
- **Why:** `npm run unused` (knip) lists 47 unused exports and 9 unused exported types on main, and the steering says to run it before every commit, so real findings drown in old ones. Nine exports and two exported types in the scene, the shop and the store are read by nothing outside their own file. Every one is still used inside it, so each only loses its `export` keyword. This row clears src/scene, src/shop and src/state/store.ts so knip's list shrinks to what is left elsewhere. Nothing a viewer sees changes.
- **Size:** S · **After:** none · **Overlaps lane:** none. The other `unused-*` rows and `guests-80-copy` edit other files (`guests-80-copy` edits `src/sim/tuning.ts`, which this row does not touch). A test apply of every row on main 4150bbd passed `npm run check` together and alone.
- **Files:** `src/scene/Features.tsx`, `src/scene/arrival.ts`, `src/scene/emotes.ts`, `src/scene/env.ts`, `src/scene/materials.ts`, `src/scene/props/PropsLayer.tsx`, `src/shop/catalog.ts`, `src/shop/decorPlan.ts`, `src/shop/looks.ts`, `src/state/store.ts`. Nothing else.
- **Read first:**
  - `knip.json` and `package.json`'s `unused` script (read only).
  - Each Find below. Every symbol it un-exports is used only inside its own file (`grep -rnw <name> src scripts convex` shows only that file, apart from words in comments and `w.cueLog`, which is the world's own field, not this symbol).
  - Deleted outright, because nothing reads them at all: nothing (every symbol is still used inside its file).
- **Before you change code:**
  - `mkdir -p docs/local/evidence/unused-views && npx knip > docs/local/evidence/unused-views/knip-before.txt; true`
  - `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --same --note "nothing a viewer sees changes" --only before`
- **Steps:** every Find matches exactly once. Apply them in order.
1. `src/scene/Features.tsx`. Find:
```tsx

export function FrontDoor({ layout }: { layout: Layout }) {
  const root = useRef<THREE.Group>(null)
```
Replace with:
```tsx

function FrontDoor({ layout }: { layout: Layout }) {
  const root = useRef<THREE.Group>(null)
```
2. `src/scene/arrival.ts`. Find:
```ts
/** walls: ease-out that overshoots ~3% in the last 10% and settles */
export const easeWall = (k: number) => {
  if (k < 0.9) return easeOutCubic(k / 0.9) * 1.03
```
Replace with:
```ts
/** walls: ease-out that overshoots ~3% in the last 10% and settles */
const easeWall = (k: number) => {
  if (k < 0.9) return easeOutCubic(k / 0.9) * 1.03
```
3. `src/scene/emotes.ts`. Find:
```ts
/** cells in the strip (eight used, room to grow; a power-of-two width keeps the mip chain clean) */
export const EMOTE_CELLS = 16
const CELL = 128
```
Replace with:
```ts
/** cells in the strip (eight used, room to grow; a power-of-two width keeps the mip chain clean) */
const EMOTE_CELLS = 16
const CELL = 128
```
4. `src/scene/env.ts`. Find:
```ts
/** the one-beat dip every lamp shares when a dark twist lands, 0..1: hard off for 90 ms, back over 210 ms */
export const powerDip = () => {
  if (twistFx.still) return 0
```
Replace with:
```ts
/** the one-beat dip every lamp shares when a dark twist lands, 0..1: hard off for 90 ms, back over 210 ms */
const powerDip = () => {
  if (twistFx.still) return 0
```
5. `src/scene/materials.ts`. Find:
```ts
 */
export function heightGradient(m: THREE.MeshStandardMaterial, bottom: string, h0: number, h1: number) {
  const top = m.color.clone()
```
Replace with:
```ts
 */
function heightGradient(m: THREE.MeshStandardMaterial, bottom: string, h0: number, h1: number) {
  const top = m.color.clone()
```
6. `src/scene/props/PropsLayer.tsx`. Find:
```tsx

export function PropVisual({ kind, seed, highlighted }: { kind: PropKind; seed: number; highlighted?: boolean }) {
  if (kind === 'pumpkin') return <Pumpkin seed={seed} highlighted={highlighted} />
```
Replace with:
```tsx

function PropVisual({ kind, seed, highlighted }: { kind: PropKind; seed: number; highlighted?: boolean }) {
  if (kind === 'pumpkin') return <Pumpkin seed={seed} highlighted={highlighted} />
```
7. `src/shop/catalog.ts`. Find:
```ts
/** placed counts per placeable for the current state */
export function countsFor(s: ShopState): Partial<Record<MapsTo, number>> {
  const c: Partial<Record<MapsTo, number>> = {}
```
Replace with:
```ts
/** placed counts per placeable for the current state */
function countsFor(s: ShopState): Partial<Record<MapsTo, number>> {
  const c: Partial<Record<MapsTo, number>> = {}
```
8. `src/shop/decorPlan.ts`. Find:
```ts

export interface Swag {
  /** plan points with heights above the yard (metres) */
```
Replace with:
```ts

interface Swag {
  /** plan points with heights above the yard (metres) */
```
9. `src/shop/looks.ts`. Find:
```ts
 *  (among `yardProps`, else the house's own) and their lines */
export function furnitureBoxes(layout: Layout, room: Room, yardProps: readonly PlacedYardProp[] = []): Box[] {
  const p = new Spans(layout, room)
```
Replace with:
```ts
 *  (among `yardProps`, else the house's own) and their lines */
function furnitureBoxes(layout: Layout, room: Room, yardProps: readonly PlacedYardProp[] = []): Box[] {
  const p = new Spans(layout, room)
```
10. `src/shop/looks.ts`. Find:
```ts
/** the side passage guests can take round the house when the plan has one, else the front path */
export const sidePath = (layout: Layout, site: Site): SiteZone | null => sidePassageOf(layout, site) ?? frontPathOf(layout, site)

```
Replace with:
```ts
/** the side passage guests can take round the house when the plan has one, else the front path */
const sidePath = (layout: Layout, site: Site): SiteZone | null => sidePassageOf(layout, site) ?? frontPathOf(layout, site)

```
11. `src/state/store.ts`. Find:
```ts

export type Phase = 'intro' | 'live'
/** the event page's three stages: set the house up, plan the night, send the invite */
```
Replace with:
```ts

type Phase = 'intro' | 'live'
/** the event page's three stages: set the house up, plan the night, send the invite */
```
- **Check:** `npm run check` passes. Then:
  - `npx knip > docs/local/evidence/unused-views/knip-after.txt; true` and compare it with `knip-before.txt`: "Unused exports" goes from 47 to 38 and "Unused exported types" from 9 to 7. Every line that disappeared is in src/scene, src/shop and src/state/store.ts; no new line appears.
  - `node scripts/shots.mjs --only after`

  Open `docs/local/evidence/unused-views/compare.png` and check: both sides show the same night at 10 pm (the house, the guests, the timeline, the Vibe pill). The guests are at the same spots because the same seed replays the same night.
- **Watch out:**
  - Drop only the word `export ` (with its space). Leave doc comments, types and bodies as they are, except the deletions listed in Read first.
  - If `npm run check` says a symbol is "declared but its value is never read" and it is not in the delete list above, stop: the code moved since this brief was written.
  - `src/state/store.ts` is a side-effect module (creating the store seeds the contest). This row only drops the `export` from `type Phase`; touch nothing else in it.
- **Do not touch:** any file not listed in Files, `knip.json`, `package.json`, `.design/`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; knip's counts before are not 47 and 9; or the after shot differs from the before.
- **Done when:** knip no longer lists anything in src/scene, src/shop and src/state/store.ts, and the app looks the same.
- **Report:** row id `unused-views`; lane `lane/unused-views`; commit hash; evidence `docs/local/evidence/unused-views/` (compare.png, knip-before.txt, knip-after.txt); the two knip counts before and after.
