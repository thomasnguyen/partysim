# Design: decision beat

## The take

1. Flow on, a sample house at 9:15 pm. Over the back door: "The back door is the bottleneck around 9 pm; light a path
   round the side of the house." and the caption "22 guests stuck here by 9:15 pm · illustrative", with the chip
   "+ Path lights · replay the night".
2. Tap. The lights go down the side lawn, the night drops back to 8 pm and fast-forwards to 9:15 pm in 2.6 s. The
   pill says "Replaying the same night with path lights…" and "stuck here by 9:15 pm 22 → 0", the right number
   ticking up as guests get stuck.
3. At 9:15 pm: "With path lights, fewer guests get stuck at the back door." and "22 → 4" (gold), caption "Same seed,
   same minute · illustrative simulation". Guests now walk the lit side path.

Measured with seed 1031: Corner Cottage 22 → 4 at 9:15 pm, Long Bungalow 27 → 21 at 9:45 pm, the default house
11 → 6 at 10:45 pm. Long Bungalow at 8:45 pm goes 13 → 17; the beat then says path lights made it worse.

## Where the count comes from

`insight/field.ts` already turns guest motion into per-cell fields. It gains:

- `stuck: Uint32Array(cells * 2)`: a 64-bit set of guest ids per cell, set when a guest has been held up
  (`STUCK_SPEED`, arriving/walking/queuing) for `STUCK_MIN` = 1 party minute in one go.
- `heldFor: Float32Array(64)`: each id's current held-up run.
- `stuckNear(x, y, r)`: OR the sets of the cells within `r`, popcount. Distinct guests, no allocation.

Ids are stable spawn ids and stay under `MAX_GUESTS` = 50, so 64 bits are exact.

`analyze()` adds `stuck = stuckNear(cell, STUCK_RADIUS)` to its result when it names a place; `EVEN.stuck = 0`.

## Why seeks now feed the field

`accumulate()` skipped any frame where sim time jumped more than 0.25 s, so a seek (up to 900 steps a frame) left the
field empty and the insight said nothing at 10 pm. `scene/SimDriver.tsx` now calls `accumulate(world)` after every
`world.step()`, live and seeking (a two-line change outside the insight folder). `Heatmap.tsx`'s per-frame call then
sees dt = 0 and adds nothing; it still feeds the field during the trailer, which steps the world itself. Cost: 50
guests per step, well under the sim's own step.

## The beat (`insight/store.ts`)

- `FIXES`: action id → `{ label, apply }`. Only `pathlights` (`addYardProp` at `action.spot`), because the sim
  reacts to nothing else yet. `fixOf(action)` decides whether the tag shows a chip.
- `fix()`: reads `world.minute` and `stuckNear(lastDebug.cell)` (before), applies the fix, `restartParty()` (same
  seed, generation + 1), pauses, stores `beat = { place, x, y, minute, fix, before, after: 0, done: false, generation }`
  and starts `replay()`.
- `replay()`: one `requestAnimationFrame` loop that calls `seekParty(minute * easeInOut(t))` over `REPLAY_MS`, reads
  `stuckNear` at the recorded spot each frame (only once the field belongs to the new world), and marks `done` when the
  last seek has ended at the minute. It plays on if the night was playing at the tap.

## The tag (`ui/InsightTag.tsx`, `ui/insight.css`)

- Normal: sentence, count caption (`data-testid="insight-count"`), chip when `fixOf(action)`.
- Beat (`data-testid="decision-beat"`, `data-done`): pinned at the recorded spot; the verdict line, the count row
  (`data-testid="decision-count"`), the illustrative caption. It shows while `beat.generation` matches the party, and
  once done only while not seeking and within 20 minutes after the beat's minute.
- Type: captions 12 px / 600 in `--peach-dim`, the count row 12.5 px with 13 px numbers, tabular. Gold (`--sun`) for
  fewer stuck, lavender (`--moon`) otherwise. The after number ticks with a 160 ms glide and lands with a pop; no
  animation under reduced motion.

## Not built

Advice the sim does not model ("greet guests on the lawn", "move the bar to the patio", "open the front door") keeps
its sentence and count but gets no chip: a replay could not change the number honestly.
