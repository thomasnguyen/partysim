# rail-escape: Escape closes the open rail tray, last of all
- **Why:** Escape already puts a toy down, closes a room, a place panel, the shop sheet, a guest card and Jack, but the Decor, Events and Looks trays stay open however often it is pressed. The tray is the biggest thing on screen after the house, so the key that closes everything else should close it too, after whatever sits on top of it.
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/Hud.tsx` (stage-tab-order edits its `./Stages` import and the stage 1 and 3 branch; place-panel-gap edits one comment near `<PartyFeed />`; all are separate hunks)
- **Seen on 2026-11-12 (main 2087c35):** at `/?stage=plan`, clicking `rail-decor`, `rail-looks` or `rail-events` and pressing Escape leaves `tray-decor`, `tray-looks` or `tray-events` in the page. The tray's open state is `const [open, setOpen] = useState<Group>(null)` inside `src/ui/BuildRail.tsx`, which another session owns, so this brief closes it from the HUD's key handling by pressing the open tile.
- **Read first:**
  - `src/ui/Hud.tsx` line 3: `import { useToy } from '../state/store'`; lines 35-36: `/** the title settles in once per page load, not every time the hero remounts */` then `let settled = false`.
  - `src/ui/Hud.tsx` lines 76-88, the existing Escape handler (bubble phase), which the new one sits under:
    ```tsx
      // Escape puts a toy down, then closes the room, in that order.
      useEffect(() => {
        const key = (e: KeyboardEvent) => {
          if (e.key !== 'Escape') return
          const s = useToy.getState()
          if (s.editing) return
          if (s.activeProp) s.setActiveProp(null)
          else if (s.party.attractionSelected) s.selectAttraction(false)
          else if (s.selectedRoomId) s.selectRoom(null)
        }
        window.addEventListener('keydown', key)
        return () => window.removeEventListener('keydown', key)
      }, [])
    ```
  - `src/ui/BuildRail.tsx` (read only, do not edit): the tray tiles are `<button className={\`rail__tile${open === g ? ' open' : ''}...\`} onClick={() => toggleGroup(g)} aria-expanded={open === g} data-testid={testid ?? \`rail-${g}\`}>` for `decor`, `events` and `looks`; `rail-shop` and `rail-jack` also carry `aria-expanded`, so the selector names the three tray tiles by test id.
  - The other Escape handlers, all on `window`: `PlacePanel.tsx` (bubble, closes `usePlaces.open`), `GuestCard.tsx` (bubble, `useInspect.open(null)`), `ShopList.tsx` (bubble, the shop sheet), `RoomTags.tsx` (bubble, `closeUpRoom(null)`), `Timeline.tsx` (bubble, `selectEvent(null)` and its popovers), `Cohost.tsx` (capture, `stopImmediatePropagation`, closes Jack). A capture listener on `window` runs before every bubble listener on `window`, so the new handler reads the state before any of them has closed its thing.
  - Store fields read (all exist): `useToy` `editing`, `cinematic`, `activeProp`, `party.attractionSelected`, `selectedRoomId`, `closeUpRoomId`, `shopOpen`, `party.selectedEventId`; `usePlaces` `open` (`src/state/placeDecor.ts`); `useInspect` `id` (`src/state/inspect.ts`); `useCohost` `open` (`src/state/cohost.ts`). All three stores are already imported elsewhere in the HUD, so importing them here starts no new side effect.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click rail-decor --press Escape --note "Escape closes the Decor tray" --only before`
- **Steps:**
1. `src/ui/Hud.tsx`. Find:
```tsx
import { useToy } from '../state/store'
```
Replace with:
```tsx
import { useToy } from '../state/store'
import { usePlaces } from '../state/placeDecor'
import { useInspect } from '../state/inspect'
import { useCohost } from '../state/cohost'
```
2. `src/ui/Hud.tsx`. Find:
```tsx
/** the title settles in once per page load, not every time the hero remounts */
let settled = false
```
Replace with:
```tsx
/** the title settles in once per page load, not every time the hero remounts */
let settled = false
/** the rail tiles that open a tray beside the rail (BuildRail.tsx); the open one has aria-expanded="true" */
const TRAY_TILES = ['decor', 'events', 'looks'].map((g) => `[data-testid="rail-${g}"][aria-expanded="true"]`).join(', ')
```
3. `src/ui/Hud.tsx`. Find:
```tsx
      else if (s.selectedRoomId) s.selectRoom(null)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
```
Replace with:
```tsx
      else if (s.selectedRoomId) s.selectRoom(null)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  // Escape closes the open rail tray (Decor, Events or Looks) last of all: only when no toy is in hand and nothing else
  // is open. It listens in the capture phase, so it reads the state before the other Escape handlers close their things.
  // The tray's open state lives in BuildRail, so this presses the open tile: the same toggle a click runs.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const tile = document.querySelector<HTMLButtonElement>(TRAY_TILES)
      if (!tile) return
      const s = useToy.getState()
      if (s.editing || s.cinematic || s.activeProp || s.party.attractionSelected || s.selectedRoomId || s.closeUpRoomId || s.shopOpen || s.party.selectedEventId) return
      if (usePlaces.getState().open || useInspect.getState().id !== null || useCohost.getState().open) return
      tile.click()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [])
```
4. `docs/FEATURES.md` (the Decor + rooms "Drive it" line, about line 213). Find:
```md
(the canvas gets a placing cursor, Escape puts it down), then click a room in the 3D house.
```
Replace with:
```md
(the canvas gets a placing cursor, Escape puts it down; with nothing else open, Escape closes the Decor, Events or Looks tray, `ui/Hud.tsx`), then click a room in the 3D house.
```
- **Check:** `npm run check` passes and `npm run unused` reports nothing new. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then two more, one at a time:
  - `node scripts/shots.mjs --tag toy --url "/?stage=plan" --click rail-decor --click toy-pumpkin --press Escape --note "the first Escape only puts the pumpkin down: the tray stays open"`
  - `node scripts/shots.mjs --tag place --url "/?stage=plan" --click rail-decor --click place-tag-yard-front --press Escape --note "the first Escape closes the place panel only: the tray stays open"`

  Open `docs/local/evidence/rail-escape/compare.png` and check:
  - after: no tray beside the rail (no Pumpkins / Candles / Ghosts / Fog / Reaper / Speaker row), and no place tags with prices over the rooms. Before: the Decor tray is still open.
  - after: the Decor tile keeps a gold focus ring (the key press made focus visible); that is the browser's focus ring, not the open state.
  - unchanged: the rail tiles, the stepper, the Vibe pill, the party feed and the timeline sit where they were.
  - In `compare-toy.png`, after side: the Decor tray is still open (the first Escape only put the pumpkin down).
  - In `compare-place.png`, after side: the Decor tray is still open and no place panel shows on the right; the "Front yard" tag is still there.
- **Watch out:**
  - If the `vibe-escape` row is already on main (`grep -c "Escape closes the readout before anything else" src/ui/Vibe.tsx` prints 1), add one more line right after your `useCohost.getState().open) return` line, so an Escape that closes the Vibe readout does not also close the tray:
```tsx
      // the Vibe readout closes on its own Escape first (Vibe.tsx); its open state is local, so read the DOM
      if (document.querySelector('[data-testid="vibe-popover"]')) return
```
  - The new listener must be added with `true` (capture) in both `addEventListener` and `removeEventListener`; without it the place panel and the tray would close on the same key press.
  - `tile.click()` plays the tile's click sound through the delegated listener in `src/audio/sfx.ts`; that is intended (it is the same sound as closing it by mouse).
  - Not covered: if one of the timeline's own popovers (the add menu, the night panel, the tally) is open together with a tray, one Escape closes both. Their state is local to `Timeline.tsx`; leave it.
  - Run one `shots.mjs` at a time. In zsh, type each `--press` and its value as separate words; never put `--press Escape` in one variable (zsh does not split it, and the steps are silently dropped).
  - Step 4's Find is the middle of one long line; that is fine, it matches once. Check it with `grep -cF -e "Escape puts it down), then click a room" docs/FEATURES.md` (prints 1).
- **Do not touch:** `src/ui/BuildRail.tsx`, the existing Escape handler in `Hud.tsx` (lines 76-88), `src/ui/PlacePanel.tsx`, `src/ui/GuestCard.tsx`, `src/ui/ShopList.tsx`, `src/ui/Cohost.tsx`, `src/ui/Timeline.tsx`, `src/audio/sfx.ts`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once in `src/ui/Hud.tsx`; `grep -n "aria-expanded={open === g}" src/ui/BuildRail.tsx` finds nothing (the tray tiles changed); or a store field named above is missing (the build will fail on it).
- **Done when:** at `/?stage=plan`, Escape closes an open `tray-decor`, `tray-events` or `tray-looks`, but only after a toy in hand or an open place panel has been closed by the press before.
- **Report:** row id `rail-escape`; lane `lane/rail-escape`; commit hash; evidence `docs/local/evidence/rail-escape/` (compare.png, compare-toy.png, compare-place.png); not verified by screenshot: the Events and Looks trays (checked in a script on 2087c35 with the change applied: both close), a guest card open over a tray, and Jack's panel (it never shares the screen with a tray).
