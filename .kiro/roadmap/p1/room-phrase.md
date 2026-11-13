# room-phrase: the Flow sentence says "the dining room", not "the dining" [in review]
- **Why:** a room named with a bare word ("Dining", which the owner's house and the Long Bungalow sample both use) is read straight into the app's sentences after "the". With Flow on at 10 pm on the house the app boots with, the pill over the house reads "The dining backs up around 10 pm; light the side path so guests go round.", the replay's verdict reads "fewer guests get stuck at the dining.", and the same words reach Jack's nudge ("Psst. The dining jams around 9:53 pm."). One shared helper adds "room" after a bare name, and the insight sentences, the guest story and the party feed use it.
- **Size:** S · **After:** none · **Overlaps lane:** none (`food-fix-plates` and `drinks-line-fix` edit other lines of `src/insight/analyze.ts`; any order works)
- **Seen on 2026-11-12 (main 0c9f6e2):** `/?stage=plan`, `insight-toggle`, `seekParty(120)`: `insight-sentence` reads "The dining backs up around 10 pm; …" with "2 guests stuck here by 10:00 pm · illustrative". At `seekParty(330)` it reads "The dining backs up around 1:15 am; …".
- **Read first:**
  - `src/layout/derive.ts` line 279: `export const zoneName = (z: SiteZone) => z.name ?? z.id.replace(/-/g, ' ')`, the helper the new one sits under (layer 1, pure, imported by both `sim/` and `insight/`).
  - `src/insight/analyze.ts` line 5, the derive import: `import { courtAt, courtsOf, frontPathOf, gatesOf, openingPoint, siteOf, streetYOf, tablesOf, ZONE_ID, zoneName } from '../layout/derive'`.
  - `src/insight/analyze.ts` line 154: `for (const r of layout.rooms) places.push(rectPlace('room', \`the ${r.name.toLowerCase()}\`, r, 1.6, true))` (every room as a named place).
  - `src/insight/analyze.ts` line 158: `const barRoom = inHouse ? (… ?.name.toLowerCase() ?? null) : null`. Line 324 compares `p.name === \`the ${c.barRoom}\``, so lines 154 and 158 must spell a room the same way: change both.
  - `src/insight/analyze.ts` line 248: `if (r) c.foodRooms.push(\`the ${r.name.toLowerCase()}\`)` and line 534: `const name = best.name.toLowerCase()` (the dark room's sentence, "Nobody stops to talk in the dark ${name}").
  - `src/sim/world.ts` line 5, the derive import, and line 914: `const roomLabel = layout.rooms.map((r) => labelOf(\`in the ${r.name.toLowerCase()}\`))`. This runs once in `createWorld`, not in `step()`: it only names where two guests met (the guest card's story and the party feed's "just met Gus in the …").
  - `src/ui/guestStory.ts` line 3, `import { roomAt } from '../layout/derive'`, and line 10: `if (room) return \`in the ${room.name.toLowerCase()}\`` (the guest card's "in the …").
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click insight-toggle --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --focus insight-sentence --note "the Flow sentence names the dining room" --only before`
- **Steps:**
1. `src/layout/derive.ts`. Find:
```ts
export const zoneName = (z: SiteZone) => z.name ?? z.id.replace(/-/g, ' ')
```
Replace with:
```ts
export const zoneName = (z: SiteZone) => z.name ?? z.id.replace(/-/g, ' ')

/** room names that are only an adjective ("Dining"): said after "the", they need "room" */
const BARE_ROOM = new Set(['dining', 'living', 'family', 'sitting', 'drawing', 'utility', 'games', 'media', 'rec', 'tv'])

/** a room's name as it reads after "the" in a sentence: lower case, with "room" after a bare "Dining" ("the dining room") */
export const roomPhrase = (name: string) => {
  const n = name.trim().toLowerCase()
  return BARE_ROOM.has(n) ? `${n} room` : n
}
```
2. `src/insight/analyze.ts`. Find:
```ts
import { courtAt, courtsOf, frontPathOf, gatesOf, openingPoint, siteOf, streetYOf, tablesOf, ZONE_ID, zoneName } from '../layout/derive'
```
Replace with:
```ts
import { courtAt, courtsOf, frontPathOf, gatesOf, openingPoint, roomPhrase, siteOf, streetYOf, tablesOf, ZONE_ID, zoneName } from '../layout/derive'
```
3. `src/insight/analyze.ts`. Find:
```ts
  for (const r of layout.rooms) places.push(rectPlace('room', `the ${r.name.toLowerCase()}`, r, 1.6, true))
```
Replace with:
```ts
  for (const r of layout.rooms) places.push(rectPlace('room', `the ${roomPhrase(r.name)}`, r, 1.6, true))
```
4. `src/insight/analyze.ts`. Find:
```ts
rectDist(r, site.drinks.x, site.drinks.y) === 0)?.name.toLowerCase() ?? null) : null
```
Replace with:
```ts
rectDist(r, site.drinks.x, site.drinks.y) === 0)?.name ?? null) : null
```
5. `src/insight/analyze.ts`. Find:
```ts
  return { places, sideGate: gates.length > 0, front: !!front, barInside: inHouse, barRoom, gates, streetY }
```
Replace with:
```ts
  return { places, sideGate: gates.length > 0, front: !!front, barInside: inHouse, barRoom: barRoom === null ? null : roomPhrase(barRoom), gates, streetY }
```
6. `src/insight/analyze.ts`. Find:
```ts
    if (r) c.foodRooms.push(`the ${r.name.toLowerCase()}`)
```
Replace with:
```ts
    if (r) c.foodRooms.push(`the ${roomPhrase(r.name)}`)
```
7. `src/insight/analyze.ts`. Find:
```ts
  const name = best.name.toLowerCase()
```
Replace with:
```ts
  const name = roomPhrase(best.name)
```
8. `src/sim/world.ts`. Find:
```ts
import { alongWall, courtsOf, gatesOf, pointInRoom, roomCenter, zoneName } from '../layout/derive'
```
Replace with:
```ts
import { alongWall, courtsOf, gatesOf, pointInRoom, roomCenter, roomPhrase, zoneName } from '../layout/derive'
```
9. `src/sim/world.ts`. Find:
```ts
  const roomLabel = layout.rooms.map((r) => labelOf(`in the ${r.name.toLowerCase()}`))
```
Replace with:
```ts
  const roomLabel = layout.rooms.map((r) => labelOf(`in the ${roomPhrase(r.name)}`))
```
10. `src/ui/guestStory.ts`. Find:
```ts
import { roomAt } from '../layout/derive'
```
Replace with:
```ts
import { roomAt, roomPhrase } from '../layout/derive'
```
11. `src/ui/guestStory.ts`. Find:
```ts
  if (room) return `in the ${room.name.toLowerCase()}`
```
Replace with:
```ts
  if (room) return `in the ${roomPhrase(room.name)}`
```
- **Check:** `npm run check` passes, and `grep -n "name.toLowerCase()" src/insight/analyze.ts src/sim/world.ts src/ui/guestStory.ts` prints nothing. Then `node scripts/shots.mjs --only after` (re-shoots the saved after), then the replay shot: `node scripts/shots.mjs --tag beat --url "/?stage=plan" --click insight-toggle --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --click insight-action-pathlights --eval "new Promise((r) => setTimeout(r, 6000))" --focus insight-sentence --note "the replay's verdict names the dining room"`, then the same-seed check: `node scripts/shots.mjs --tag seed --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(200)" --eval "new Promise((r) => setTimeout(r, 3000))" --eval "(() => { const s = __toyStore.getState().party.summary; const d = document.createElement('pre'); d.textContent = JSON.stringify({ minute: Math.round(s.minute), total: s.total, served: s.served, fed: s.fed, talking: s.talking, circles: s.circles, metNew: s.metNew, scares: s.scares, gripes: s.gripes }); d.style.cssText = 'position:fixed;left:140px;top:150px;z-index:99;background:#1c0f1a;color:#ffe3cf;font:14px monospace;padding:8px;max-width:900px;white-space:pre-wrap'; document.body.append(d) })()" --same --note "the same seed replays the same night: the numbers match"`. Open `docs/local/evidence/room-phrase/compare.png` and check:
  - after: the Flow pill reads "The dining room backs up around 10 pm; light the side path so guests go round." (before: "The dining backs up …").
  - after: the count line under it ("N guests stuck here by 10:0x pm · illustrative") and the "+ Path lights · replay the night" button are unchanged.
  - In `compare-beat.png`, after side: the verdict reads "With path lights, fewer guests get stuck at the dining room." (before: "… at the dining.").
  - In `compare-seed.png` (`--same`): the strip of numbers is character for character the same on both sides (a label change never changes the night).
  - unchanged: the house, the heatmap, the timeline and every other pill.
- **Watch out:**
  - If the worktree boots a sample instead of the owner's house (no `VITE_CONVEX_URL` in `.env.local`), the sentence at minute 120 may name another place. Then pick the sample with a bare "Dining" room (`__toyStore.getState().setLayout('longhouse')` as the first `--eval`, Long Bungalow) and find a minute where Flow names it; say which minute you used in the report.
  - Step 4 and step 5 go together: `barRoom` keeps the room's raw name until the return, where it gets the phrase. Line 324 builds `the ${c.barRoom}` and compares it with the place names from step 3; both now say "the dining room".
  - `roomPhrase` lower-cases the whole name, as the code did before, so "Hall & stairs" stays "hall & stairs".
  - The change in `src/sim/world.ts` is a label made once per world. Add nothing to `step()`.
  - "Living room", "Family room" and "Kitchen" do not change: only a name that is exactly one of the bare words gets "room".
- **Do not touch:** `src/ui/BuildRail.tsx` and `src/ui/PlacePanel.tsx` (they also lower-case room names; another session owns them), `src/layout/samples.ts`, `src/layout/types.ts`, anything under `convex/` (the room names themselves stay as the host or the plan reader wrote them).
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; `zoneName` is no longer in `src/layout/derive.ts`; or the seed shot's numbers differ between before and after.
- **Done when:** with Flow on at 10 pm the pill and the replay verdict say "the dining room", and the same seed replays the same numbers.
- **Report:** row id `room-phrase`; lane `lane/room-phrase`; commit hash; evidence `docs/local/evidence/room-phrase/` (compare.png, compare-beat.png, compare-seed.png); not verified: the party feed's "just met … in the dining room" post and the guest card's "in the dining room" (same helper; they show only when a guest happens to meet someone there).
