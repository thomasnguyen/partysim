# jack-focus-back: closing Jack hands the keyboard back to his tile
- **Why:** the panel focuses its question field when it opens, and Escape or the close button closes it, but the focus then falls to the page (`document.activeElement` is `BODY`): the next Tab starts again from the top of the page, and a keyboard host loses their place. Focus should land back on the Ask Jack tile that opened him, wearing the usual sun focus ring.
- **Size:** S · **After:** none · **Overlaps lane:** none (`jack-reply-top` and `jack-starters-row` edit other lines of `src/ui/Cohost.tsx`; any order works)
- **Seen on 2026-11-12 (main 2087c35):** `rail-jack` click, then Escape: the panel closes and `document.activeElement` is `BODY`; the tile shows no focus ring. Enter in `jack-input` already sends the question, and Escape already closes the panel before the HUD's own Escape hears it, so only the focus is missing.
- **Read first:**
  - `src/ui/Cohost.tsx` lines 59-69, the Escape listener (capture phase, so it wins over the HUD's):
    ```tsx
      // Escape closes Jack before anything else hears it (the HUD's Escape then puts a toy down)
      useEffect(() => {
        if (!open) return
        const key = (e: KeyboardEvent) => {
          if (e.key !== 'Escape') return
          e.stopImmediatePropagation()
          useCohost.getState().setOpen(false)
        }
    ```
  - `src/ui/Cohost.tsx` line 146, the close button: `<button type="button" className="jack-panel__close" aria-label="Close Jack" data-testid="jack-close" onClick={() => useCohost.getState().setOpen(false)}>`.
  - `src/ui/Cohost.tsx` line 136 (read only): the panel is `<section … data-testid="jack-panel" inert={!open}>`. Making it inert is what drops the focus to the page.
  - `src/ui/BuildRail.tsx` lines 158-171 (read only, another session owns this file): the tile is a `<button … data-testid="rail-jack">`. This brief only finds it by its test id; it does not edit it.
  - `src/index.css` line 101 (read only): `:focus-visible { outline: 2px solid var(--sun); outline-offset: 3px; }`, the ring the tile will wear after a keyboard close.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/" --click rail-jack --press Escape --focus rail-jack --note "after Escape the Ask Jack tile wears the gold focus ring" --only before`
- **Steps:**
1. `src/ui/Cohost.tsx`. Find:
```tsx
/** Jack's panel and his nudge: stage 2, desktop, never during the trailer */
export function Cohost() {
```
Replace with:
```tsx
/** close Jack; if the focus was in his panel (or already dropped to the page), hand it back to his tile in the rail, so
    the keyboard picks up where it opened him instead of at the top of the page. The panel goes inert as it closes */
function closeJack() {
  const focused = document.activeElement
  const panel = document.querySelector('[data-testid="jack-panel"]')
  const inPanel = !focused || focused === document.body || !!panel?.contains(focused)
  useCohost.getState().setOpen(false)
  if (inPanel) document.querySelector<HTMLElement>('[data-testid="rail-jack"]')?.focus({ preventScroll: true })
}

/** Jack's panel and his nudge: stage 2, desktop, never during the trailer */
export function Cohost() {
```
2. `src/ui/Cohost.tsx`. Find:
```tsx
      e.stopImmediatePropagation()
      useCohost.getState().setOpen(false)
```
Replace with:
```tsx
      e.stopImmediatePropagation()
      closeJack()
```
3. `src/ui/Cohost.tsx`. Find:
```tsx
onClick={() => useCohost.getState().setOpen(false)}
```
Replace with:
```tsx
onClick={closeJack}
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the mouse shot: `node scripts/shots.mjs --tag mouse --url "/" --click rail-jack --click jack-close --focus rail-jack --same --note "closing with the mouse shows no ring, as before"`, then the scene shot: `node scripts/shots.mjs --tag scene --url "/" --click rail-jack --press Escape --press Escape --focus rail-jack --same --note "a second Escape still reaches the HUD and the tile keeps its place"`. Open `docs/local/evidence/jack-focus-back/compare.png` and check:
  - after: the Jack panel is closed and the Ask Jack tile (the jack-o'-lantern at the rail's foot) has a 2 px gold ring around it.
  - before: the same tile has no ring.
  - unchanged: the rail's other tiles, the tile's orange "open" mark (gone in both, the panel is closed), and the scene.
  - In `compare-mouse.png` (`--same`): after a mouse click on the close button, the tile has no gold ring on either side (focus moved by the mouse never shows the ring).
  - In `compare-scene.png` (`--same`): the panel is closed on both sides and nothing else opened.
- **Watch out:**
  - The `inPanel` test is read before `setOpen(false)`: once the panel goes inert the browser moves the focus to the page, and the test would always be true.
  - Do not focus the tile when the focus is somewhere else (for example a timeline title field while Jack happens to be open): that is what `inPanel` guards.
  - The ring shows after Escape because the focus moved by a key press; after a mouse click it does not. That is Chrome's `:focus-visible` rule, not something to style.
  - Opening a rail tray also closes Jack (`src/ui/BuildRail.tsx` calls `setOpen(false)`), and there the focus belongs to the tray's tile, so leave that path alone: do not move the focus code into the store.
  - `closeJack` is a plain function, not a hook, so the lint's hook rules do not apply; keep it outside the component so the Escape effect's dependency list stays `[open]`.
- **Do not touch:** `src/ui/BuildRail.tsx`, `src/state/cohost.ts` (`setOpen` stays as it is), `src/ui/cohost.css`, `src/index.css`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** the tile no longer has `data-testid="rail-jack"`; the Escape listener in `src/ui/Cohost.tsx` is not found; or after the change the ring does not show after Escape in the after shot.
- **Done when:** after `rail-jack` then Escape, the panel is closed and the focused element is the `rail-jack` tile with its gold ring; a mouse close shows no ring.
- **Report:** row id `jack-focus-back`; lane `lane/jack-focus-back`; commit hash; evidence `docs/local/evidence/jack-focus-back/` (compare.png, compare-mouse.png, compare-scene.png); not verified: a screen reader's announcement on close.
