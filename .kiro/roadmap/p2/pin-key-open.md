# pin-key-open: Enter on a focused event pin opens its editor
- **Why:** each event on the timeline is a focusable button with a label ("Food's out, 8:30 pm, 30 min") and Tab reaches it with the gold focus ring, but Enter or Space does nothing: the pin opens its editor only from `onPointerUp`, and there is no `onClick`. A keyboard host can reach every pin and open none of them.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan`, focus `timeline-event-ev-food` (Tab, or `.focus()`), press Enter: `document.querySelector('[data-testid="event-editor"]')` stays `null`. A mouse click on the same pin opens the editor.
- **Read first:**
  - `src/ui/EventChip.tsx` lines 179-232, `EventPin`: a `<button type="button" className={\`tl-pin …\`} … data-testid={\`timeline-event-${ev.id}\`}>` with `onPointerDown`, `onPointerMove`, `onPointerUp` and `onPointerCancel`. The pointer-up handler opens the editor when the pointer did not drag:
    ```tsx
        if (d.moved && dragAt !== null) onMove(dragAt)
        else onSelect()
    ```
    and lines 224-229 end the button's props:
    ```tsx
          onPointerCancel={() => {
            drag.current = null
            setDragAt(null)
            onDrag(null)
          }}
        >
    ```
  - `src/ui/Timeline.tsx` line 278 (read only): `onSelect={() => selectEvent(party.selectedEventId === ev.id ? null : ev.id)}`, a toggle.
  - `src/ui/Timeline.tsx` lines 104-110 (read only): the timeline's own Space and arrow keys skip a focused button, so a key on the pin is not also read as play or seek.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --wait 14000 --eval "document.querySelector('[data-testid=timeline-event-ev-food]').focus()" --press Enter --focus event-editor --note "Enter on the focused Food's out pin opens its editor" --only before`
- **Steps:**
1. `src/ui/EventChip.tsx`. Find:
```tsx
      onPointerCancel={() => {
        drag.current = null
        setDragAt(null)
        onDrag(null)
      }}
    >
```
Replace with:
```tsx
      onPointerCancel={() => {
        drag.current = null
        setDragAt(null)
        onDrag(null)
      }}
      // Enter or Space on a focused pin is a click with detail 0: open (or close) its editor. A mouse or touch click has
      // detail 1 or more and was already handled on pointer up, so it is ignored here
      onClick={(e) => {
        if (e.detail === 0) onSelect()
      }}
    >
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the mouse shot: `node scripts/shots.mjs --tag mouse --url "/?stage=plan" --wait 14000 --click timeline-event-ev-food --focus event-editor --same --note "a mouse click still opens the editor once (it does not open and close)"`. Open `docs/local/evidence/pin-key-open/compare.png`: after, the "Food's out" editor is open above the pin (name field, When 8:30 pm, Lasts 30 min); before, no editor. In `compare-mouse.png` (`--same`) the editor is open on both sides.
- **Watch out:**
  - The `e.detail === 0` test is the whole fix. Without it a mouse click would call `onSelect` twice (pointer up, then click) and the toggle would close the editor it just opened.
  - Put `onClick` on the same `<button>` as the pointer handlers, after `onPointerCancel` and before the `>` that closes the opening tag; do not wrap the pin in anything.
  - Do not change `onPointerUp`; dragging a pin must still move it without opening the editor.
- **Do not touch:** `src/ui/Timeline.tsx`, `src/ui/EventPopover.tsx`, `src/ui/timeline.css`.
- **Stop and set the row to `blocked` if:** the `onPointerCancel` block quoted above is not found exactly once in `src/ui/EventChip.tsx`; or the mouse shot shows no editor after the change.
- **Done when:** with `timeline-event-ev-food` focused, Enter opens `event-editor`, and a mouse click on the pin still opens it.
- **Report:** row id `pin-key-open`; lane `lane/pin-key-open`; commit hash; evidence `docs/local/evidence/pin-key-open/` (compare.png, compare-mouse.png); not verified: a screen reader's announcement, and Space (it takes the same click path as Enter).
