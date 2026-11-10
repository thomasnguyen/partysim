# night-recap-1: a recap strip when the night is over
- **Why:** the night ends with a summary instead of an empty yard.
- **Size:** M · **After:** none · **Overlaps lane:** `src/ui/Hud.tsx` (4 lanes; one import and one element)
- **Read first:**
  - `src/ui/Hud.tsx`: `import { Timeline } from './Timeline'` (line 14) and, in the stage-2 branch, `<Vibe />` followed by `<Timeline />` (about lines 125-126). These sit directly inside `<div className={\`hud${editing ? ' editing' : ''}...`}>` (line 86).
  - `src/index.css` (read only): `.hud { position: fixed; inset: 0; pointer-events: none; z-index: 5; }` and `.hud > * { pointer-events: auto; }` (lines 110-111). `.hud` is the containing block for the strip's `position: absolute`, so `bottom:` is measured from the viewport's bottom edge.
  - `src/sim/types.ts` (read only): `export interface PartySummary {` (line 333). The fields used are `served`, `waited`, `danced`, `leftEarly`, `scares`. Also `PARTY_LENGTH_MIN` (360) and `PARTY_IDLE_MIN` (405).
  - `src/state/store.ts` (read only): `playing: true,` in `initialParty`, `restartParty: () =>` (it sets `playing: true` itself), and `seekParty: (minute) => {`, which clamps to `PARTY_IDLE_MIN`.
  - `src/scene/SimDriver.tsx` (read only): `if (world.minute >= PARTY_LENGTH_MIN && (world.guests.count === 0 || world.minute >= PARTY_IDLE_MIN)) {`. The night pauses itself only when the house is empty or at minute 405.
  - `src/ui/timeline.css` (read only): `.tl { ... bottom: calc(var(--pad) - 10px); ... }` and `.tl__track { position: relative; height: 62px; ...`.
  - `docs/FEATURES.md`: the "Vibe readout" section, its last line `- **Gotchas:** the state word waits 1.2 s before changing, so it lags the sim on purpose.`
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().seekParty(405)" --eval "new Promise((r) => setTimeout(r, 2000))" --eval "(() => { const s = __toyStore.getState().party.summary; throw new Error('SUMMARY served ' + s.served + ' waited ' + s.waited + ' danced ' + s.danced + ' leftEarly ' + s.leftEarly + ' scares ' + s.scares + ' playing ' + __toyStore.getState().party.playing) })()" --only before`
- **Steps:**
1. Create `src/ui/NightRecap.tsx` with exactly this content:
```tsx
// The strip over the timeline once the night is over: what the simulated party added up to, and Replay.
import { useToy } from '../state/store'
import { PARTY_LENGTH_MIN } from '../sim/types'
import './nightrecap.css'

/**
 * Shows only when the night has played to its end and stopped. The night's tallies are captions, never hero numbers,
 * and the strip says plainly that the simulation is illustrative.
 */
export function NightRecap() {
  const party = useToy((s) => s.party)
  const stage = useToy((s) => s.stage)
  const cinematic = useToy((s) => s.cinematic)
  const editing = useToy((s) => s.editing)
  const restart = useToy((s) => s.restartParty)

  const sum = party.summary
  if (party.playing || party.dragging || party.seeking || party.minute < PARTY_LENGTH_MIN || !sum || stage !== 'plan' || cinematic || editing) return null

  return (
    <div className="recap" data-testid="night-recap">
      <b className="recap__word" data-testid="recap-word">
        The night is over
      </b>
      <span className="recap__cap">{sum.served} drinks poured</span>
      {sum.served > 0 && <span className="recap__cap">about {Math.round(sum.waited / sum.served)} min in line each</span>}
      {sum.danced > 0 && <span className="recap__cap">{sum.danced} danced</span>}
      {sum.leftEarly > 0 && <span className="recap__cap">{sum.leftEarly} left early</span>}
      <span className="recap__cap">{sum.scares} scares</span>
      <span className="recap__note">Illustrative simulation, not a forecast</span>
      <button type="button" className="recap__replay" data-testid="recap-replay" onClick={restart}>
        Replay
      </button>
    </div>
  )
}
```
2. Create `src/ui/nightrecap.css` with exactly this content:
```css
/* The night recap: one glass strip over the timeline once the night has played out. Captions only, never hero numbers. */
.recap {
  position: absolute; left: 50%; bottom: 144px; transform: translateX(-50%);
  display: flex; align-items: center; gap: 14px; white-space: nowrap;
  padding: 10px 18px; border-radius: var(--r-pill);
  background: var(--glass); box-shadow: var(--glass-edge); backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur);
  animation: recap-in var(--dur-arrive) var(--ease-glide) both;
}
.recap__word { font-size: 15px; font-weight: 800; color: var(--peach); }
.recap__cap { font-size: 12.5px; font-weight: 700; color: var(--peach-dim); font-variant-numeric: tabular-nums; }
.recap__note { font-size: 11.5px; font-weight: 600; color: var(--peach-faint); }
.recap__replay {
  background: var(--chip); color: var(--peach); border: 0; border-radius: var(--r-pill); padding: 6px 12px;
  font: inherit; font-size: 13px; font-weight: 800; cursor: pointer; transition: transform var(--dur-quick) var(--ease-glide);
}
.recap__replay:active { transform: scale(.96); }
@keyframes recap-in { from { opacity: 0; transform: translate(-50%, 8px); } }
/* desktop first: the phone's bottom bar has no room for a strip this wide */
@media (max-width: 720px) { .recap { display: none; } }
@media (prefers-reduced-motion: reduce) { .recap { animation: none; } }
```
3. `src/ui/Hud.tsx`. Find:
```ts
import { Timeline } from './Timeline'
```
Replace with:
```ts
import { Timeline } from './Timeline'
import { NightRecap } from './NightRecap'
```
4. `src/ui/Hud.tsx`. Find:
```tsx
            <Vibe />
            <Timeline />
```
Replace with:
```tsx
            <Vibe />
            <NightRecap />
            <Timeline />
```
5. `docs/FEATURES.md`. Find:
```
- **Gotchas:** the state word waits 1.2 s before changing, so it lags the sim on purpose.
```
Replace with:
```
- **Gotchas:** the state word waits 1.2 s before changing, so it lags the sim on purpose.
- **Night recap:** once the night has played out and stopped (`seekParty(405)` gets there at once), `night-recap` sits over the timeline: `recap-word`, the night's tallies as captions, "Illustrative simulation, not a forecast", and `recap-replay` (restarts the night). Code: `ui/NightRecap.tsx`, `ui/nightrecap.css`. Hidden on a phone.
```
6. Place the strip. Run `node scripts/shots.mjs --only after --url "/?stage=plan" --eval "__toyStore.getState().seekParty(405)" --eval "new Promise((r) => setTimeout(r, 2000))" --eval "(() => { const r = document.querySelector('[data-measure=timeline-bar]').getBoundingClientRect(); throw new Error('BAR TOP ' + Math.round(innerHeight - r.top)) })()"`. Take the printed number N and set `bottom:` in `.recap` to N + 12 px. If N + 12 is already 144, change nothing.
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().seekParty(405)" --eval "new Promise((r) => setTimeout(r, 2000))" --eval "(() => { const s = __toyStore.getState().party.summary; throw new Error('SUMMARY served ' + s.served + ' waited ' + s.waited + ' danced ' + s.danced + ' leftEarly ' + s.leftEarly + ' scares ' + s.scares + ' playing ' + __toyStore.getState().party.playing) })()"` (this restores the default settings after step 6). Then the replay shot: `node scripts/shots.mjs --tag replay --url "/?stage=plan" --eval "__toyStore.getState().seekParty(405)" --eval "new Promise((r) => setTimeout(r, 2000))" --click recap-replay`. Open docs/local/evidence/night-recap-1/compare.png and check:
  - after: one glass pill sits about 12px above the timeline bar and does not cover it. It reads "The night is over", then captions, then "Illustrative simulation, not a forecast", then a "Replay" chip.
  - after: each caption number equals the printed SUMMARY line ("N drinks poured" = served, "about M min in line each" = round(waited / served), "N scares" = scares; "left early" and "danced" only when above 0).
  - after: no caption text is larger than the 15px heading and nothing is orange.
  - unchanged: the timeline, the Vibe pill and the plan thumb.
  - In `compare-replay.png`, after side: no strip, and the night is playing again from 8 pm.
- **Watch out:**
  - Correction: the night autoplays (`initialParty` has `playing: true`), so `seekParty(360)` leaves it playing and the strip would never show. `seekParty(405)` (`PARTY_IDLE_MIN`) makes `SimDriver` pause the night on the next frame, which is the real end of the night. The printed SUMMARY line must say `playing false`.
  - Correction: Replay calls only `restartParty`, which already sets `playing: true`. Do not also call `playParty`. The strip also hides while `party.seeking`, because `seekParty` sets `minute` to the target before the seek has finished.
  - Placement (checked for this version): `<NightRecap />` renders as a direct child of the `.hud` div, which is `position: fixed; inset: 0` in `src/index.css`. So `.recap`'s `position: absolute` and `bottom:` are measured from the viewport bottom, the same edge step 6 measures from. Do not wrap `<NightRecap />` in another element. `.hud > *` gives it `pointer-events: auto`, so Replay is clickable.
  - `<NightRecap />` goes before `<Timeline />` so the timeline's popovers (run of show, tally) paint over the strip and not under it. Give `.recap` no z-index. The keyframe name `recap-in` is unused today (`grep -rn "recap-in" src` returns nothing); if that grep finds a match before you add the file, rename yours to `night-recap-in` in both places.
  - Hooks first: every `useToy` call comes before the `return null`, as written.
- **Do not touch:** `src/sim/types.ts`, `src/scene/SimDriver.tsx`, `src/ui/Vibe.tsx`, `src/state/store.ts`, `src/index.css`; no scrim, no modal, no number larger than 12.5px.
- **Stop and set the row to `blocked` if:** `<Timeline />` or the `Timeline` import is not in `src/ui/Hud.tsx`; a summary field above is missing from `PartySummary`; or the printed SUMMARY line says `playing true` after the 2 s wait.
- **Done when:** after seeking to the end, `night-recap` shows "The night is over", three or more captions equal to the summary numbers, and "Illustrative simulation, not a forecast"; `recap-replay` restarts the night and the strip goes.
- **Report:** row id `night-recap-1`; lane `lane/night-recap-1`; commit hash; evidence `docs/local/evidence/night-recap-1/` (compare.png, compare-replay.png); the SUMMARY line and the final `bottom` value; not verified: the natural end at 1x (house empties before 405), the phone (strip hidden there).
