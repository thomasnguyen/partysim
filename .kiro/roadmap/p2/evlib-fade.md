# evlib-fade: fade the clipped foot of the Events tray
- **Why:** the event library stops showing a line of text cut in half at its bottom edge.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Read first:**
  - `src/ui/events.css`. Find the base rule under `/* ---------- the library ---------- */` that starts `.evlib {` and contains `display: grid; grid-template-columns: 272px 376px;`.
  - `src/ui/events.css`. Inside `@media (max-width: 720px) {` (under `/* ---------- phone: one column ---------- */`), find the comment `/* the list scrolls on the phone: its foot fades so the cut reads as more, not as broken */` and the rule under it.
  - Two rules set `--lib-max`. Read them only; they are not edited:
    - `.tray.tray--lib` in `src/ui/rail.css`;
    - `.tl-menu.tl-menu--lib` in `src/ui/timeline.css`.
  - `src/ui/EventLibrary.tsx`. The list root is `<div ref={listRef} className="evlib" data-testid={`${testPrefix}-library`}>`. The rail's id is `rail-library` and the timeline menu's id is `timeline-library`. Beer pong is the card shown by default (`useState<PresetId>('beer-pong')`).
- **Before you change code, shoot the before:**
  - `node scripts/shots.mjs --url "/?stage=plan" --click rail-events --only before`
  - `node scripts/shots.mjs --tag end --url "/?stage=plan" --click rail-events --eval "document.querySelector('[data-testid=rail-library]')?.scrollTo(0, 100000)" --only before`
  - `node scripts/shots.mjs --tag menu --url "/?stage=plan" --click timeline-add --eval "document.querySelector('[data-testid=timeline-library]')?.scrollTo(0, 100000)" --only before`
- **Steps:**
  1. `src/ui/events.css`. Find:
```css
.evlib {
  display: grid; grid-template-columns: 272px 376px; grid-template-rows: auto auto 1fr; column-gap: 12px;
  max-height: var(--lib-max, none); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(255, 227, 207, .2) transparent;
}
```
Replace with:
```css
/* the list scrolls when the tray is shorter than it: its foot fades so the cut reads as more, not as broken.
   The padding is the fade's height, so at the end of the scroll the last line clears the fade at full strength */
.evlib {
  display: grid; grid-template-columns: 272px 376px; grid-template-rows: auto auto 1fr; column-gap: 12px;
  max-height: var(--lib-max, none); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(255, 227, 207, .2) transparent;
  mask-image: linear-gradient(to bottom, #000 calc(100% - 28px), transparent); padding-bottom: 28px;
}
```
  2. `src/ui/events.css`. Find:
```css
  .evlib__group--moments, .evlib__group--scares { margin-top: 6px; }
  /* the list scrolls on the phone: its foot fades so the cut reads as more, not as broken */
  .evlib { mask-image: linear-gradient(to bottom, #000 calc(100% - 28px), transparent); padding-bottom: 18px; }
}
```
Replace with:
```css
  .evlib__group--moments, .evlib__group--scares { margin-top: 6px; }
}
```
- **Check:** `npm run check` passes. Then run:
  - `node scripts/shots.mjs`
  - `node scripts/shots.mjs --tag end`
  - `node scripts/shots.mjs --tag menu`

  Open `docs/local/evidence/evlib-fade/compare.png`:
  - After half: the bottom edge of the Events tray fades out over about 28 px. No line of text ends in a hard cut at the panel edge.
  - Unchanged: the Beer pong card on the right, the group heads and the rows keep their size, colour and place.

  Open `compare-end.png`:
  - After half: scrolled to the end, the last line of the list and the Beer pong card's NEEDS line are fully bright, with no fade over them.

  Open `compare-menu.png`:
  - After half: the "+ Event" menu's library ends with its last row fully bright.
- **Watch out:**
  - Corrections to the old brief:
    - The old steps 3 and 4 are dropped. One base rule covers both trays: `.evlib--open` renders only on a phone, and the "+ Event" menu holds the same `.evlib` element.
    - The padding is 28px, not 18px, so it equals the fade height and nothing is dimmed at the end of a scroll. `timeline.css` is no longer edited.
  - Known and accepted: the mask and padding now apply at desktop width too.
    - When the list fits without scrolling, the tray grows by up to 28 px of blank space at its foot. The fade lies over that blank padding, so nothing visible dims.
    - When the list overflows, `max-height: var(--lib-max)` still caps the tray, and the padding sits inside the scroll.
    - Do not try to fade only on overflow (no JS, no scroll-driven animation).
  - The mask must stay on `.evlib`, the scrolling element, so the fade sticks to the visible bottom edge. Do not put it on `.tray--lib` or `.tl-menu--lib`: they hold the glass background, and masking them would fade the glass too.
  - If the before shot shows no clipped line (the list fits at 1440x900), the after shows only up to 28 px more space at the foot. Say so in the report; that is still a pass.
  - CSS only: no `.tsx` edit, no new colour, no animation.
- **Do not touch:** any `.tsx` file, `src/ui/rail.css`, `src/ui/timeline.css`, the `--lib-max` values.
- **Stop and set the row to `blocked` if:** either find block is not in `src/ui/events.css`, even after `grep -n "mask-image\|^\.evlib {" src/ui/events.css`.
- **Done when:** at 1440x900, with `rail-events` open on Beer pong:
  - no text line is cut by the panel edge;
  - the foot fades out;
  - at the end of the scroll the last lines are at full strength.
- **Report:**
  - row id: evlib-fade
  - lane: lane/evlib-fade
  - commit: <sha>
  - evidence: `docs/local/evidence/evlib-fade/` (`compare.png`, `compare-end.png`, `compare-menu.png`)
  - not verified: the phone tray at 390x844 (its padding went from 18px to 28px); whether the list overflowed at 1440x900.
