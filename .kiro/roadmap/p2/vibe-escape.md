# vibe-escape: Escape closes the Vibe readout first

- **Why:** Escape already puts a toy down and closes a room, a place panel, the shop sheet, a guest card and Jack, but the Vibe readout (`vibe-popover`) stays open however often it is pressed; worse, the press closes whatever sits under it instead (a toy in hand is put down while the readout stays). The readout is the thing on top, so the first Escape should close it and nothing else, the way Jack's panel does.
- **Size:** S · **After:** none · **Overlaps lane:** `night-recap-2` edits other lines of `src/ui/Vibe.tsx` (the `adviceNow` and `buzz`/`word` lines; this brief adds lines after line 161; any order works). `rail-escape` (queued, `src/ui/Hud.tsx`) adds a capture-phase Escape handler that would close an open rail tray on the same press; step 3 below adds one guard line to it, only if it is already merged.
- **Seen on 2026-11-12 (main 0c9f6e2):** at `/?stage=plan`, click `vibe`, press Escape: `vibe-popover` is still open. With `rail-decor` then `toy-pumpkin` then `vibe`, Escape puts the pumpkin down (`activeProp` becomes null) and the readout stays open.
- **Read first:**
  - `src/ui/Vibe.tsx` lines 133 and 145-161: `const hidden = useToy((s) => s.cinematic || s.editing)`; the state `const [open, setOpen] = useState(false)`, `const [pinned, setPinned] = useState(false)`, `const rootRef = useRef<HTMLDivElement>(null)`, `const leaveTimer = useRef(0)`; then the pinned readout's outside-press effect, which ends:
    ```tsx
        window.addEventListener('pointerdown', down)
        return () => window.removeEventListener('pointerdown', down)
      }, [pinned])
      useEffect(() => () => window.clearTimeout(leaveTimer.current), [])
    ```
  - `src/ui/Vibe.tsx` line 223 (read only): the pill is `<button type="button" className="vibe__pill" data-testid="vibe" ...>`, inside `rootRef`'s div; the readout is `<div className="vibe__pop" data-testid="vibe-popover" ...>` (line 248), rendered only while `open`.
  - `src/ui/Cohost.tsx` lines 59-69 (read only), the pattern this copies: a `keydown` listener on `window` in the capture phase (`addEventListener('keydown', key, true)`) that calls `e.stopImmediatePropagation()` and closes Jack. A capture listener on `window` runs before every bubble listener on `window`, so the HUD's Escape (`src/ui/Hud.tsx` lines 76-88, puts a toy down then closes a room), `PlacePanel.tsx`, `GuestCard.tsx`, `RoomTags.tsx` and `Timeline.tsx` (all bubble) never hear the press that closed the readout.
  - `src/ui/Cinematic.tsx` line 102 (read only): Escape ends the trailer; the readout hides during the trailer (`hidden`), which is why the new listener is off while `hidden`.
  - `docs/FEATURES.md` line 172, the Vibe "Drive it" line.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click vibe --press Escape --note "Escape closes the Vibe readout" --only before`
- **Steps:**
1. `src/ui/Vibe.tsx`. Find:
```tsx
    window.addEventListener('pointerdown', down)
    return () => window.removeEventListener('pointerdown', down)
  }, [pinned])
  useEffect(() => () => window.clearTimeout(leaveTimer.current), [])
```
Replace with:
```tsx
    window.addEventListener('pointerdown', down)
    return () => window.removeEventListener('pointerdown', down)
  }, [pinned])
  useEffect(() => () => window.clearTimeout(leaveTimer.current), [])
  // Escape closes the readout before anything else hears it, like Jack's panel (Cohost.tsx): it sits on top, so the
  // press that closes it closes nothing under it (a toy in hand, a guest card, a place panel). If the
  // focus was in the readout, it goes back to the pill instead of dropping to the page.
  useEffect(() => {
    if (!open || hidden) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      window.clearTimeout(leaveTimer.current)
      const inside = !!rootRef.current?.contains(document.activeElement)
      setPinned(false)
      setOpen(false)
      if (inside) rootRef.current?.querySelector<HTMLElement>('[data-testid="vibe"]')?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [open, hidden])
```
2. `docs/FEATURES.md`. Find (the start of one long line):
```md
- **Drive it:** hover with a mouse to peek, click to pin `vibe-popover`; `vibe-action`
```
Replace with:
```md
- **Drive it:** hover with a mouse to peek, click to pin `vibe-popover`, Escape closes it first of all (a toy in hand, a guest card or a place panel stays as it was); `vibe-action`
```
3. Only if `grep -c "TRAY_TILES" src/ui/Hud.tsx` prints 1 or more (the `rail-escape` row is merged); otherwise skip this step. `src/ui/Hud.tsx`. Find:
```tsx
      if (usePlaces.getState().open || useInspect.getState().id !== null || useCohost.getState().open) return
```
Replace with:
```tsx
      if (usePlaces.getState().open || useInspect.getState().id !== null || useCohost.getState().open) return
      // the Vibe readout closes on its own Escape first (Vibe.tsx); its open state is local, so read the DOM
      if (document.querySelector('[data-testid="vibe-popover"]')) return
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the toy shot (one command, one line; the `--eval` draws the store's toy in hand in a black strip, since a screenshot cannot show the cursor): `node scripts/shots.mjs --tag toy --url "/?stage=plan" --click rail-decor --click toy-pumpkin --click vibe --press Escape --eval "const p = document.createElement('p'); p.textContent = 'Toy in hand: ' + __toyStore.getState().activeProp; p.style.cssText = 'position:fixed;left:560px;top:110px;z-index:99;margin:0;padding:6px 10px;background:#000;color:#fff;font:600 14px sans-serif'; document.body.append(p)" --note "the first Escape closes the readout and keeps the pumpkin in hand"`. If you did step 3, also: `node scripts/shots.mjs --tag tray --url "/?stage=plan" --click rail-decor --click vibe --press Escape --note "the first Escape closes the readout; the Decor tray stays open"`. Open `docs/local/evidence/vibe-escape/compare.png` and check:
  - after: no readout under the Vibe pill (no happy / okay / grumpy rows, no "Good night so far." line); the party feed shows under the pill again. Before: the readout is still open.
  - after: the Vibe pill may wear a gold ring; that is the browser's focus ring after a key press, not the open state.
  - unchanged: the stepper, the rail, the timeline and the pill's score and word.
  - In `compare-toy.png`, after side: the strip reads "Toy in hand: pumpkin", the Decor tray shows the Pumpkins tile picked, and the readout is closed. Before side: the strip reads "Toy in hand: null" and the readout is still open.
  - In `compare-tray.png` (only with step 3), after side: the readout is closed and the Decor tray (Pumpkins, Candles, Ghosts, Fog, Reaper, Speaker row) is still open.
- **Watch out:**
  - Both `addEventListener` and `removeEventListener` take `true` (capture). Without it the HUD's Escape still runs on the same press and puts the toy down.
  - Keep `if (!open || hidden) return` and the dependency list `[open, hidden]`: during the trailer the readout is hidden, and a listener that swallows Escape there would stop Escape from ending the trailer.
  - `inside` is read before `setOpen(false)`: a lens row or `vibe-action` that had the focus is removed with the readout, and the focus would drop to the page.
  - Jack's panel and the readout can both be open (Jack on the left, the pill on the right). Both listen in the capture phase and both stop the press, so one Escape closes only the one whose listener was added first; the next Escape closes the other. That is intended.
  - Step 3 exists because `rail-escape`'s handler is a capture listener added when the HUD mounts, before the readout's, so it would run first and close the tray on the same press. The readout's open state lives in `Vibe.tsx`, so it checks the DOM. If `rail-escape` is merged after this row, its builder must add the same line.
  - Run one `shots.mjs` at a time, and type each flag and its value as separate words; never put `--press Escape` in a shell variable.
- **Do not touch:** the existing Escape handler in `src/ui/Hud.tsx` (lines 76-88), `src/ui/Cohost.tsx`, `src/ui/PlacePanel.tsx`, `src/ui/GuestCard.tsx`, `src/ui/ShopList.tsx`, `src/ui/Timeline.tsx`, `src/ui/BuildRail.tsx`, `src/ui/vibe.css`, the readout's hover and pin logic (`enter`, `leave`, `click`).
- **Stop and set the row to `blocked` if:** the step 1 Find does not match exactly once in `src/ui/Vibe.tsx` (`grep -cF -e "}, [pinned])" src/ui/Vibe.tsx` prints 1); `hidden` is no longer declared above it; or in the after shot the readout is still open.
- **Done when:** at `/?stage=plan`, `vibe` then Escape leaves no `vibe-popover`, and with a pumpkin in hand that first Escape keeps the pumpkin in hand.
- **Report:** row id `vibe-escape`; lane `lane/vibe-escape`; commit hash; whether step 3 was done; evidence `docs/local/evidence/vibe-escape/` (compare.png, compare-toy.png, and compare-tray.png with step 3); not verified: a guest card or a place panel open under the readout (checked by reading the handlers: both listen in the bubble phase), a touch device (no Escape key).
