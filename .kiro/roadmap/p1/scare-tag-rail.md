# scare-tag-rail: the Living room tag steps out from behind the rail during a punch-in
- **Why:** when the camera punches in on an event the living room can end up behind the build rail, and the "Living room +" tag is drawn on top of the rail's tiles. At the reaper's scare (11:20 pm, the night's big beat) it sits on the Plan tile; at beer pong (9:15 pm, 75 seconds into a played night) it sits on the Ask Jack tile's label. `room-tag-band` (on main, 66d5f76) already holds the tag above the timeline and the My house card; this extends the same tag's placement so it never stands on the rail either.
- **Size:** S · **After:** none (builds on `room-tag-band`, already on main) · **Overlaps lane:** `yard-tags-stack` (ready) and `event-tag-food-clear` (ready) edit other lines of `src/ui/AnchorFrame.tsx` and `src/ui/anchorBridge.ts`. A test merge of all three was clean and `npm run check` passed.
- **Seen on 2026-11-13 (main 40f4c79):** the owner's house at 1440x900, the rail `build-rail` at x 37-121, y 165-763. `seekParty(200)` (the scare punch-in): `room-tag` at x 12-136, y 504-536, over the Plan tile. `seekParty(80)` (beer pong): `room-tag` at x 99-223, y 736-768, over "Ask Jack". The timeline is already clear in both.
- **Read first:**
  - `src/ui/anchorBridge.ts` lines 14-15 (the `follow` field of `interface Anchor`):
    ```ts
      /** a moving anchor (a guest) rewrites `point` here each frame, before it is projected; false hides it */
      follow?: (a: Anchor) => boolean
    ```
  - `src/ui/AnchorFrame.tsx` lines 46-70 (read only above line 68): the `a.flip` band code. For the room tag (`stay: true`) `py` is its point; the pill stands `a.flip.lift` (12) px above it, so the pill's foot is `py - a.flip.lift`. Lines 68-70 are where this brief adds its step:
    ```ts
          const half = pill ? pill.offsetWidth / 2 : 0
          const pad = 12
          px = Math.min(size.width - pad - half, Math.max(pad + half, px))
    ```
  - `src/ui/RoomTags.tsx` lines 103-117, the layout effect that hands the tag to `roomAnchor` (`roomAnchor.flip = ROOM_BAND` is line 109; the cleanup's `roomAnchor.height = 1.15` is line 115).
  - `src/ui/Hud.tsx` lines 146 and 166 (read only): `<BuildRail />` and `<RoomTags />` mount together, only on stage 2, so the rail is in the page whenever the room tag is. The rail's root is `<div className="rail" data-testid="build-rail">` (`src/ui/BuildRail.tsx` line 128, read only); its offsetParent is the full-screen `.hud`, so `offsetLeft` / `offsetTop` are screen pixels.
  - `src/ui/tags.css` line 7: `.tag-anchor[data-held='1'] > .tag::before, .tag-anchor[data-held='1'] > .tag::after { display: none; }` (no tether or dot while held off its point).
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().seekParty(200)" --focus room-tag --note "at the reaper's scare the Living room tag stands right of the rail, not on it" --only before`
- **Steps:**
1. `src/ui/anchorBridge.ts`. Find:
```ts
  follow?: (a: Anchor) => boolean
```
Replace with:
```ts
  follow?: (a: Anchor) => boolean
  /** an element the pill steps out right of while it would stand over it (the build rail, for the room tag) */
  beside?: HTMLElement | null
```
2. `src/ui/RoomTags.tsx`. Find:
```tsx
    roomAnchor.flip = ROOM_BAND
```
Replace with:
```tsx
    roomAnchor.flip = ROOM_BAND
    // a punch-in (the reaper's scare, beer pong) can frame the living room behind the rail: the tag steps out right of it
    roomAnchor.beside = show ? document.querySelector<HTMLElement>('[data-testid="build-rail"]') : null
```
3. `src/ui/RoomTags.tsx`. Find:
```tsx
      roomAnchor.height = 1.15
```
Replace with:
```tsx
      roomAnchor.height = 1.15
      roomAnchor.beside = null
```
4. `src/ui/AnchorFrame.tsx`. Find:
```ts
      const half = pill ? pill.offsetWidth / 2 : 0
      const pad = 12
```
Replace with:
```ts
      const half = pill ? pill.offsetWidth / 2 : 0
      const pad = 12
      // a pill that would stand over the rail (anchor.beside) steps out right of it, off its point, when it fits there
      let aside = false
      const by = a.beside
      if (by && pill && by.offsetWidth > 0) {
        const right = by.offsetLeft + by.offsetWidth + GAP
        const foot = py - (a.flip?.lift ?? 0)
        if (px - half < right && foot > by.offsetTop && foot - pill.offsetHeight < by.offsetTop + by.offsetHeight && right + 2 * half <= size.width - pad) {
          px = right + half
          aside = true
        }
      }
      if ((el.dataset.aside === '1') !== aside) el.dataset.aside = aside ? '1' : ''
```
5. `src/ui/tags.css`. Find:
```css
.tag-anchor[data-held='1'] > .tag::before, .tag-anchor[data-held='1'] > .tag::after { display: none; }
```
Replace with:
```css
.tag-anchor[data-held='1'] > .tag::before, .tag-anchor[data-held='1'] > .tag::after { display: none; }
/* stepped out right of the rail (data-aside, AnchorFrame.tsx): the same, its point is behind the rail */
.tag-anchor[data-aside='1'] > .tag::before, .tag-anchor[data-aside='1'] > .tag::after { display: none; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then:
  - `node scripts/shots.mjs --tag pong --url "/?stage=plan" --eval "__toyStore.getState().seekParty(80)" --focus room-tag --note "at beer pong the tag stands right of the rail, off the Ask Jack tile"`
  - `node scripts/shots.mjs --tag home --url "/?stage=plan" --eval "__toyStore.getState().seekParty(120)" --same --note "with the camera at home the Living room tag and its dot stand where they did"`
  - `node scripts/shots.mjs --tag phone --phone --url "/?stage=plan" --eval "__toyStore.getState().seekParty(200)" --same --note "on a phone the rail is a bar across the top; the tag stays where it was"`

  Open `docs/local/evidence/scare-tag-rail/compare.png` and check:
  - before: the "Living room +" pill sits on the rail, over the Plan tile, next to the "Reaper wakes · 2 min left" tag's punch-in.
  - after: the pill stands just right of the rail (its left edge about 6 px past the rail's right edge, x about 127), at the same height, with no tether line and no dot under it; the Plan tile reads whole.
  - unchanged: the "Reaper wakes" tag, the "Food table" caption, the timeline, the My house card.
  - In `compare-pong.png`, after side: the pill stands right of the rail at the foot of the screen, clear of the Ask Jack tile and still above the My house card and the timeline.
  - In `compare-home.png` (`--same`): the "Living room +" pill and its dot stand over the living room in the same place on both sides.
  - In `compare-phone.png` (`--same`): the "Living room +" pill and its dot stand in the same place on both sides.
- **Watch out:**
  - The step goes before the `px = Math.min(...)` clamp on purpose: placed after it, the new lines would touch the hunk `yard-tags-stack` replaces and the two lanes would conflict. The clamp still runs after it.
  - `aside` is written to the element only when it changes, so a held tag does not rewrite the attribute every frame. No allocation in the frame loop: `by`, `right`, `foot` are a reference and numbers; `offsetLeft`/`offsetWidth` read layout without making objects. Do not use `getBoundingClientRect()` here (it allocates a DOMRect every frame).
  - The `right + 2 * half <= size.width - pad` test is what leaves the phone alone: there the rail spans the screen, nothing fits to its right, and the tag stays where it was.
  - The query for the rail runs in the layout effect, not per frame. `RoomTags` mounts after `BuildRail` in `Hud.tsx`, so the rail is there when the effect runs.
  - Only the room tag gets `beside`; the event tag, the reaper's tag, place tags and photo pins are unchanged.
- **Do not touch:** the `a.flip` band code in `src/ui/AnchorFrame.tsx` (lines 46-67), the caption stacking block below the clamp (`yard-tags-stack` replaces it), `ROOM_BAND` in `src/ui/RoomTags.tsx`, `src/ui/BuildRail.tsx`, `src/ui/rail.css`, `src/ui/Hud.tsx`, the camera (`src/scene/CameraRig.tsx`).
- **Stop and set the row to `blocked` if:** any Find is not in its file exactly once; `roomAnchor.flip = ROOM_BAND` is not in `src/ui/RoomTags.tsx` (room-tag-band not on main); `data-testid="build-rail"` is not on the rail's root in `src/ui/BuildRail.tsx`; or in the after shot the pill still touches the rail.
- **Done when:** at the scare (`seekParty(200)`) and at beer pong (`seekParty(80)`) the `room-tag` pill stands right of `build-rail` with no tether, and the home view and the phone are unchanged.
- **Report:** row id `scare-tag-rail`; lane `lane/scare-tag-rail`; commit hash; evidence `docs/local/evidence/scare-tag-rail/` (compare.png, compare-pong.png, compare-home.png, compare-phone.png); not verified: 1280x800 (the rail is shorter there), and a tray open beside the rail during a punch-in.
