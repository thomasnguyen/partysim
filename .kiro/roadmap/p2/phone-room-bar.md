# phone-room-bar: on a phone the room's bar fits the screen and reads "Back" whole
- **Why:** on a phone the room's open bar is wider than the screen and runs off its left edge. In a close-up (tap the "Living room +" tag) it reads "ack | Living room | ☀ ◐ ☾ | ⇄ | Clear 1": the Back button is cut to "ack". With the room only selected, the name is cut to "oom". The pill is 426 px wide on a 390 px screen (442 px when not in a close-up) and never wraps (`.tag` has `white-space: nowrap`). Wrapping it onto a second row would push it up over the rail of tiles, because the tag's band starts 96 px down (the desktop stepper's height), while a phone's rail ends 178 px down; so the band moves too.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan` at 390x844, click `room-tag`: `room-controls` spans x -48 to 378 (y 199-241). At 360x780: x -78 to 348. With the room selected but not close up (`__toyStore.getState().selectRoom(<living room id>)`): x -65 to 378.
- **Read first:**
  - `src/ui/tags.css` lines 137-141, the phone block for the room's bar:
    ```css
    /* on a phone the room's bar has no width for three words: the light switch and Push it back keep their glyphs */
    @media (max-width: 720px) {
      .tag__seglabel, .tag__pushlabel { display: none; }
      .tag__seg button { padding: 0 10px; }
    }
    ```
    and line 26 (read only): `.tag { ... border-radius: var(--r-pill); white-space: nowrap; ...}`. The open bar is `.tag.open` (line 51), about 44 px tall on one row.
  - `src/ui/RoomTags.tsx` line 32, the band the tag is held inside (AnchorFrame keeps the pill's top at least `top` px down and its foot `bottom` px above the screen's foot):
    ```tsx
    const ROOM_BAND = { top: 96, bottom: 132, height: 0.1, lift: 12, stay: true }
    ```
    line 103 `  const veil = useRef<SVGPathElement>(null)`, line 118 `    roomAnchor.flip = ROOM_BAND`, line 126 `  }, [show, room, inside, layout])`, and the imports end at line 19 `import './tags.css'` after line 18 `import { togglePushBack } from '../state/pushBackActions'`.
  - `src/ui/media.ts` (read only): `PHONE` is `'(max-width: 720px)'` and `useMedia(query)` is a live boolean; `src/ui/Setup.tsx` line 54 uses it the same way (`const phone = useMedia(PHONE)`).
  - `src/ui/AnchorFrame.tsx` lines 76-78 (read only): the pill is already held `12` px inside the screen's sides by its half width; once it is narrower than the screen, it fits.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --phone --click room-tag --focus room-controls --note "the close-up's bar wraps to two rows inside the screen, under the rail; Back reads whole" --only before`
- **Steps:**
1. `src/ui/tags.css`. Find:
```css
  .tag__seg button { padding: 0 10px; }
}
```
Replace with:
```css
  .tag__seg button { padding: 0 10px; }
  /* a close-up's bar (Back, the name, the light, Clear) is wider than a phone: it wraps onto a second row inside the
     screen instead of running off its left edge. 22 px is the one-row pill's own radius */
  .tag.open { flex-wrap: wrap; justify-content: center; max-width: calc(100vw - 24px); border-radius: 22px; }
}
```
2. `src/ui/RoomTags.tsx`. Find:
```tsx
import { togglePushBack } from '../state/pushBackActions'
```
Replace with:
```tsx
import { togglePushBack } from '../state/pushBackActions'
import { PHONE, useMedia } from './media'
```
3. `src/ui/RoomTags.tsx`. Find:
```tsx
const ROOM_BAND = { top: 96, bottom: 132, height: 0.1, lift: 12, stay: true }
```
Replace with:
```tsx
const ROOM_BAND = { top: 96, bottom: 132, height: 0.1, lift: 12, stay: true }
/** on a phone the build rail runs across the screen under the stepper and ends 178 px down: the tag stays below it */
const ROOM_BAND_PHONE = { ...ROOM_BAND, top: 190 }
```
4. `src/ui/RoomTags.tsx`. Find:
```tsx
  const veil = useRef<SVGPathElement>(null)
```
Replace with:
```tsx
  const veil = useRef<SVGPathElement>(null)
  const phone = useMedia(PHONE)
```
5. `src/ui/RoomTags.tsx`. Find:
```tsx
    roomAnchor.flip = ROOM_BAND
```
Replace with:
```tsx
    roomAnchor.flip = phone ? ROOM_BAND_PHONE : ROOM_BAND
```
6. `src/ui/RoomTags.tsx`. Find:
```tsx
  }, [show, room, inside, layout])
```
Replace with:
```tsx
  }, [show, room, inside, layout, phone])
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the saved before and after), then the selected room: `node scripts/shots.mjs --tag open --phone --url "/?stage=plan" --eval "__toyStore.getState().selectRoom(__toyStore.getState().layout.rooms.find((r) => r.kind === 'living').id)" --focus room-controls --note "the selected room's bar wraps inside the screen; the name reads whole"`, then the desktop: `node scripts/shots.mjs --tag desk --url "/?stage=plan" --click room-tag --focus room-controls --same --note "the desktop close-up bar stays one row"`. Open the three compare pngs in `docs/local/evidence/phone-room-bar/`:
  - after: the bar is a rounded glass box on two rows, both edges inside the screen: "← Back", "Living room", the three light glyphs and the swap glyph on the first row, "Clear 1" centred on the second. Its top edge is below the rail of tiles (Decor ... Shop), not over their labels. Before: one row cut at the left edge ("ack").
  - open after: "Living room", "Look in" and the light glyphs on the first row, "Clear 1" and the close X on the second, inside the screen. Before: "oom" cut at the left.
  - desk (`--same`): the desktop bar is one row, as before.
- **Watch out:**
  - Step 1 adds one rule inside the existing phone block, before its closing `}`; the Find includes that `}` so the rule lands inside the block. Do not add a new `@media` block.
  - `--r-pill` is a large radius; on two rows it would make an oval, so the phone rule sets 22 px on purpose.
  - Keep the dependency list of the `useLayoutEffect` exactly as written, with `phone` last; the hook rules lint fails without it.
  - The band's `top` only holds the pill below the rail; it does not move a pill that already stands lower.
- **Do not touch:** `src/ui/AnchorFrame.tsx`, `src/ui/anchorBridge.ts`, `src/ui/media.ts`, the desktop rules in `src/ui/tags.css`.
- **Stop and set the row to `blocked` if:** any Find in steps 2-6 does not match exactly once (`grep -cF` prints 1), or the tags.css phone block does not end with `.tag__seg button { padding: 0 10px; }` then `}`.
- **Done when:** at 390x844 after `room-tag`, the close-up's bar shows "Back" whole and both of its edges inside the screen, below the rail.
- **Report:** row id `phone-room-bar`; lane `lane/phone-room-bar`; commit hash; evidence `docs/local/evidence/phone-room-bar/` (compare.png, compare-open.png, compare-desk.png); not verified: a close-up with "Push it back" and a long room name together (three rows are possible; they still fit inside the screen).
