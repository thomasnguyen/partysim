# looks-tray-tags: place tags under the open Looks tray hide instead of peeking out
- **Why:** with the Looks tray open, the tray cuts a place tag in half: on the boot house only "oom $20" of "Living room $20" shows at the tray's right edge. A clipped pill reads as broken on the screen where the host picks a look.
- **Size:** M · **After:** none · **Overlaps lane:** none
- **The fix, and why this one:** the tray already sits over the tags (`.tray.tray--looks { z-index: 8; }`, `src/ui/rail.css` line 126), so raising it changes nothing; the tray is 556 px wide over the house, so moving it only moves the clip. The smallest honest fix is: a place tag whose pill would stand under the open Looks tray is hidden whole (the same `opacity: 0` AnchorFrame already uses for a hidden anchor), and comes back when the tray closes. The tray writes its box into the anchor bridge; `AnchorFrame` tests each place tag's pill against it once per frame with no allocation.
- **Read first:**
  - `src/ui/anchorBridge.ts` lines 8-20, the `Anchor` interface; its last field is line 19: `flip?: { top: number; bottom: number; height: number; lift: number; stay?: boolean }`, then `}` on line 20.
  - `src/ui/AnchorFrame.tsx` line 8: `import { anchors } from './anchorBridge'`; line 68 computes `half` (half the pill's width) and line 70 clamps `px`; lines 92-93 end the loop body:
    ```ts
          el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`
          el.style.opacity = '1'
    ```
    This runs inside `useFrame`: no `new`, array literals or closures may be added there.
  - `src/ui/PlaceTags.tsx` line 18: `if (!a) anchors.set(id, (a = { el: null, point: null, height: 1.15 }))` (the place tags' anchors).
  - `src/ui/tags.css` lines 9-10 (read only): `.tag` is `transform: translate(-50%, calc(-100% - var(--tag-lift)))` with `--tag-lift: 12px`, so a pill stands 12 px above its anchor point, centred on it.
  - `src/ui/LooksTray.tsx` line 2 `import { useMemo } from 'react'`, line 13 `import { Check } from './icons'`, line 67 `const budget = useToy((s) => s.budget)`, line 74 `<div className="looks" data-testid="looks-tray">`. It is mounted inside `<div className="tray tray--looks" data-testid="tray-looks">` (`src/ui/BuildRail.tsx` lines 292-295), so its `parentElement` is the tray.
  - `src/ui/place.css` line 84: `.tag-anchor.tag-anchor--place { z-index: -1; }`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click rail-looks --note "no place tag is cut by the Looks tray's edge" --only before`
- **Steps:**
1. `src/ui/anchorBridge.ts`. Find:
```ts
  flip?: { top: number; bottom: number; height: number; lift: number; stay?: boolean }
}
```
Replace with:
```ts
  flip?: { top: number; bottom: number; height: number; lift: number; stay?: boolean }
  /** hidden while its pill would stand under `cover` (the open Looks tray), instead of peeking out half covered at its edge */
  under?: boolean
}
/** the open Looks tray's box in CSS px (left, top, right, bottom), written by LooksTray.tsx; all 0 while the tray is shut */
export const cover = new Float32Array(4)
```
2. `src/ui/PlaceTags.tsx`. Find:
```ts
  if (!a) anchors.set(id, (a = { el: null, point: null, height: 1.15 }))
```
Replace with:
```ts
  if (!a) anchors.set(id, (a = { el: null, point: null, height: 1.15, under: true }))
```
3. `src/ui/AnchorFrame.tsx`. Find:
```ts
import { anchors } from './anchorBridge'
```
Replace with:
```ts
import { anchors, cover } from './anchorBridge'
```
4. `src/ui/AnchorFrame.tsx`. Find:
```ts
      el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`
      el.style.opacity = '1'
```
Replace with:
```ts
      // a place tag under the open Looks tray hides rather than peek out from its edge; the pill stands 12 px (--tag-lift)
      // above its point
      const covered = a.under === true && pill !== null && cover[2] > cover[0] && px + half > cover[0] && px - half < cover[2] && py > cover[1] && py - 12 - pill.offsetHeight < cover[3]
      if ((el.dataset.covered === '1') !== covered) el.dataset.covered = covered ? '1' : ''
      el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`
      el.style.opacity = covered ? '0' : '1'
```
5. `src/ui/LooksTray.tsx`. Find:
```ts
import { useMemo } from 'react'
```
Replace with:
```ts
import { useLayoutEffect, useMemo, useRef } from 'react'
```
6. `src/ui/LooksTray.tsx`. Find:
```ts
import { Check } from './icons'
```
Replace with:
```ts
import { Check } from './icons'
import { cover } from './anchorBridge'
```
7. `src/ui/LooksTray.tsx`. Find:
```ts
  const budget = useToy((s) => s.budget)
  const totals = useMemo(() => {
```
Replace with:
```ts
  const budget = useToy((s) => s.budget)
  // the tray's box for AnchorFrame, so a place tag under it hides instead of peeking out at its edge. Read from the
  // layout offsets, not getBoundingClientRect, which would catch the tray part way through its trayin scale
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const tray = ref.current?.parentElement
    if (!tray) return
    const measure = () => {
      const host = tray.offsetParent?.getBoundingClientRect()
      if (!host) return
      cover[0] = host.left + tray.offsetLeft
      cover[1] = host.top + tray.offsetTop
      cover[2] = cover[0] + tray.offsetWidth
      cover[3] = cover[1] + tray.offsetHeight
    }
    measure()
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('resize', measure)
      cover.fill(0)
    }
  }, [])
  const totals = useMemo(() => {
```
8. `src/ui/LooksTray.tsx`. Find:
```tsx
    <div className="looks" data-testid="looks-tray">
```
Replace with:
```tsx
    <div className="looks" data-testid="looks-tray" ref={ref}>
```
9. `src/ui/place.css`. Find:
```css
.tag-anchor.tag-anchor--place { z-index: -1; }
```
Replace with:
```css
.tag-anchor.tag-anchor--place { z-index: -1; }
/* hidden under the open Looks tray (AnchorFrame.tsx sets data-covered): no tap reaches a tag nobody can see */
.tag-anchor--place[data-covered='1'] > * { pointer-events: none; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the return shot: `node scripts/shots.mjs --tag decor --url "/?stage=plan" --click rail-looks --click rail-decor --same --note "every place tag is back once the Looks tray closes"`. Open `docs/local/evidence/looks-tray-tags/compare.png` and check:
  - after: no place tag is cut by the Looks tray's right edge; the "oom $20" scrap at the right edge of the tray (round x 690, y 517) is gone.
  - after: the tags clear of the tray still show: Dining, Kitchen, Laundry & half bath, Hall & stairs $20, Family room, Back yard $250.
  - unchanged: the three look cards (Pumpkin patch, Graveyard, Full haunt), their captions, "One tap dresses the house and yard." and Clear sit where they were.
  - In `compare-decor.png`, after side: with the Decor tray open instead, every tag is back, including `place-tag-room-living` ("Living room $20"), `place-tag-room-garage` and `place-tag-yard-front`, same as before.
- **Watch out:**
  - Keep step 4's test exactly as written: it reads only numbers already in scope (`px`, `py`, `half`, `pill`) and the `cover` array, so `useFrame` allocates nothing. Do not call `getBoundingClientRect()` inside `useFrame`.
  - `cover` is all zeros while the tray is shut, and `cover[2] > cover[0]` is false then, so no tag hides with the tray closed.
  - Only place tags set `under`; the room tag, event, reaper, food, bar, speaker and insight tags never hide.
  - On the boot house three tags hide with the tray open: `place-tag-room-living`, `place-tag-room-garage` and `place-tag-yard-front` (the last two stand fully under the tray today). That is intended.
  - The Decor tray is small and does not get a `cover`; leave it.
- **Do not touch:** `src/ui/rail.css` (the tray's z-index and position), `src/ui/BuildRail.tsx`, the `flip` code in `AnchorFrame.tsx`, `src/ui/tags.css`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once (`grep -cF`); `LooksTray` is no longer mounted directly inside `.tray--looks` in `src/ui/BuildRail.tsx`; or a tag clear of the tray hides in the after shot.
- **Done when:** with `rail-looks` open no `place-tag-*` is cut by the tray's edge, and with `rail-decor` open every place tag shows.
- **Report:** row id `looks-tray-tags`; lane `lane/looks-tray-tags`; commit hash; evidence `docs/local/evidence/looks-tray-tags/` (compare.png, compare-decor.png); not verified: the phone layout (the tray drops under the rail there, and only yard tags show).
