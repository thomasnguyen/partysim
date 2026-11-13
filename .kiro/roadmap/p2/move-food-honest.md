# move-food-honest: moving the food out replays to plates served, not guests where the table stood
- **Why:** when the food table stands indoors and Flow says "…; move the food out to the lawn", the tap replays the same night with the table on the lawn and counts guests held up within 2 m of the jam's spot. When the sentence is about the food ("Guests go hungry …", "The food line fills the dining room …"), that spot is the old table itself, so once the table has moved hardly anyone stands there and the verdict is "fewer guests get stuck at the food table" whatever the night did. Count plates served instead, as the second food table's replay already does (`food-fix-plates`, on main) and as the food table's own tag does (`src/state/musicBeat.ts`): the same honest number before and after, which can go up or down.
- **Size:** S · **After:** none · **Overlaps lane:** `drinks-line-fix` (ready) adds a fifth measure on other lines of `src/insight/store.ts` (its `add-bar` fix and the `measure` union); this brief adds no measure and changes only the `move-food` entry, so either order works.
- **Seen on 2026-11-13 (main 40f4c79):** the house the app boots with, seed 1031, the food dragged into the dining room and a second drinks table out (`__music.moveFood(null, 1.84, 2.34)` and `__music.addBar()` at minute 0), `seekParty(120)`, Flow on: `insight-sentence` reads "The food line fills the dining room around 10 pm; move the food out to the lawn."; `insight-action-move-food` gives "With the food on the lawn, fewer guests get stuck at the food table." over `decision-count` "stuck here by 10:00 pm 30 → 4". The same replay served 33 → 48 plates. Without the second drinks table the same drop shows at 9:45 to 11:15 pm (9 → 2, 33 → 6, 47 → 9).
- **Read first:**
  - `src/insight/store.ts` lines 60-74, the two food fixes:
    ```ts
      'move-food': {
        label: 'the food on the lawn',
        apply: () => {
          putFoodOnLawn()
          return true
        },
        measure: 'stuck',
      },
    ```
    and `'add-food'` under it, the model: `count: (w) => w.summary().fed, measure: 'fed'`. Line 155 is why the old count is rigged: with no `count`, the replay reads `stuckNear(b.x, b.y, STUCK_RADIUS)` at the cell frozen at the tap.
  - `src/insight/analyze.ts` line 420 (read only): `lastDebug.cell = { x: t.x, y: t.y }`, the food sentence puts its cell on the first food table.
  - `src/ui/InsightTag.tsx` lines 26-30 and 95 (read only): the `'fed'` verdicts ("With …, more plates go out this night.") and the gold or lavender rule already handle this measure. `src/state/cohost.ts` line 168 (read only) has Jack's `'fed'` line.
  - `docs/FEATURES.md` line 164, the Food table's States line, which quotes the old count ("stuck at the back door 46 → 19").
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(0)" --eval "__music.moveFood(null, 1.84, 2.34)" --eval "__music.addBar()" --eval "__toyStore.getState().restartParty()" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --click insight-toggle --eval "new Promise((r) => setTimeout(r, 3000))" --click insight-action-move-food --eval "new Promise((r) => setTimeout(r, 6000))" --focus insight-sentence --note "moving the food out counts plates served, not guests where the table stood" --only before`
- **Steps:**
1. `src/insight/store.ts`. Find:
```ts
      putFoodOnLawn()
      return true
    },
    measure: 'stuck',
```
Replace with:
```ts
      putFoodOnLawn()
      return true
    },
    // plates served from the start of the night to the minute: the jam's spot is where the table stood, so a count of
    // guests stuck there always drops once it moves, whatever the night did
    count: (w) => w.summary().fed,
    measure: 'fed',
```
2. `docs/FEATURES.md`. Find:
```md
and the tap replays the night like path lights do.
```
Replace with:
```md
and the tap replays the night like path lights do; both food fixes count plates served by the minute, before and after (guests stuck where the table stood always drop once it moves, so that count proved nothing).
```
3. `docs/FEATURES.md`. Find:
```md
move the food out to the lawn", stuck at the back door 46 → 19.
```
Replace with:
```md
move the food out to the lawn". The house the app boots with (seed 1031), the food dragged into its dining room (`__music.moveFood(null, 1.84, 2.34)`) and a second drinks table out (`__music.addBar()`), `seekParty(120)`: "The food line fills the dining room around 10 pm; move the food out to the lawn", plates served by 10:00 pm 33 → 48.
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs --only after` (re-shoots the saved after), then the same-seed check: `node scripts/shots.mjs --tag seed --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(0)" --eval "__music.moveFood(null, 1.84, 2.34)" --eval "__music.addBar()" --eval "__toyStore.getState().restartParty()" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --click insight-toggle --eval "new Promise((r) => setTimeout(r, 3000))" --click insight-action-move-food --eval "new Promise((r) => setTimeout(r, 6000))" --eval "(() => { const s = __toyStore.getState().party.summary; const d = document.createElement('pre'); d.textContent = JSON.stringify({ minute: Math.round(s.minute), total: s.total, served: s.served, fed: s.fed, eating: s.eating, foodLine: s.foodLine, talking: s.talking, metNew: s.metNew, scares: s.scares, gripes: s.gripes }); d.style.cssText = 'position:fixed;left:140px;top:150px;z-index:99;background:#1c0f1a;color:#ffe3cf;font:14px monospace;padding:8px;max-width:900px;white-space:pre-wrap'; document.body.append(d) })()" --same --note "the same seed replays the same night: the numbers match"`. Open `docs/local/evidence/move-food-honest/compare.png` and check:
  - before: "With the food on the lawn, fewer guests get stuck at the food table." over "stuck here by 10:00 pm 30 → 4".
  - after: "With the food on the lawn, more plates go out this night." over `decision-count` "plates served by 10:00 pm 33 → 48", the 48 in gold and the 33 struck through.
  - after: the note under it still reads "Same seed, same minute · illustrative simulation", and the pill stands where the before's did.
  - In `compare-seed.png` (`--same`): the strip of numbers is character for character the same on both sides (dry run: `{"minute":120,"total":80,"served":25,"fed":48,"eating":10,"foodLine":2,"talking":21,"metNew":54,"scares":9,…}`); only what the beat counts changed, never the night.
  - unchanged: the house, the food table standing on the back lawn in both, the "Second drinks table" caption, the Vibe pill, the party feed, the timeline.
- **Watch out:**
  - If the worktree boots a sample instead of the owner's house (no `VITE_CONVEX_URL` in `.env.local`), the dining room is elsewhere. Then add `__toyStore.getState().setLayout('longhouse')` as the first `--eval` and drag the food with `__music.moveFood(null, 12.54, 5.68)` instead (Long Bungalow's dining room, from FEATURES), use `seekParty(105)`, and say in the report which house and minute you used.
  - If the click on `insight-action-move-food` fails, Flow said something else at that minute: run `__insight.getState().analyze().sentence` at 90, 120 and 150 (same setup) and use a minute where it ends "move the food out to the lawn."
  - `moveFood` and `addBar` at minute 0 only place the table and the second drinks table (no replay below minute 20); `restartParty` then `pauseParty` rebuild the night with them before the seek. The second drinks table is there so the drinks line does not outrank the food: once `drinks-line-fix` is on main, Flow names the drinks line at every minute of this night without it (checked: with it, the same sentence and the same 33 → 48 show with `drinks-line-fix`, `yard-tags-stack`, `scare-tag-rail` and `event-tag-food-clear` merged).
  - Only `move-food` changes. `add-food` already counts plates; `pathlights`, `move-speaker` and `cozy-room` are untouched. When the jam the sentence names is a doorway (the back door, the hall), plates are still the honest measure of whether moving the food helped.
  - The count reads `w.summary()` in the replay's animation frame, as `add-food` and `move-speaker` already do: not a `useFrame` and not `step()`.
  - A replay can serve fewer plates (a lawn further from where guests stand); then the verdict reads "… served fewer plates this night." in lavender. That is the point: do not tune anything to make it gold.
- **Do not touch:** `src/insight/analyze.ts`, `src/ui/InsightTag.tsx`, `src/state/cohost.ts`, `src/state/musicBeat.ts`, `src/sim/**`, `src/ui/insight.css`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; `PartySummary` has no `fed`; `'fed'` is not a `Beat['measure']`; or the after shot still says "stuck here by" after the tap.
- **Done when:** the food-on-the-lawn replay reads "plates served by … N → M" with a verdict that matches the two numbers, and the same seed replays the same night.
- **Report:** row id `move-food-honest`; lane `lane/move-food-honest`; commit hash; evidence `docs/local/evidence/move-food-honest/` (compare.png, compare-seed.png); not verified: Jack's follow-up line after he runs the same fix (it uses the existing `'fed'` case).
