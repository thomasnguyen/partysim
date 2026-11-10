# night-speed: a 1x / 4x / 8x chip beside Play
- **Why:** a viewer can watch the whole party in under a minute instead of six.
- **Size:** M · **After:** none · **Overlaps lane:** `src/scene/SimDriver.tsx` (8 lanes; four changed lines and one import only)
- **Read first:**
  - `src/scene/SimDriver.tsx`: the import `import { useToy } from '../state/store'` (line 7). The live branch starts with `const live = s.party.playing && !s.party.dragging && s.phase === 'live' && !s.cinematic && !s.editing` (about line 94). `STEP_DT` is `1 / 30` (`src/sim/types.ts`).
  - `src/ui/Timeline.tsx`: the store hooks at the top of `Timeline()` (`const setFollow = useToy((s) => s.setFollow)`, about line 41), and the `<div className="tl__side">` holding `data-testid="party-restart"` (about line 174).
  - `src/ui/timeline.css`: `.tl__ico.open { ... }` (line 49). Also note `.tl__side .tl__ico:active { transform: scale(.9) rotate(-20deg); }` (line 48) and `@media (max-width: 900px) { .tl__side { display: none; } }` (line 365).
  - `src/state/inspect.ts`: a small zustand store to copy the shape from.
  - `ARCHITECTURE.md`: the Stores table, last row `| \`useInspect\` | ...`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click party-speed --click party-speed --eval "(async () => { const a = __toyStore.getState().party.minute; await new Promise((r) => setTimeout(r, 5000)); throw new Error('SPEED ' + Math.round(__toyStore.getState().party.minute - a) + ' party minutes in 5 s') })()" --only before` (the two clicks fail on main, which is expected. The eval prints "SPEED 5 party minutes in 5 s" or close to it as an "eval ... failed:" line. That line is the measurement, not an error.)
- **Steps:**
1. Create `src/state/playSpeed.ts` with exactly this content:
```ts
// How fast the host's night plays: 1x, 4x or 8x real time. scene/SimDriver.tsx reads it every frame.
import { create } from 'zustand'

type PlaySpeed = 1 | 4 | 8

interface PlaySpeedState {
  speed: PlaySpeed
  /** 1x -> 4x -> 8x -> 1x */
  cycle: () => void
}

const NEXT: Record<PlaySpeed, PlaySpeed> = { 1: 4, 4: 8, 8: 1 }

/** past the 6 steps 1x allows, a frame stops stepping once it has spent this many ms, so 4x and 8x never hitch */
export const FAST_STEP_BUDGET_MS = 8

export const usePlaySpeed = create<PlaySpeedState>((set) => ({
  speed: 1,
  cycle: () => set((s) => ({ speed: NEXT[s.speed] })),
}))
```
2. `src/scene/SimDriver.tsx`. Find:
```ts
import { useToy } from '../state/store'
```
Replace with:
```ts
import { useToy } from '../state/store'
import { FAST_STEP_BUDGET_MS, usePlaySpeed } from '../state/playSpeed'
```
3. `src/scene/SimDriver.tsx`. Find:
```ts
    if (live) {
      acc.current += Math.min(dt, 0.2)
      let steps = 0
      const t0 = performance.now()
      while (acc.current >= STEP_DT && steps < 6) {
```
Replace with:
```ts
    if (live) {
      const speed = usePlaySpeed.getState().speed
      acc.current += Math.min(dt, 0.2) * speed
      let steps = 0
      const t0 = performance.now()
      // the first 6 steps run as at 1x; past them (4x and 8x only) the frame stops once it has spent its budget
      while (acc.current >= STEP_DT && steps < 6 * speed && (steps < 6 || performance.now() - t0 < FAST_STEP_BUDGET_MS)) {
```
4. `src/scene/SimDriver.tsx`. Find:
```ts
      if (steps === 6) acc.current = 0
```
Replace with:
```ts
      if (steps === 6 * speed || acc.current >= STEP_DT) acc.current = 0
```
Leave `simFrame.clock += dt` and the seek branch exactly as they are.
5. `src/ui/Timeline.tsx`. Find:
```ts
import { useToy } from '../state/store'
import { MAX_GUESTS, PARTY_LENGTH_MIN } from '../sim/types'
```
Replace with:
```ts
import { useToy } from '../state/store'
import { usePlaySpeed } from '../state/playSpeed'
import { MAX_GUESTS, PARTY_LENGTH_MIN } from '../sim/types'
```
6. `src/ui/Timeline.tsx`. Find:
```ts
  const setFollow = useToy((s) => s.setFollow)
```
Replace with:
```ts
  const setFollow = useToy((s) => s.setFollow)
  const speed = usePlaySpeed((s) => s.speed)
  const cycle = usePlaySpeed((s) => s.cycle)
```
7. `src/ui/Timeline.tsx`. Find:
```tsx
        <div className="tl__side">
          <button className="tl__ico" onClick={restart} data-testid="party-restart" title={`Restart at ${formatClock(party.startMin)}, same guests`} aria-label="Restart the night">
            <Restart />
          </button>
        </div>
```
Replace with:
```tsx
        <div className="tl__side">
          <button className="tl__ico" onClick={restart} data-testid="party-restart" title={`Restart at ${formatClock(party.startMin)}, same guests`} aria-label="Restart the night">
            <Restart />
          </button>
          <button className={`tl__ico tl__speed${speed > 1 ? ' on' : ''}`} onClick={cycle} data-testid="party-speed" aria-label="Night speed" title="How fast the night plays: 1x, 4x, 8x">
            {speed}x
          </button>
        </div>
```
8. `src/ui/timeline.css`. Find:
```css
.tl__ico.open { background: rgba(255, 227, 207, .14); color: var(--peach); box-shadow: inset 0 0 0 1.5px rgba(255, 227, 207, .35); }
```
Replace with:
```css
.tl__ico.open { background: rgba(255, 227, 207, .14); color: var(--peach); box-shadow: inset 0 0 0 1.5px rgba(255, 227, 207, .35); }
/* the night's speed: a word, not a glyph; gold while faster than real time (a live state), never a fill */
.tl__speed { font-size: 12.5px; font-weight: 800; font-variant-numeric: tabular-nums; }
.tl__speed.on { color: var(--sun); }
.tl__side .tl__speed:active { transform: scale(.9); }
```
9. `ARCHITECTURE.md`. Find:
```
| `useInspect` | `state/inspect.ts` | the guest whose card is open (by stable id), the guest under the pointer, the lens |
```
Replace with:
```
| `useInspect` | `state/inspect.ts` | the guest whose card is open (by stable id), the guest under the pointer, the lens |
| `usePlaySpeed` | `state/playSpeed.ts` | how fast the host's night plays (1x, 4x, 8x); `scene/SimDriver.tsx` scales its step budget by it, capped at `FAST_STEP_BUDGET_MS` a frame past 6 steps |
```
10. `docs/FEATURES.md`, Timeline section. Find:
```
`party-restart` (same seed; hidden on a phone), `party-reseed`
```
Replace with:
```
`party-restart` (same seed; hidden on a phone), `party-speed` (reads 1x, 4x or 8x; each click goes to the next; hidden below 900 px wide), `party-reseed`
```
- **Check:** `npm run check` passes. Then run `node scripts/shots.mjs`. It reuses the saved steps and prints the after's "SPEED N party minutes in 5 s" line, which should be about 40 (somewhat less if the shots browser hits the frame budget; report the number). Then run the perf shot: `node scripts/shots.mjs --tag perf --url "/?stage=plan&perf" --click party-speed --click party-speed --eval "new Promise((r) => setTimeout(r, 4000))" --eval "(() => { throw new Error('PERF ' + JSON.stringify(window.__perf)) })()"`. Copy the printed after-side PERF line into your report. Open docs/local/evidence/night-speed/compare.png and check:
  - after: a chip reading "8x" in gold sits right of the restart arrow, in the bar's left group.
  - after: the play button still shows Pause (the night is playing).
  - after: the timeline clock bubble is further along than in the before, because the after spent its 5 s wait at 8x.
  - unchanged: the rail, pins, caption row and the other bar icons sit where they were.
  - Also open `compare-perf.png`: the `perf` chip is visible on the after side.
- **Watch out:**
  - Correction: the night already plays when `/?stage=plan` loads (`initialParty` sets `playing: true`). The old brief's "click `party-toggle` first" would pause it. Do not click `party-toggle`.
  - Correction (new in this version): at 8x a slow frame (dt clamped to 0.2 s) could ask for up to 48 steps in one frame. Steps 3-4 cap anything past 6 steps at `FAST_STEP_BUDGET_MS` (8 ms) of wall time and drop the leftover backlog (`acc.current >= STEP_DT` → 0). At 1x the loop and the reset behave exactly as before, because the time test only runs once `steps >= 6`. Keep both parts of the condition as written.
  - Correction: putting the button inside `.tl__side` hides it on the phone and on narrow desktops through the existing `@media (max-width: 900px) { .tl__side { display: none; } }`, so no new phone CSS is needed. Without the new `.tl__side .tl__speed:active` rule, the chip would spin on press because of the restart rule `rotate(-20deg)`.
  - The `.tl__speed` rules must come after `.tl__ico:hover` in the file, or hover would turn the gold "8x" peach. Step 8 places them correctly. Inside `useFrame` read the speed with `usePlaySpeed.getState()`, never with the hook. Add no `new`, array or closure there.
  - The SPEED and PERF lines appear as "eval ... failed: ... Error: ...". That is how the number gets printed. It is not a broken step.
- **Do not touch:** `src/trailer/TrailerSim.tsx`, `src/state/store.ts`, `src/sim/*`; any other line of `src/scene/SimDriver.tsx` (including `simFrame.clock += dt` and the seek branch); the `party-toggle` button.
- **Stop and set the row to `blocked` if:** the `if (live) {` block in `SimDriver.tsx` or the `tl__side` block in `Timeline.tsx` does not match the snippets above even after `grep -n "steps < 6" src/scene/SimDriver.tsx`; or `npm run check` fails because of a file this brief does not list.
- **Done when:** with `party-speed` on "8x" and the night playing, 5 real seconds move the clock about 40 party minutes (the after's SPEED line), and the chip shows at 1440x900.
- **Report:** row id `night-speed`; lane `lane/night-speed`; commit hash; evidence `docs/local/evidence/night-speed/` (compare.png, compare-perf.png); the before and after SPEED lines and the after PERF line; not verified: frame cost on a real GPU (the shots browser may be software-rendered), how often the 8 ms cap triggers, phone layout.
