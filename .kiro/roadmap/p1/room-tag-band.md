# room-tag-band: the Living room tag stays above the timeline and the My house card
- **Why:** half a minute into the night "Food's out" starts and the camera leans in on the food table. The living room then sits in the screen's bottom-left corner, and its "Living room +" tag is drawn on top of the HUD's "My house" card, its dot on "Estimated from your photos". It is the first event of the night, so the demo and every new host meet it in the first minute. The Flow sentence already has the fix: a band its tag is held inside, between the stepper and the timeline.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Seen on 2026-11-12 (main 0c9f6e2):** `seekParty(30)` at 1440x900: `room-tag` at x 197-321, y 771-803, over the card (`plan-button` at y 793) and level with the timeline's top (y 772). At 1280x800: `room-tag` at y 681-713 over the card's "My house" line, its dot on the line under it.
- **Read first:**
  - `src/ui/anchorBridge.ts` lines 17-21 (read only): the `flip` field, `flip?: { top: number; bottom: number; height: number; lift: number; stay?: boolean }`, and `export const roomAnchor: Anchor = { el: null, point: null, height: 1.15 }`, which has no `flip`. Line 26, `insightAnchor`, is the model: `flip: { top: 96, bottom: 120, height: 0.1, lift: 12, stay: true }`.
  - `src/ui/AnchorFrame.tsx` lines 46-67 (read only): with `flip` and `stay: true`, the tag is never hung below its point; it is held between `top` px from the screen's top and `bottom` px from its foot, and `data-held="1"` is set on the anchor while it is held off its point.
  - `src/ui/RoomTags.tsx` lines 23-24: `/** a finished comparison stands this many party minutes while the night plays on */` and `const BEAT_STANDS = 20`; lines 103-105, the layout effect that hands the tag to the anchor:
    ```tsx
      useLayoutEffect(() => {
        roomAnchor.el = show ? ref.current : null
        roomAnchor.point = show && room ? roomCenter(room) : null
    ```
  - `src/ui/tags.css` lines 5 and 21-31 (read only for 21-31): `.tag-anchor:has(> .tag) { z-index: 1; }`; `.tag::before` is the tether (12 px, `--tag-lift`) and `.tag::after` the dot on the room's point. Line 63, `.tag.inside::before, .tag.inside::after { display: none; }`, is how the close-up already drops them.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().seekParty(30)" --focus room-tag --note "the Living room tag stands above the timeline and the My house card, not on them" --only before`
- **Steps:**
1. `src/ui/RoomTags.tsx`. Find:
```tsx
/** a finished comparison stands this many party minutes while the night plays on */
const BEAT_STANDS = 20
```
Replace with:
```tsx
/** a finished comparison stands this many party minutes while the night plays on */
const BEAT_STANDS = 20
/** the tag stays between the stepper and the timeline: when the camera frames an event low on the screen, the room's
    point can fall behind the timeline or the house card in the corner, and AnchorFrame holds the tag above them */
const ROOM_BAND = { top: 96, bottom: 132, height: 0.1, lift: 12, stay: true }
```
2. `src/ui/RoomTags.tsx`. Find:
```tsx
    roomAnchor.el = show ? ref.current : null
    roomAnchor.point = show && room ? roomCenter(room) : null
```
Replace with:
```tsx
    roomAnchor.el = show ? ref.current : null
    roomAnchor.point = show && room ? roomCenter(room) : null
    roomAnchor.flip = ROOM_BAND
```
3. `src/ui/tags.css`. Find:
```css
.tag-anchor:has(> .tag) { z-index: 1; }
```
Replace with:
```css
.tag-anchor:has(> .tag) { z-index: 1; }
/* held off its point at the band's edge (the room tag's flip in RoomTags.tsx): no tether or dot pointing at nothing */
.tag-anchor[data-held='1'] > .tag::before, .tag-anchor[data-held='1'] > .tag::after { display: none; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then:
  - `node scripts/shots.mjs --tag small --size 1280x800 --url "/?stage=plan" --eval "__toyStore.getState().seekParty(30)" --focus room-tag --note "at 1280x800 the tag clears the My house card too"`
  - `node scripts/shots.mjs --tag home --url "/?stage=plan" --eval "__toyStore.getState().seekParty(120)" --same --note "with the camera at home the Living room tag and its dot stand where they did"`
  - `node scripts/shots.mjs --tag closeup --url "/?stage=plan" --eval "__toyStore.getState().seekParty(120)" --click room-tag --same --note "the close-up's room controls ride over the back wall as before"`

  Open `docs/local/evidence/room-tag-band/compare.png` and check:
  - before: the "Living room +" pill sits on the bottom-left "My house" card, its dot on the "Estimated from your photos" line.
  - after: the pill stands clear above the card (its bottom edge above the timeline bar's top, about y 768), with no tether line and no dot under it.
  - unchanged: the "Food's out · 29 min left" tag, the food table, the card, the timeline, the rail.
  - In `compare-small.png`, after side: the pill is clear above the "My house" card and above the timeline (about y 668 at most).
  - In `compare-home.png` (`--same`): the "Living room +" pill and its dot stand in the same place over the living room on both sides.
  - In `compare-closeup.png` (`--same`): the strip "Back · Living room · Bright · Cozy · Dark · Clear 1" stands in the same place on both sides.
- **Watch out:**
  - `bottom: 132` (not the Flow sentence's 120) keeps the pill clear of the timeline bar at 1280x800 too; `top: 96` is the band every other tag uses. Do not change them.
  - `stay: true` matters: without it the tag would hang below the room instead, onto the card.
  - The room tag is the first anchor in `registry` (`anchorBridge.ts` line 28), so with a `flip` it is placed first and never moved by the caption stacking in `AnchorFrame.tsx`; later captions step round it.
  - Set `roomAnchor.flip` in the layout effect, not at the top of the module: a module-level write would make `RoomTags.tsx` a side-effect module.
  - The tags.css rule only reaches `.tag` (the room tag); the Flow sentence and the yard captions use `.insight-tag` and keep their own rule in `yardtag.css`.
- **Do not touch:** `src/ui/anchorBridge.ts` (`looks-tray-tags` edits the lines next to `roomAnchor`), `src/ui/AnchorFrame.tsx`, `src/ui/PlanThumb.tsx`, `src/ui/timeline.css`, the camera (`src/scene/CameraRig.tsx`).
- **Stop and set the row to `blocked` if:** either Find in `src/ui/RoomTags.tsx` is not there exactly once; `roomAnchor` already has a `flip`; or in the after shot the pill still touches the "My house" card.
- **Done when:** at minute 30 the `room-tag` pill stands above the "My house" card and the timeline at 1440x900 and 1280x800, and the home view and the close-up are unchanged.
- **Report:** row id `room-tag-band`; lane `lane/room-tag-band`; commit hash; evidence `docs/local/evidence/room-tag-band/` (compare.png, compare-small.png, compare-home.png, compare-closeup.png); not verified: the phone (390x844), where the timeline is taller.
