# tray-undo: Undo on the "Dropped a pumpkin" line
- **Why:** a toy dropped in the wrong room can be taken back. Today a single toy cannot be removed.
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/BuildRail.tsx` (4 lanes; hint code only)
- **Read first:**
  - `src/ui/BuildRail.tsx`: the import `import { useEffect, useState } from 'react'` (line 2); the hint state and effect starting `const [dropped, setDropped] = useState<string | null>(null)` (lines 54-64); the hint paragraph `<p className="tray__hint" aria-live="polite">` (lines 134-136).
  - `src/state/store.ts` (read only): `removeProp: (id) => set((s) => ({ props: s.props.filter((p) => p.id !== id), lookId: null })),` (line 468) and `placeProp` (line 462). `placeProp` sets `lastPlacedId` and also sets `lookId: null`.
  - `src/audio/sfx.ts` (read only): the store subscription line `} else if (s.props.length < p.props.length && s.lookId === p.lookId && !s.editing) play('remove', foley.remove)`. It already plays the remove sound when a prop goes.
  - `src/ui/EventPopover.tsx` (read only): `useEffect(() => () => timers.current.forEach(clearTimeout), [])` (line 273), the unmount-cleanup pattern step 2 copies.
  - `src/ui/rail.css`: `.tray__done { ... }` (line 93).
  - `docs/FEATURES.md`: the "Decor tray, placing props and room tags" section, its Gotchas line.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click rail-decor --click toy-pumpkin --eval "(() => { const s = __toyStore.getState(); window.__n0 = s.props.length; const r = s.layout.rooms[0]; s.placeProp(r.id, r.x + r.w / 2, r.y + r.d / 2) })()" --only before`
- **Steps:**
1. `src/ui/BuildRail.tsx`. Find:
```ts
import { useEffect, useState } from 'react'
```
Replace with:
```ts
import { useEffect, useRef, useState } from 'react'
```
2. `src/ui/BuildRail.tsx`. Find:
```tsx
  const [dropped, setDropped] = useState<string | null>(null)

  useEffect(() => {
    if (!lastPlacedId) return
    const p = props.find((x) => x.id === lastPlacedId)
    if (!p) return
    const room = layout.rooms.find((r) => r.id === p.roomId)
    setDropped(`Dropped a ${TOYS.find((t) => t.kind === p.kind)?.one ?? p.kind} in the ${room?.name.toLowerCase() ?? 'room'}`)
    const t = setTimeout(() => setDropped(null), 2200)
    return () => clearTimeout(t)
  }, [lastPlacedId, props, layout])
```
Replace with:
```tsx
  const [dropped, setDropped] = useState<{ text: string; id: string | null } | null>(null)
  // the toy the hint last named: a later change to the props (an undo, a look) never names it again
  const shownId = useRef<string | null>(null)
  const hintTimer = useRef(0)

  useEffect(() => {
    if (!lastPlacedId || lastPlacedId === shownId.current) return
    const p = props.find((x) => x.id === lastPlacedId)
    if (!p) return
    shownId.current = lastPlacedId
    const room = layout.rooms.find((r) => r.id === p.roomId)
    setDropped({ text: `Dropped a ${TOYS.find((t) => t.kind === p.kind)?.one ?? p.kind} in the ${room?.name.toLowerCase() ?? 'room'}`, id: p.id })
    window.clearTimeout(hintTimer.current)
    hintTimer.current = window.setTimeout(() => setDropped(null), 5000)
  }, [lastPlacedId, props, layout])
  // the hint's timer never outlives the tray
  useEffect(() => () => window.clearTimeout(hintTimer.current), [])

  // take the last toy back out of its room; the store's prop change plays the remove sound (audio/sfx.ts)
  const undoDrop = (id: string) => {
    window.clearTimeout(hintTimer.current)
    useToy.getState().removeProp(id)
    setDropped({ text: 'Took it back.', id: null })
    hintTimer.current = window.setTimeout(() => setDropped(null), 2600)
  }
  const undoId = dropped?.id ?? null
```
3. `src/ui/BuildRail.tsx`. Find:
```tsx
            {dropped ? <span className="tray__done">{dropped}</span> : activeProp ? <>Tap a room to drop a <b>{TOYS.find((t) => t.kind === activeProp)?.one}</b> · Esc puts it down</> : 'Pick a toy, then tap a room.'}
```
Replace with:
```tsx
            {dropped ? (
              <span className="tray__done" key={dropped.text}>
                {dropped.text}
                {undoId !== null && (
                  <button type="button" className="tray__undo" data-testid="tray-undo" data-sfx="none" onClick={() => undoDrop(undoId)}>
                    Undo
                  </button>
                )}
              </span>
            ) : activeProp ? <>Tap a room to drop a <b>{TOYS.find((t) => t.kind === activeProp)?.one}</b> · Esc puts it down</> : 'Pick a toy, then tap a room.'}
```
4. `src/ui/rail.css`. Find:
```css
.tray__done { color: var(--peach); animation: rise-in var(--dur-arrive) var(--ease-pop) both; }
```
Replace with:
```css
.tray__done { color: var(--peach); animation: rise-in var(--dur-arrive) var(--ease-pop) both; }
.tray__undo { margin-left: 8px; background: none; border: 0; padding: 0; font: inherit; color: var(--peach); text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
```
5. `docs/FEATURES.md`. Find:
```
A single prop cannot be removed from the UI, only a whole room (`removeProp` has no caller).
```
Replace with:
```
For 5 s after a drop the hint offers `tray-undo`, which removes that one toy (`removeProp`) and reads "Took it back."; otherwise a toy goes only with its whole room.
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs`, then the undo shot: `node scripts/shots.mjs --tag undone --url "/?stage=plan" --click rail-decor --click toy-pumpkin --eval "(() => { const s = __toyStore.getState(); window.__n0 = s.props.length; const r = s.layout.rooms[0]; s.placeProp(r.id, r.x + r.w / 2, r.y + r.d / 2) })()" --eval "(() => { document.querySelector('[data-testid=tray-undo]').click(); throw new Error('PROPS before ' + window.__n0 + ', now ' + __toyStore.getState().props.length) })()"`. The after's printed "PROPS before N, now N" must show the same N twice. Open docs/local/evidence/tray-undo/compare.png and check:
  - after: the decor tray hint reads "Dropped a pumpkin in the <room name>" followed by an underlined "Undo".
  - after: the new pumpkin is in the room, as in the before.
  - unchanged: the four toy tiles, with Pumpkins still lit as held.
  - In `compare-undone.png`, after side: the hint reads "Took it back." and that pumpkin is gone from the room.
- **Watch out:**
  - Correction: the old brief said `data-sfx="remove"`. The store subscription in `src/audio/sfx.ts` already plays the remove sound when `props` shrinks and `lookId` is unchanged, so `data-sfx="remove"` would play it twice. Use `data-sfx="none"` as given.
  - `removeProp` sets `lookId: null`. That is not a new loss: `placeProp` already set `lookId: null` on the drop being undone, so `lookId` stays `null` → `null`, the sfx subscription sees it unchanged, and the remove sound plays once. Do not change the store to "keep" a look.
  - Correction: "Took it back." stays for 2600 ms, not 1500 ms. `shots.mjs` waits 1500 ms after each step, so 1500 ms would race the screenshot. Correction (new in this version): the old effect cleared its timer on unmount; step 2 keeps that with the second `useEffect(() => () => window.clearTimeout(hintTimer.current), [])`, the same shape as `EventPopover.tsx` line 273, which already passes lint.
  - Use `window.setTimeout`/`window.clearTimeout` with `useRef(0)`, the pattern `src/ui/Vibe.tsx` uses. The tsconfig has only `vite/client` types. The effect re-runs whenever `props` changes, including the undo itself. The `shownId` check is what stops it re-showing "Dropped a ..." or wiping "Took it back.". Keep it.
  - `undoId` must be a `const` read outside the JSX so TypeScript keeps it narrowed to `string` inside the click arrow.
- **Do not touch:** `src/state/store.ts`, `src/audio/*`; anything in `BuildRail.tsx` outside the hint state, effects and hint paragraph.
- **Stop and set the row to `blocked` if:** the effect or hint snippets are not found even after `grep -n "setDropped" src/ui/BuildRail.tsx`; `removeProp` is not in `src/state/store.ts`; or the fix seems to need a store change.
- **Done when:** after a pumpkin drop the hint shows `tray-undo`, and clicking it removes that pumpkin (props count back to its earlier value) and shows "Took it back.".
- **Report:** row id `tray-undo`; lane `lane/tray-undo`; commit hash; evidence `docs/local/evidence/tray-undo/` (compare.png, compare-undone.png); the printed PROPS line; not verified: sound on a real device, the hint's width with the longest toy name ("candle cluster") in a long room name.
