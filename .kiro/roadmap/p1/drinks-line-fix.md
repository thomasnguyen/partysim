# drinks-line-fix: Flow names a long drinks line and offers a second drinks table, replayed on the same night
- **Why:** on the house the app boots with (seed 1031, 80 guests), the Vibe pill reads "Thirsty crowd" for most of the night and the party feed says "47 minutes in the drinks line. 47." with "+13 feel the same", but Flow never mentions drinks: at 9 pm it says "Flow looks even; no jams so far." and at 11:20 pm it offers path lights for the hall. The sim already models the cure: a second drinks table (`__music.addBar()`) cuts the average wait for a drink from 29 to 7 minutes by 10 pm on the same seed (thirsty guests 14 → 7). Flow should say so, with the same one-tap "replay the night" the food and the speaker have.
- **Size:** M · **After:** `food-fix-plates` (this brief adds a fifth measure next to its `'fed'`; the Finds below are the code after it) · **Overlaps lane:** `bar-shorter-line` (in review) changes the same `addBar` line in `src/state/musicBeat.ts` to exactly what main already has; if git reports a conflict there, keep this brief's version (dry run: merging `lane/bar-shorter-line` over this change conflicts in that one hunk; that lane also conflicts with main 0c9f6e2 in `src/sim/world.ts` on its own). `room-phrase` edits other lines of `src/insight/analyze.ts`.
- **Seen on 2026-11-12 (main 0c9f6e2):** `/?stage=plan`, `insight-toggle`, `seekParty(60)`: Flow "Flow looks even; no jams so far."; `party.summary.barLine` 11, `gripes.thirsty` 15, Vibe "Thirsty crowd". `seekParty(200)`: barLine 13, thirsty 16, Flow names the hall & stairs. Same seed with `__music.addBar()`: average wait (`waited / served`) 28.6 → 6.9 min at minute 120, 23.8 → 9.0 at minute 320.
- **Read first:**
  - `src/insight/analyze.ts` line 7: `import { SPEAKER_LOUD } from '../sim/tuning'`. `QUEUE_START` (0.9) and `QUEUE_SPACING` (0.55) in `src/sim/tuning.ts` (read only) are where a drinks line's places stand, from the table along its facing (`src/sim/places.ts` lines 431-436 draw it the same way).
  - `src/insight/analyze.ts` line 21: `export type InsightActionId = 'pathlights' | … | 'add-food'`.
  - `src/insight/analyze.ts` lines 405-422, `function foodInsight(...)`: the model for the new sentence (a summary check, a sentence, `lastDebug.cell` set to the spot the pill stands over, `kind: 'jam'`, `severity: 0.5`, `stuck: stuckNear(...)`). `roughTime` (line 265) gives "around 9 pm".
  - `src/insight/analyze.ts` lines 551-557, the end of `analyzeInner`: `return loudInner(world, c) ?? darkInner(world) ?? (heat.elapsed < 8 ? null : foodInsight(world, c, startMin, jam.hot)) ?? jam`.
  - `src/sim/types.ts` (read only): `World.drinks` (`{ x, y, yaw }`, the site's own drinks table, line 414), `World.yardProps`, `PartySummary.barLine` (the longest drinks line now), `.served` and `.waited`, `.gripes.thirsty`.
  - `src/insight/store.ts`: line 12 `import { putFoodOnLawn, putSecondFood } from '../state/musicBeat'`; the `FIXES` table (the `'add-food'` entry ends the table, with `count: (w) => w.summary().fed` and `measure: 'fed'` after `food-fix-plates`); `interface Beat`'s `measure` union.
  - `src/state/musicBeat.ts` lines 44-58, `const read = (kind: BeatKind, s: PartySummary) => {` (its `case 'bar'` is the average wait), and lines 128-142, `export function addBar()`: it works out the spot, then calls `compare('bar', …)`, which replays the night itself. The insight's own fix replays too, so the insight needs the table put out with no replay: `putSecondFood()` (lines 168-178) is the model.
  - `src/ui/InsightTag.tsx`: `function verdict(b: Beat)` (one block per measure; `'fed'` is the first after `food-fix-plates`) and the count's words on the `data-testid="decision-count"` line.
  - `src/state/cohost.ts` `function insightLine(b: Beat)` (lines 158-175 after `food-fix-plates`): a `switch (b.measure)` with a `never` default, so the build fails until `'wait'` has a case. Only add the case.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click insight-toggle --eval "__toyStore.getState().seekParty(60)" --eval "new Promise((r) => setTimeout(r, 3000))" --focus insight-sentence --note "Flow names the long drinks line and offers a second drinks table" --only before`
- **Steps:**
1. `src/insight/analyze.ts`. Find:
```ts
import { SPEAKER_LOUD } from '../sim/tuning'
```
Replace with:
```ts
import { QUEUE_SPACING, QUEUE_START, SPEAKER_LOUD } from '../sim/tuning'
```
2. `src/insight/analyze.ts`. Find:
```ts
export type InsightActionId = 'pathlights' | 'move-bar' | 'open-front' | 'prop-gate' | 'move-speaker' | 'cozy-room' | 'move-food' | 'add-food'
```
Replace with:
```ts
export type InsightActionId = 'pathlights' | 'move-bar' | 'open-front' | 'prop-gate' | 'move-speaker' | 'cozy-room' | 'move-food' | 'add-food' | 'add-bar'
```
3. `src/insight/analyze.ts`. Find:
```ts
/** the speaker is the night's problem once this many guests are drowned out right now, or LOUD_SO_FAR have been tonight */
```
Replace with:
```ts
/** a drinks line this long right now, with this many thirsty guests, is worth a sentence of its own */
const BAR_LINE_LONG = 8
const THIRSTY_MANY = 6

/**
 * The drinks line's own sentence, when no hard jam outranks it: the line at the drinks table runs long and guests are
 * thirsty. The fix is a second drinks table (the sim sends each guest to the shorter line), so it is said only while there
 * is none out yet. Said over the line's tail, where a line this long reaches (the table itself often stands at the far
 * edge of the yard, under the HUD's top corner); its count is the guests stuck there.
 */
function barInsight(world: World, startMin: number, hot: Hot[]): InsightResult | null {
  if (world.yardProps.some((p) => p.kind === 'bar')) return null
  const s = world.summary()
  if (s.barLine < BAR_LINE_LONG || s.gripes.thirsty < THIRSTY_MANY) return null
  const d = world.drinks
  // the line runs from the table along its facing (sin yaw, cos yaw), QUEUE_SPACING apart from QUEUE_START
  const along = QUEUE_START + (BAR_LINE_LONG - 1) * QUEUE_SPACING
  const x = d.x + Math.sin(d.yaw) * along
  const y = d.y + Math.cos(d.yaw) * along
  const sentence = `The drinks line runs long around ${roughTime(world.minute, startMin)}; set out a second drinks table.`
  lastDebug.cell = { x, y }
  return { kind: 'jam', sentence, place: 'the drinks line', minute: world.minute, severity: 0.5, hot, action: { id: 'add-bar' }, stuck: stuckNear(x, y, STUCK_RADIUS) }
}

/** the speaker is the night's problem once this many guests are drowned out right now, or LOUD_SO_FAR have been tonight */
```
4. `src/insight/analyze.ts`. Find:
```ts
  // a hard jam is the night's problem; short of one, a speaker drowning out the talk is, then a dark room nobody talks in,
  // then the food
  if (jam.severity >= 0.6) return jam
  return loudInner(world, c) ?? darkInner(world) ?? (heat.elapsed < 8 ? null : foodInsight(world, c, startMin, jam.hot)) ?? jam
```
Replace with:
```ts
  // a hard jam is the night's problem; short of one, a speaker drowning out the talk is, then a dark room nobody talks in,
  // then a long drinks line, then the food
  if (jam.severity >= 0.6) return jam
  if (heat.elapsed < 8) return loudInner(world, c) ?? darkInner(world) ?? jam
  return loudInner(world, c) ?? darkInner(world) ?? barInsight(world, startMin, jam.hot) ?? foodInsight(world, c, startMin, jam.hot) ?? jam
```
5. `src/state/musicBeat.ts`. Find:
```ts
const read = (kind: BeatKind, s: PartySummary) => {
```
Replace with:
```ts
/** the average party minutes a guest waited in a drinks line for each drink served so far (0 before the first) */
export const drinkWait = (s: PartySummary) => (s.served ? Math.round(s.waited / s.served) : 0)

const read = (kind: BeatKind, s: PartySummary) => {
```
6. `src/state/musicBeat.ts`. Find:
```ts
      return s.served ? Math.round(s.waited / s.served) : 0
```
Replace with:
```ts
      return drinkWait(s)
```
7. `src/state/musicBeat.ts`. Find:
```ts
/** a second drinks table across the back lawn from the first (one at most), replaying the night with it; its id */
export function addBar(): string | null {
  if (ofKind('bar').length) return null
  const site = siteOf(useToy.getState().layout)
  const lawn = site.zones.find((z) => z.id === 'back-lawn')
  // the far side of the lawn from the site's own table
  const right = lawn ? site.drinks.x < lawn.x + lawn.w / 2 : true
  const [x, y] = backLawnSpot(right ? 0.82 : 0.18, 0.4)
  let id: string | null = null
  compare('bar', () => {
    // turned to face the house, so its line runs back onto the open lawn, not into the house
    id = useToy.getState().addYardProp('bar', x, y, Math.PI)
  })
  return id
}
```
Replace with:
```ts
/** a second drinks table across the back lawn from the first, with no replay (the insight's fix replays on its own); its id, or null when one is out */
export function putSecondBar(): string | null {
  if (ofKind('bar').length) return null
  const site = siteOf(useToy.getState().layout)
  const lawn = site.zones.find((z) => z.id === 'back-lawn')
  // the far side of the lawn from the site's own table
  const right = lawn ? site.drinks.x < lawn.x + lawn.w / 2 : true
  const [x, y] = backLawnSpot(right ? 0.82 : 0.18, 0.4)
  // turned to face the house, so its line runs back onto the open lawn, not into the house
  return useToy.getState().addYardProp('bar', x, y, Math.PI)
}

/** a second drinks table across the back lawn from the first (one at most), replaying the night with it; its id */
export function addBar(): string | null {
  if (ofKind('bar').length) return null
  let id: string | null = null
  compare('bar', () => {
    id = putSecondBar()
  })
  return id
}
```
8. `src/insight/store.ts`. Find:
```ts
import { putFoodOnLawn, putSecondFood } from '../state/musicBeat'
```
Replace with:
```ts
import { drinkWait, putFoodOnLawn, putSecondBar, putSecondFood } from '../state/musicBeat'
```
9. `src/insight/store.ts`. Find:
```ts
    count: (w) => w.summary().fed,
    measure: 'fed',
  },
```
Replace with:
```ts
    count: (w) => w.summary().fed,
    measure: 'fed',
  },
  'add-bar': {
    label: 'a second drinks table',
    apply: () => putSecondBar() !== null,
    // the average wait for a drink from the start of the night to the minute: the number the second table's own tag shows
    count: (w) => drinkWait(w.summary()),
    measure: 'wait',
  },
```
10. `src/insight/store.ts`. Find:
```ts
  measure: 'stuck' | 'loud' | 'talk' | 'fed'
```
Replace with:
```ts
  measure: 'stuck' | 'loud' | 'talk' | 'fed' | 'wait'
```
11. `src/ui/InsightTag.tsx`. Find:
```tsx
  if (b.measure === 'fed') {
```
Replace with:
```tsx
  if (b.measure === 'wait') {
    if (b.after < b.before) return `With ${b.fix}, guests wait less for a drink.`
    if (b.after === b.before) return `${cap(b.fix)} made no difference to the wait this night.`
    return `${cap(b.fix)} made the wait for a drink longer this night.`
  }
  if (b.measure === 'fed') {
```
12. `src/ui/InsightTag.tsx`. Find:
```tsx
beat.measure === 'fed' ? 'plates served by' : 'stuck here by'}
```
Replace with:
```tsx
beat.measure === 'fed' ? 'plates served by' : beat.measure === 'wait' ? 'minutes per drink by' : 'stuck here by'}
```
13. `src/state/cohost.ts`. Find:
```ts
    case 'fed':
      return `Same night, replayed to ${at}: ${b.before} plates served before, ${b.after} with ${b.fix}. ${tail(verdict(b.before, b.after, false), next)}`
```
Replace with:
```ts
    case 'fed':
      return `Same night, replayed to ${at}: ${b.before} plates served before, ${b.after} with ${b.fix}. ${tail(verdict(b.before, b.after, false), next)}`
    case 'wait':
      return `Same night, replayed to ${at}: the average wait for a drink went from ${b.before} to ${b.after} min with ${b.fix}. ${tail(verdict(b.before, b.after, true), next)}`
```
14. `docs/FEATURES.md`. Find:
```md
`insight-action-move-food`, `insight-action-add-food` |
```
Replace with:
```md
`insight-action-move-food`, `insight-action-add-food`, `insight-action-add-bar` |
```
15. `docs/FEATURES.md`. Find:
```md
- **Gotchas:** only `pathlights`, `move-speaker`, `cozy-room`, `move-food` and `add-food` are in `FIXES` (the food ones: see Food table above);
```
Replace with:
```md
- **A long drinks line** (short of a hard jam, a loud speaker and a dark room; before the food): the longest drinks line now is 8 or more (`BAR_LINE_LONG`) with 6 or more thirsty guests (`THIRSTY_MANY`) and no second drinks table out. "The drinks line runs long around 9 pm; set out a second drinks table." over the line's eighth place (`barInsight`), with `insight-action-add-bar` ("+ A second drinks table · replay the night"): puts the table where `toy-bar` would (`putSecondBar` in `state/musicBeat.ts`), replays the same seed, and counts the average minutes waited per drink by the minute ("minutes per drink by 9:06 pm 11 → 8"; fewer is better). The house the app boots with, seed 1031, `seekParty(60)` or `seekParty(200)`, Flow on.
- **Gotchas:** only `pathlights`, `move-speaker`, `cozy-room`, `move-food`, `add-food` and `add-bar` are in `FIXES` (the food ones: see Food table above; `add-food` counts plates served);
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs --only after` (re-shoots the saved after), then the tap: `node scripts/shots.mjs --tag fix --url "/?stage=plan" --click insight-toggle --eval "__toyStore.getState().seekParty(60)" --eval "new Promise((r) => setTimeout(r, 3000))" --click insight-action-add-bar --eval "new Promise((r) => setTimeout(r, 6000))" --focus insight-sentence --note "the replay counts the minutes per drink"`, then the later night: `node scripts/shots.mjs --tag late --url "/?stage=plan" --click insight-toggle --eval "__toyStore.getState().seekParty(200)" --eval "new Promise((r) => setTimeout(r, 3000))" --focus insight-sentence --note "at 11:20 pm the drinks line, not the hall"`, then the same-seed check with no second table (the night itself must not change): `node scripts/shots.mjs --tag seed --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(200)" --eval "new Promise((r) => setTimeout(r, 3000))" --eval "(() => { const s = __toyStore.getState().party.summary; const d = document.createElement('pre'); d.textContent = JSON.stringify({ minute: Math.round(s.minute), total: s.total, served: s.served, waited: Math.round(s.waited), barLine: s.barLine, fed: s.fed, talking: s.talking, scares: s.scares, gripes: s.gripes }); d.style.cssText = 'position:fixed;left:140px;top:150px;z-index:99;background:#1c0f1a;color:#ffe3cf;font:14px monospace;padding:8px;max-width:900px;white-space:pre-wrap'; document.body.append(d) })()" --same --note "the same seed replays the same night: the numbers match"`. Open `docs/local/evidence/drinks-line-fix/compare.png` and check:
  - before: the Flow pill reads "Flow looks even; no jams so far." (no count, no button).
  - after: it reads "The drinks line runs long around 9 pm; set out a second drinks table." with "N guests stuck here by 9:0x pm · illustrative" under it and a "+ A second drinks table · replay the night" button; the pill stands over the drinks line on the back lawn, clear of the Vibe pill and the party feed.
  - In `compare-fix.png`, after side: "With a second drinks table, guests wait less for a drink." over "minutes per drink by 9:0x pm N → M", M smaller and in gold (dry run: 11 → 8 at 9:06 pm), and a second drinks table standing on the back lawn.
  - In `compare-late.png`, after side: the pill reads "The drinks line runs long around 11:15 pm; …" or "… 11:30 pm; …" (before: "The hall & stairs backs up around 10:30 pm; light the side path …").
  - In `compare-seed.png` (`--same`): the strip of numbers is character for character the same on both sides.
  - unchanged: the Vibe pill, the feed, the timeline, the house.
- **Watch out:**
  - If the worktree boots a sample instead of the owner's house (no `VITE_CONVEX_URL`), the line may be shorter. Read `__toyStore.getState().party.summary.barLine` at a few minutes and shoot at one where it is 8 or more; say which in the report.
  - `heat.elapsed < 8` used to skip only the food; step 3 keeps that (too little night to judge a line) and still lets the speaker and the dark room speak, exactly as before.
  - `addBar` keeps its behaviour: the rail's `toy-bar` and Jack's "add-bar" still replay through `compare('bar', …)`. Only the insight calls `putSecondBar` directly, because its own `fix()` restarts and replays the night.
  - The new `count` reads `w.summary()` in the replay's animation frame, as `move-speaker` does; not inside `useFrame` or `step()`.
  - The sentence has no number in it: the line's length is a caption-sized fact, and the count note already gives one.
  - The sim does not change; only what Flow says about it and one new tap. A night with no second table replays exactly as before (the seed shot).
  - After the tap, the second table's own tag ("Second drinks table · longest line 0 · illustrative", `src/ui/YardTag.tsx`) can sit over the left end of the replay's pill; tags overlapping is another lane's work, so leave it and say so in the report.
  - Jack's fix card falls back to its generic art for the new fix (`FIX_ART` in `src/cohost/cards.ts` has no `add-bar` key). Leave it.
- **Do not touch:** `src/sim/**`, `src/cohost/**`, `src/ui/YardTag.tsx`, `src/ui/BuildRail.tsx`, `src/ui/insight.css`, anything in `src/state/cohost.ts` but the one case, anything under `convex/`.
- **Stop and set the row to `blocked` if:** `food-fix-plates` is not on main (the `'fed'` Finds in steps 9, 10, 11, 12 and 13 will not match); any other Find does not match exactly once; `World` has no `drinks`; or the fix shot's second number is not smaller than the first.
- **Done when:** at 9 pm on the default night Flow names the drinks line, and its tap replays the night to "minutes per drink by 9:0x pm N → M" with M smaller.
- **Report:** row id `drinks-line-fix`; lane `lane/drinks-line-fix`; commit hash; evidence `docs/local/evidence/drinks-line-fix/` (compare.png, compare-fix.png, compare-late.png, compare-seed.png); not verified: the sentence on the three samples, and Jack's follow-up line after he runs the fix.
