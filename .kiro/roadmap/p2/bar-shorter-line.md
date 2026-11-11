# bar-shorter-line: a second drinks table really shortens the wait
- **Why:** the Music feature promises "a second bar shortens the line", but on the owner's house adding it makes the average drinks wait longer (about 2.7 → 8.1 min at minute 110, seed 1031). Two small bugs cause it; fix both. No tuning number changes.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Read first:**
  - `src/sim/world.ts`: the function that starts `const headForBar = (i: number) => {` (comment above it: "a guest off for a drink heads for the shorter line"). Today it counts only guests already standing in a line (`queues[b].length`). Guests choose from far away (often the street), so many pick the empty second table at once and its line ends up the longest.
  - `src/sim/world.ts`: `queueSlot` (an `Int8Array`, -1 while a guest is walking and not yet in a line), `purpose` and `PURPOSE.drinks`, `barIdx`, and `g.count`. All already exist in that scope.
  - `src/state/musicBeat.ts`: `export function addBar(): string | null {`. It places the table with yaw `0`, so the table's line runs toward the house; on the Corner Cottage sample the line's second place is a blocked cell and the first guest gets stuck.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --tag bar --focus bar-tag --note "A second drinks table: the bar wait gets shorter" --url "/?stage=plan" --eval "__toyStore.getState().seekParty(100)" --eval "new Promise(r=>setTimeout(r,10000))" --eval "__toyStore.getState().pauseParty()" --eval "__music.addBar()" --eval "new Promise(r=>setTimeout(r,12000))" --only before`
- **Steps:**
  1. `src/sim/world.ts`, inside `headForBar`. Find:
```ts
      for (let b = 0; b < barN; b++) {
        const n = queues[b].length
```
Replace with:
```ts
      for (let b = 0; b < barN; b++) {
        // a line is everyone in it plus everyone already walking to it, or every guest picks the empty table at once
        let n = queues[b].length
        for (let k = 0; k < g.count; k++) if (k !== i && purpose[k] === PURPOSE.drinks && barIdx[k] === b && queueSlot[k] < 0) n++
```
  2. `src/state/musicBeat.ts`, inside `addBar`. Find:
```ts
    id = useToy.getState().addYardProp('bar', x, y, 0)
```
Replace with:
```ts
    // turned to face the house, so its line runs back onto the open lawn, not into the house
    id = useToy.getState().addYardProp('bar', x, y, Math.PI)
```
  3. Nothing else. Do not change any number in `src/sim/tuning.ts`, any spot, or the wait caption.
- **Check:** `npm run check` passes. Then run `node scripts/shots.mjs --tag bar` (no other options; it reuses the saved screen) and open `docs/local/evidence/bar-shorter-line/compare-bar.png`:
  - After half: the bar tag (`bar-tag`, "average wait by ...") shows the wait going DOWN (for example "3 min → 2 min"), where the before half shows it going up.
  - After half: the second table stands on the back lawn with its line on the grass, not against a wall.
  - Unchanged: the rest of the night (house, guests, timeline) looks the same.
- **Watch out:**
  - The sim is pure and allocation-free inside `step()`: the new loop uses only existing typed arrays and plain numbers. Do not create arrays, objects or closures in it.
  - `n` changes from `const` to `let`. Keep `bestN` / `bestD` logic exactly as it is.
  - The tag only appears after `addBar()` replays the night; in the before half it may read "The drinks wait got longer this night." That is the bug this task fixes.
- **Do not touch:** `src/sim/tuning.ts`, `reslot`, the queue code below `headForBar`, any other yard prop, `src/scene/**`.
- **Stop and set the row to `blocked` if:** either "Find" snippet is not in the file even after `grep -n "queues\[b\].length" src/sim/world.ts` and `grep -n "addYardProp('bar'" src/state/musicBeat.ts`, or the after half still shows the wait going up.
- **Done when:** on `/?stage=plan` at minute 100, adding the second table with `__music.addBar()` makes the drinks-wait caption go down, and `npm run check` passes.
- **Report:**
  - row id: bar-shorter-line
  - lane: lane/bar-shorter-line
  - commit: <sha>
  - evidence: output of `ls docs/local/evidence/bar-shorter-line/`
  - not verified: <one line>
