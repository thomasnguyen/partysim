# try-after-beat: on a phone "Try one" waits until the fix's result card has gone
- **Why:** on a first visit on a phone, tapping the fix ("Set out a second drinks table") plays the decision beat and leaves its result card ("With a second drinks table, guests wait less for a drink. minutes per drink by 9:30 pm 20 → 7") standing low on the screen. About three seconds later the "Try one" card opens at the foot of the screen, in the same place, and the two overlap: the result card covers the "TRY ONE" heading, its close X and the top of the three chips. On the desktop they stand apart (the result card over the yard, Try one under the pitch), so only the phone needs to wait.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Seen on 2026-11-25 (main 39d1782):** `/?guide` at 390x844, wait for the snag (14 s), tap `insight-action-add-bar`, wait 16 s: `decision-beat` and `try-one` are both on screen and overlap. By 30 s the result card has gone and Try one stands alone.
- **Read first:**
  - `src/ui/TryOne.tsx` lines 46-53, the wait before the card shows:
    ```tsx
      // speak only once the visitor pauses: every press, scroll or key restarts the wait
      useEffect(() => {
        if (shown) return
        let t = window.setTimeout(() => setShown(true), IDLE_MS)
        const busy = () => {
          window.clearTimeout(t)
          t = window.setTimeout(() => setShown(true), IDLE_MS)
        }
    ```
    `IDLE_MS` is 2600 (line 17). The imports end at line 8 `import { cssVars } from './cssVars'`.
  - `src/ui/media.ts` (read only): `PHONE` is `'(max-width: 720px)'`; `matches(query)` reads a media query once.
  - `src/ui/InsightTag.tsx` line 129 (read only): the result card is `data-testid="decision-beat"`, in the DOM only while the beat stands.
  - `src/ui/guide.css` line 103 (read only): on a phone `.try` is fixed at the foot, `bottom: calc(var(--pad) + 172px)`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?guide" --phone --wait 14000 --click insight-action-add-bar --eval "new Promise((r) => setTimeout(r, 14000))" --focus decision-beat --note "while the fix's result card stands, the Try one card has not opened under it" --only before`
- **Steps:**
1. `src/ui/TryOne.tsx`. Find:
```tsx
import { cssVars } from './cssVars'
```
Replace with:
```tsx
import { cssVars } from './cssVars'
import { PHONE, matches } from './media'
```
2. `src/ui/TryOne.tsx`. Find:
```tsx
    if (shown) return
    let t = window.setTimeout(() => setShown(true), IDLE_MS)
    const busy = () => {
      window.clearTimeout(t)
      t = window.setTimeout(() => setShown(true), IDLE_MS)
    }
```
Replace with:
```tsx
    if (shown) return
    // on a phone the decision beat's card stands at the foot of the screen, where this card goes: wait until it has gone
    const show = () => {
      if (matches(PHONE) && document.querySelector('[data-testid="decision-beat"]')) t = window.setTimeout(show, IDLE_MS)
      else setShown(true)
    }
    let t = window.setTimeout(show, IDLE_MS)
    const busy = () => {
      window.clearTimeout(t)
      t = window.setTimeout(show, IDLE_MS)
    }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the saved before and after), then later: `node scripts/shots.mjs --tag later --url "/?guide" --phone --wait 14000 --click insight-action-add-bar --eval "new Promise((r) => setTimeout(r, 30000))" --focus try-one --note "once the result card has gone, Try one opens at the foot as before"`, then the desktop: `node scripts/shots.mjs --tag desk --url "/?guide" --wait 14000 --click insight-action-add-bar --eval "new Promise((r) => setTimeout(r, 14000))" --focus try-one --same --note "on the desktop Try one still opens beside the standing result card"`. Open the three compare pngs in `docs/local/evidence/try-after-beat/`:
  - after: the result card (20 → 7) stands alone; no "TRY ONE" card under or behind it. Before: the Try one card's heading and chips peek out from under the result card.
  - later: the result card has gone and the Try one card (Flip to day, Dress it up, Meet a guest) sits at the foot above the timeline, on both sides.
  - desk (`--same`): the desktop shows the Try one card under the pitch on the left and the result card on the right, as before.
- **Watch out:**
  - `show` uses `t` before the `let t` line in the source; that is fine because `show` only runs from a timer after `t` is set. Keep the order exactly as written (the hook rules and `npm run lint` pass with it).
  - Keep the `busy` listener as it is apart from calling `show`: a press still restarts the wait.
  - The desktop must not wait: the `matches(PHONE)` test is what keeps it unchanged.
  - The shots use `?guide`, which runs the first-visit guide even if this device has seen it.
- **Do not touch:** `src/ui/InsightTag.tsx`, `src/ui/Guide.tsx`, `src/ui/guide.css`, `IDLE_MS`.
- **Stop and set the row to `blocked` if:** the Find in step 2 does not match exactly once, or the before shot shows no result card (shots.mjs logs "click insight-action-add-bar failed": the boot's snag is no longer the drinks line).
- **Done when:** at 390x844 on `/?guide`, 14 s after the fix is tapped, the result card stands with no Try one card under it.
- **Report:** row id `try-after-beat`; lane `lane/try-after-beat`; commit hash; evidence `docs/local/evidence/try-after-beat/` (compare.png, compare-later.png, compare-desk.png); not verified: a real phone's timing (the beat card stood between 16 s and 30 s after the tap in headless Chrome).
