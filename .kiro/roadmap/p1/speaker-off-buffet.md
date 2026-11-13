# speaker-off-buffet: the speaker's dance ring keeps clear of the food table
- **Why:** `toy-speaker` (and Jack's "Put out the speaker" card) drops the speaker in the middle of the back lawn whatever stands there. On the owner's house that is 1.41 m from the food table, so the gold dance ring wraps the buffet: the guests filling plates stand on the dance floor, and the first thing the night suggests looks like a mistake. The speaker is the fix the night offers first, so the demo meets it early.
- **Size:** M · **After:** none · **Overlaps lane:** `drinks-line-fix` (ready) edits `src/state/musicBeat.ts` too, at `const read` (line 44) and `export function addBar()` (line 129); this brief edits lines 10-11 and 113-118 only. Not test-merged; the hunks are 10 lines apart.
- **Seen on 2026-11-13 (main 40f4c79):** the owner's house, seed 1031, `seekParty(110)`, `rail-decor`, `toy-speaker`: the speaker stands at (7.13, -4.63), the food table at (8.12, -3.63), 1.41 m apart, inside the 2.6 m reach ring. The three samples are already clear (7.7 m, 9.7 m, 10.6 m) and do not change.
- **Read first:**
  - `src/state/musicBeat.ts` lines 10-11, the imports this brief extends:
    ```ts
    import { foodNavOf, foodTablesOf, foodYawAt, lawnFoodSpot } from '../sim/places'
    import { MAX_FOODS, MAX_SPEAKERS } from '../sim/tuning'
    ```
  - `src/state/musicBeat.ts` lines 102-118: `function backLawnSpot(fx: number, fy: number): [number, number]` (a point at fractions `fx`, `fy` across the back lawn, moved to the nearest free walk cell) and `export function addSpeaker(): string | null`, which always takes `backLawnSpot(0.5, 0.55)`.
  - `src/sim/places.ts` lines 624-645 (read only): `export function foodKeepOut(layout: Layout, yardProps: readonly PlacedYardProp[] = NO_PROPS): readonly { x: number; y: number; r: number }[]`, the circles decor leaves clear for the food tables in effect (each table top, r = `FOOD_HALF_W + 0.35`, and its first line places, r = 0.45).
  - `src/sim/tuning.ts` line 52 (read only): `export const SPEAKER_REACH = 2.6`, the dance ring's radius.
  - Callers (read only): `src/ui/BuildRail.tsx` line 234 (`toy-speaker` calls `addSpeaker()`), `src/state/cohost.ts` line 253 (Jack's `add-speaker`). Both get the new spot without an edit.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().seekParty(110)" --click rail-decor --click toy-speaker --click rail-decor --eval "import('/src/sim/places.ts').then((P)=>{const s=__toyStore.getState();const sp=s.yardProps.find((p)=>p.kind==='speaker');const t=P.foodTablesOf(s.layout,s.yardProps)[0];const d=document.createElement('div');d.textContent='speaker '+Math.hypot(sp.x-t.x,sp.y-t.y).toFixed(2)+' m from the food table (reach ring 2.6 m)';d.style.cssText='position:fixed;left:30%;top:150px;z-index:99;background:#000;color:#fff;font:600 15px monospace;padding:6px 10px';document.body.appendChild(d)})" --note "the speaker's gold ring stands clear of the food table" --only before`
- **Steps:**
1. `src/state/musicBeat.ts`. Find:
```ts
import { foodNavOf, foodTablesOf, foodYawAt, lawnFoodSpot } from '../sim/places'
import { MAX_FOODS, MAX_SPEAKERS } from '../sim/tuning'
```
Replace with:
```ts
import { foodKeepOut, foodNavOf, foodTablesOf, foodYawAt, lawnFoodSpot } from '../sim/places'
import { MAX_FOODS, MAX_SPEAKERS, SPEAKER_REACH } from '../sim/tuning'
```
2. `src/state/musicBeat.ts`. Find:
```ts
/** a speaker on the back lawn near the crowd, or null at the limit */
export function addSpeaker(): string | null {
  if (ofKind('speaker').length >= MAX_SPEAKERS) return null
  const [x, y] = backLawnSpot(0.5, 0.55)
  return useToy.getState().addYardProp('speaker', x, y, 0)
}
```
Replace with:
```ts
/**
 * Where a new speaker stands: the middle of the back lawn, near the crowd, unless its reach ring would take in a food
 * table or the first places of its line (foodKeepOut); then the open spot across the lawn nearest the middle whose
 * ring keeps clear of them. The middle when nowhere on the lawn does.
 */
function speakerSpot(): [number, number] {
  const s = useToy.getState()
  const keep = foodKeepOut(s.layout, s.yardProps)
  const clear = (x: number, y: number) => keep.every((c) => Math.hypot(x - c.x, y - c.y) >= SPEAKER_REACH + c.r)
  const mid = backLawnSpot(0.5, 0.55)
  if (clear(mid[0], mid[1])) return mid
  let best = mid
  let bestD = Infinity
  for (let i = 1; i <= 9; i++) {
    for (let j = 1; j <= 9; j++) {
      const p = backLawnSpot(i / 10, j / 10)
      const d = Math.hypot(p[0] - mid[0], p[1] - mid[1])
      if (d < bestD && clear(p[0], p[1])) {
        best = p
        bestD = d
      }
    }
  }
  return best
}

/** a speaker on the back lawn near the crowd, its dance ring clear of the food tables, or null at the limit */
export function addSpeaker(): string | null {
  if (ofKind('speaker').length >= MAX_SPEAKERS) return null
  const [x, y] = speakerSpot()
  return useToy.getState().addYardProp('speaker', x, y, 0)
}
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the same-seed check with no speaker placed (it must not change the night):
  - `node scripts/shots.mjs --tag seed --url "/?stage=plan" --eval "new Promise((r)=>{const t=__toyStore.getState();t.pauseParty();t.seekParty(120);const k=()=>{const p=__toyStore.getState().party;if(p.seeking||(p.summary?.minute??0)<119.9)return setTimeout(k,200);r()};setTimeout(k,500)})" --eval "(()=>{const p=__toyStore.getState().party;const s=p.summary;const d=document.createElement('div');d.textContent='no speaker, seed '+p.seed+', minute '+s.minute.toFixed(1)+': danced '+s.danced+' talking '+s.talking+' served '+s.served+' waited '+Math.round(s.waited)+' fed '+s.fed+' food waited '+Math.round(s.foodWaited);d.style.cssText='position:fixed;left:30%;top:150px;z-index:99;background:#000;color:#fff;font:600 15px monospace;padding:6px 10px';document.body.appendChild(d)})()" --same --note "no speaker placed: the same seed replays the same night"`

  Open `docs/local/evidence/speaker-off-buffet/compare.png` and check:
  - before: the black strip reads "speaker 1.41 m from the food table (reach ring 2.6 m)"; the gold ring on the back lawn wraps the food table and its "Food table" caption.
  - after: the strip reads "speaker 3.88 m from the food table (reach ring 2.6 m)" (any figure of 3.80 or more passes); the gold ring stands on the lawn behind the table, clear of the table and the guests filling plates, and the "Food table" caption reads whole. The "Dance floor" caption now stands near the top of the screen; at 1440x900 its last word ("illustrative") tucks under the Vibe pill's left edge. That is expected and not this row's to fix (the yard captions do not know the Vibe pill); do not move the speaker or the caption for it.
  - unchanged: the house, the rail, the timeline, the Vibe pill.
  - In `compare-seed.png` (`--same`): both strips read the same, "no speaker, seed 1031, minute 120.0: danced 0 talking 20 served 15 waited 429 fed 40 food waited 77" on the owner's house; the house and guests look the same on both sides.
- **Watch out:**
  - The test is the reach ring against the keep-out circles: `Math.hypot(x - c.x, y - c.y) >= SPEAKER_REACH + c.r`. Keep `SPEAKER_REACH` imported from `src/sim/tuning.ts`; do not type 2.6.
  - `speakerSpot` runs once per tap, not per frame, so its loop and the small arrays from `backLawnSpot` are fine. Do not move it into `src/sim/` (the sim is pure and this reads the store).
  - When the middle of the lawn is already clear (all three samples), the spot is exactly `backLawnSpot(0.5, 0.55)` as before, so a speaker on a sample stands where it did.
  - If the lane boots a sample house instead of the owner's (no `.env.local` linked), the before strip already reads 7.69 m (Corner Cottage) and nothing moves; say so in the report and keep the seed check. The seed numbers then differ from the line above but must be equal on both sides.
  - The strip is drawn by the shot's `--eval`, not by the app; add nothing to the app for it.
- **Do not touch:** `src/ui/BuildRail.tsx`, `src/state/cohost.ts`, `backLawnSpot`, `addBar`, `moveSpeaker` and the food functions in `src/state/musicBeat.ts`, `src/sim/places.ts`, `src/sim/tuning.ts`, `src/insight/analyze.ts` (`quietSpot`, the Flow fix's own spot), anything else under `src/sim/`.
- **Stop and set the row to `blocked` if:** either Find is not in `src/state/musicBeat.ts` exactly once; `foodKeepOut` is not exported from `src/sim/places.ts` (`grep -n "export function foodKeepOut" src/sim/places.ts`); or the two seed strips differ.
- **Done when:** on the owner's house a speaker from `toy-speaker` stands 3.8 m or more from the food table with its ring clear of the buffet, and with no speaker the same seed replays the same numbers.
- **Report:** row id `speaker-off-buffet`; lane `lane/speaker-off-buffet`; commit hash; evidence `docs/local/evidence/speaker-off-buffet/` (compare.png, compare-seed.png); not verified: a house whose whole back lawn is within the ring of its food table (the speaker then stands in the middle as before), and the dance and talk numbers with the speaker in its new spot.
