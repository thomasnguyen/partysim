# lens-insight-clear: the Flow sentence steps out from under the lens pill
- **Why:** with Flow on, the lens pill (Flow, Talk, Dance, Lines, Loud, Food) fans out from the Flow tile across the left of the screen, and the Flow sentence is pinned over its place in the house. When the camera frames that place behind the lens pill, the pill covers the sentence: at last call (about 1:30 am) the camera leans into the back lawn and the second food table's replay ("With a second food table, more plates go out this night. plates served by 1:25 am 103 → 113") is cut in half under it, at 1440x900 and at 1280x800. The lens pill writes its box where the scene's tag placement can read it (as the Looks tray does with `cover`), and the Flow sentence steps out to the right of it while they would overlap, its pin hidden as it is when held off its point.
- **Size:** M · **After:** none · **Overlaps lane:** `scare-tag-rail` (ready) inserts lines after `const pad = 12` in `src/ui/AnchorFrame.tsx` and edits `interface Anchor` in `src/ui/anchorBridge.ts`; `yard-tags-stack` (ready) replaces the stacking block (lines 71-91); `event-tag-food-clear` (ready, after yard-tags-stack) edits `anchorBridge.ts` lines 20-21 and 28 and the stacking block. This brief edits `AnchorFrame.tsx` line 8 and lines 64-65 and adds one line after `anchorBridge.ts` line 24. A test merge with all three applied first was clean and `npm run check` passed.
- **Seen on 2026-11-13 (main 40f4c79):** the house the app boots with, seed 1031, `/?stage=plan`: `insight-toggle`, `seekParty(320)`, `insight-action-add-food`, then about 13 s of play into last call's close-up. 1440x900: `lens-pill` at x 131-551, y 427-507; `insight-sentence` at x 420-720, y 442-597, its left 130 px and first two lines under the lens pill. 1280x800: `lens-pill` x 127-547, y 348-428; `insight-sentence` x 357-657, y 376-530.
- **Read first:**
  - `src/ui/anchorBridge.ts` lines 23-24: `export const cover = new Float32Array(4)`, the open Looks tray's box that `src/ui/LooksTray.tsx` lines 68-88 writes (from layout offsets, not `getBoundingClientRect`, which would catch the tray part way through its `trayin` scale) and clears on close. This brief copies that pattern for the lens pill. Line 30: `insightAnchor`, the Flow sentence's anchor (`flip` with `stay: true`: it never hangs below its point).
  - `src/ui/AnchorFrame.tsx` line 8, the import: `import { anchors, cover } from './anchorBridge'`; lines 46-67, the `a.flip` band code. For the Flow sentence `py` is its foot: the tag (`pill`, the `.insight-tag` with its 58 px stem) spans `py - pill.offsetHeight` to `py`, and `px` is its centre. Lines 64-66:
    ```ts
            // held off its point: the tether would point at nothing, so the element can drop it
            const held = Math.abs(py - want) > 1
            if ((el.dataset.held === '1') !== held) el.dataset.held = held ? '1' : ''
    ```
    `GAP = 6` is line 14. `src/ui/yardtag.css` line 7 (read only): `.insight-anchor[data-held='1'] .insight-tag__pin { visibility: hidden; }`, so a held Flow sentence drops its stem and pin by itself.
  - `src/ui/LensPill.tsx` line 2 (`import { useEffect } from 'react'`), line 6 (`import { LensGlyph } from './icons'`), line 41 (`const on = LENSES.findIndex((l) => l.id === lens)`), line 46 (`if (tucked) return null`: the pill hides while a rail tray or Jack is open) and line 48, the pill's root `<div className="lens" data-testid="lens-pill" …>`. `src/ui/lens.css` line 4: `.lens` is `position: absolute` inside the rail, so its offsets are from the rail.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click insight-toggle --eval "__toyStore.getState().seekParty(320)" --eval "new Promise((r) => setTimeout(r, 3000))" --click insight-action-add-food --eval "new Promise((r) => setTimeout(r, 10000))" --eval "__toyStore.getState().pauseParty()" --focus insight-sentence --note "the Flow sentence stands clear of the lens pill" --only before`
- **Steps:**
1. `src/ui/anchorBridge.ts`. Find:
```ts
export const cover = new Float32Array(4)
```
Replace with:
```ts
export const cover = new Float32Array(4)
/** the Flow lens pill's box in CSS px (left, top, right, bottom), written by LensPill.tsx; all 0 while it is not shown */
export const lensBox = new Float32Array(4)
```
2. `src/ui/LensPill.tsx`. Find:
```tsx
import { useEffect } from 'react'
```
Replace with:
```tsx
import { useEffect, useLayoutEffect, useRef } from 'react'
```
3. `src/ui/LensPill.tsx`. Find:
```tsx
import { LensGlyph } from './icons'
```
Replace with:
```tsx
import { LensGlyph } from './icons'
import { lensBox } from './anchorBridge'
```
4. `src/ui/LensPill.tsx`. Find:
```tsx
  const on = LENSES.findIndex((l) => l.id === lens)
```
Replace with:
```tsx
  // the pill's box for AnchorFrame, so the Flow sentence never stands under it. Read from the layout offsets, not
  // getBoundingClientRect, which would catch the pill part way through its trayin scale (as LooksTray.tsx does)
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const host = el.offsetParent?.getBoundingClientRect()
      if (!host) return
      lensBox[0] = host.left + el.offsetLeft
      lensBox[1] = host.top + el.offsetTop
      lensBox[2] = lensBox[0] + el.offsetWidth
      lensBox[3] = lensBox[1] + el.offsetHeight
    }
    measure()
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('resize', measure)
      lensBox.fill(0)
    }
  }, [tucked])

  const on = LENSES.findIndex((l) => l.id === lens)
```
5. `src/ui/LensPill.tsx`. Find:
```tsx
    <div className="lens" data-testid="lens-pill" style
```
Replace with:
```tsx
    <div ref={ref} className="lens" data-testid="lens-pill" style
```
6. `src/ui/AnchorFrame.tsx`. Find:
```ts
import { anchors, cover } from './anchorBridge'
```
Replace with:
```ts
import { anchors, cover, insightAnchor, lensBox } from './anchorBridge'
```
7. `src/ui/AnchorFrame.tsx`. Find:
```ts
        // held off its point: the tether would point at nothing, so the element can drop it
        const held = Math.abs(py - want) > 1
```
Replace with:
```ts
        // the Flow sentence never stands under the lens pill beside the Flow tile (LensPill.tsx writes its box): when they
        // would overlap it steps out to the right of the lens pill, off its point
        const w2 = pill.offsetWidth / 2
        const underLens = a === insightAnchor && lensBox[2] > lensBox[0] && px + w2 > lensBox[0] && px - w2 < lensBox[2] + GAP && py > lensBox[1] && py - pill.offsetHeight < lensBox[3]
        if (underLens) px = lensBox[2] + GAP + w2
        // held off its point: the tether would point at nothing, so the element can drop it
        const held = underLens || Math.abs(py - want) > 1
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs --only after` (re-shoots the saved after), then:
  - `node scripts/shots.mjs --tag small --size 1280x800 --url "/?stage=plan" --click insight-toggle --eval "__toyStore.getState().seekParty(320)" --eval "new Promise((r) => setTimeout(r, 3000))" --click insight-action-add-food --eval "new Promise((r) => setTimeout(r, 10000))" --eval "__toyStore.getState().pauseParty()" --focus insight-sentence --note "at 1280x800 too"`
  - `node scripts/shots.mjs --tag home --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(120)" --click insight-toggle --eval "new Promise((r) => setTimeout(r, 3000))" --same --note "away from the lens pill the Flow sentence stands where it did, on its pin"`

  Open `docs/local/evidence/lens-insight-clear/compare.png` and check:
  - before (1:36 am, last call's close-up on the back lawn): the lens pill covers the left of the replay pill; only "…cond food table, … go out this night." and "…y 1:25 am 103 → 113" show past its edge.
  - after: the whole replay pill stands just right of the lens pill with a small gap: "With a second food table, more plates go out this night." over "plates served by 1:25 am 103 → 113" and "Same seed, same minute · illustrative simulation", every word readable, no stem or pin under it.
  - In `compare-small.png` (1280x800), after side: the same, the pill's left edge right of the lens pill's right edge (dry run: lens to x 547, pill from x 553).
  - In `compare-home.png` (`--same`): at 10 pm "The dining room backs up around 10 pm; light the side path so guests go round." stands over the house on its stem and pin in the same place on both sides.
  - unchanged: the lens pill itself (its place, its six options, the caption), the Vibe pill, the party feed, the "Last call" tag and the timeline.
- **Watch out:**
  - The camera is moving into last call's close-up while the shot waits; if the after shot shows the camera still on the whole house, the pill is nowhere near the lens pill: make the second wait 12000 for both before and after (`--only before` again, then `--only after`) and say so in the report.
  - Once `drinks-line-fix` is on main, Flow at 1:20 am names the drinks line, so "click insight-action-add-food failed" shows in the log. The shot is still the right one: the plain sentence ("The drinks line runs long around 1:45 am; …") is pinned on the back lawn too and meets the lens pill in last call's close-up (checked with `drinks-line-fix`, `yard-tags-stack`, `scare-tag-rail` and `event-tag-food-clear` merged: it stood whole right of the lens pill). Check the same thing on it and say so in the report.
  - Only the Flow sentence (`insightAnchor`) steps aside. The yard captions, the room tag and the event tag are not changed by this brief.
  - `lensBox` is all 0 whenever the lens pill is not on screen (Flow off, a rail tray or Jack open: `tucked`), so the check `lensBox[2] > lensBox[0]` turns the rule off by itself. The effect re-runs on `tucked`, so the box is written again when the pill comes back.
  - The new lines in `AnchorFrame.tsx` run inside `useFrame`: they only read numbers and set `px`; no `new`, no array literal, no closure, no `setState`. `w2` is a plain number.
  - Do not rename `underLens` to `aside`: `scare-tag-rail` adds a `let aside` a few lines below in the same loop.
  - The pill moves by `transform` only (AnchorFrame already writes `translate`); no new animation. Reduced motion is unaffected.
  - If the Flow sentence steps aside with no overlap, or not far enough, compare `document.querySelector('[data-testid=lens-pill]').getBoundingClientRect()` (once its arrival has finished) with the dry run's box above; if they differ by more than a few pixels, stop and report both.
- **Do not touch:** `src/ui/BuildRail.tsx` (another session owns it), `src/ui/lens.css`, `src/ui/LooksTray.tsx` and the `cover` lines, the stacking block in `src/ui/AnchorFrame.tsx` (`yard-tags-stack` replaces it), `src/ui/InsightTag.tsx`, `src/ui/insight.css`, `src/ui/yardtag.css`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; `insightAnchor` no longer has `flip` with `stay: true` in `src/ui/anchorBridge.ts`; or the after shot still shows the lens pill over any part of `insight-sentence`.
- **Done when:** at last call's close-up the Flow sentence reads whole beside the lens pill at 1440x900 and 1280x800, and away from the lens pill it stands on its pin as before.
- **Report:** row id `lens-insight-clear`; lane `lane/lens-insight-clear`; commit hash; evidence `docs/local/evidence/lens-insight-clear/` (compare.png, compare-small.png, compare-home.png); not verified: a phone (the lens pill has its own phone layout and the Flow sentence a shorter stem there).
