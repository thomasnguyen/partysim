# decor-room-phrase: the Decor tray's notes say "the dining room", not "the dining"
- **Why:** the house the app boots with has a room named "Dining". The Flow sentence, the guest card and the feed already say "the dining room" through the shared `roomPhrase` helper (row room-phrase), but four notes the Decor tray writes still lower-case the bare name: "Dropped a pumpkin in the dining", "Flicker in the dining at 8:09 pm", "Cozy: the dining" and the replay's "The same night replays with the dining cozy." This row sends those four through `roomPhrase` too.
- **Size:** S (four files, one line and one import each) · **After:** none · **Overlaps lane:** none of the drafts edit these lines; `src/ui/BuildRail.tsx` is edited by other rows in other places (tray-undo, rail-escape, feed-under-panels, phone-decor-fit), so merge it last if a hunk is near line 5 or 86.
- **Seen on 2026-11-25 (main e0b073b):** `/?stage=plan`, `seekParty(90)`, `rail-decor`, a flicker scare and a cozy brush stroke put on the Dining room, then a pumpkin dropped in it: the tray's toy hint reads "Dropped a pumpkin in the dining Undo", the scare hint "Flicker in the dining at 9:34 pm", the light hint "Cozy: the dining", and the replay note over the house "The same night replays with the dining cozy." (Room tags read "Dining"; the Flow sentence reads "The dining room backs up around 10 pm".)
- **Read first:**
  - `src/layout/derive.ts` lines 277-284 (read only): `roomPhrase(name)` lower-cases a room's name and adds "room" after a bare word such as "Dining" (`BARE_ROOM`). `src/insight/analyze.ts` line 154 and `src/ui/guestStory.ts` line 10 already use it.
  - `src/ui/BuildRail.tsx` line 5: `import type { PropKind } from '../layout/types'`, and line 86 (the dropped toy's note):
    ```tsx
        setDropped({ text: `Dropped a ${TOYS.find((t) => t.kind === p.kind)?.one ?? p.kind} in the ${room?.name.toLowerCase() ?? 'room'}`, id: p.id })
    ```
  - `src/state/scareActions.ts` line 5: `import { alongWall, roomAt } from '../layout/derive'`, and line 83: ``const where = room ? `the ${room.name.toLowerCase()}` : 'the yard'``.
  - `src/state/lightBrush.ts` line 5: `import type { RoomLight } from '../layout/types'`, and line 76 (the light hint's room list): ``const names = ids.map((id) => s.layout.rooms.find((r) => r.id === id)?.name.toLowerCase() ?? '').filter(Boolean)``.
  - `src/state/roomLightBeat.ts` line 8: `import { roomCenter } from '../layout/derive'`, and line 82: `const names = rooms.map((r) => r.name.toLowerCase())` (read by the replay's `label` and `plain` on lines 98-99).
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --wait 12000 --eval "__toyStore.getState().seekParty(90)" --eval "new Promise((r) => setTimeout(r, 3000))" --click rail-decor --eval "(() => { const s = __toyStore.getState(); const r = s.layout.rooms.find((x) => x.name.toLowerCase() === 'dining'); s.setActiveProp('pumpkin'); s.placeProp(r.id, r.x + r.w / 2, r.y + r.d / 2); s.setActiveProp(null) })()" --focus tray-decor --note "the toy hint reads Dropped a pumpkin in the dining room" --only before`
- **Steps:**
1. `src/ui/BuildRail.tsx`. Find:
```tsx
import type { PropKind } from '../layout/types'
```
Replace with:
```tsx
import { roomPhrase } from '../layout/derive'
import type { PropKind } from '../layout/types'
```
2. `src/ui/BuildRail.tsx`. Find:
```tsx
in the ${room?.name.toLowerCase() ?? 'room'}`, id: p.id })
```
Replace with:
```tsx
in the ${room ? roomPhrase(room.name) : 'room'}`, id: p.id })
```
3. `src/state/scareActions.ts`. Find:
```ts
import { alongWall, roomAt } from '../layout/derive'
```
Replace with:
```ts
import { alongWall, roomAt, roomPhrase } from '../layout/derive'
```
4. `src/state/scareActions.ts`. Find:
```ts
  const where = room ? `the ${room.name.toLowerCase()}` : 'the yard'
```
Replace with:
```ts
  const where = room ? `the ${roomPhrase(room.name)}` : 'the yard'
```
5. `src/state/lightBrush.ts`. Find:
```ts
import type { RoomLight } from '../layout/types'
```
Replace with:
```ts
import { roomPhrase } from '../layout/derive'
import type { RoomLight } from '../layout/types'
```
6. `src/state/lightBrush.ts`. Find:
```ts
  const names = ids.map((id) => s.layout.rooms.find((r) => r.id === id)?.name.toLowerCase() ?? '').filter(Boolean)
```
Replace with:
```ts
  const names = ids.map((id) => s.layout.rooms.find((r) => r.id === id)?.name ?? '').filter(Boolean).map(roomPhrase)
```
7. `src/state/roomLightBeat.ts`. Find:
```ts
import { roomCenter } from '../layout/derive'
```
Replace with:
```ts
import { roomCenter, roomPhrase } from '../layout/derive'
```
8. `src/state/roomLightBeat.ts`. Find:
```ts
  const names = rooms.map((r) => r.name.toLowerCase())
```
Replace with:
```ts
  const names = rooms.map((r) => roomPhrase(r.name))
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the scare and light hints:
  - `node scripts/shots.mjs --tag scare --url "/?stage=plan" --wait 12000 --eval "__toyStore.getState().seekParty(90)" --eval "new Promise((r) => setTimeout(r, 3000))" --click rail-decor --eval "(async () => { const m = await import('/src/state/scareActions.ts'); const r = __toyStore.getState().layout.rooms.find((x) => x.name.toLowerCase() === 'dining'); m.placeScare('flicker', r.x + r.w / 2, r.y + r.d / 2) })()" --focus tray-decor --note "the scare hint reads Flicker in the dining room at ..."`
  - `node scripts/shots.mjs --tag light --url "/?stage=plan" --wait 12000 --eval "__toyStore.getState().seekParty(90)" --eval "new Promise((r) => setTimeout(r, 3000))" --click rail-decor --eval "(async () => { const lb = await import('/src/state/lightBrush.ts'); const r = __toyStore.getState().layout.rooms.find((x) => x.name.toLowerCase() === 'dining'); lb.useLightBrush.getState().hold('cozy'); lb.beginStroke(); lb.paintRoom(r.id); lb.endStroke() })()" --focus tray-decor --note "the light hint reads Cozy: the dining room"`
  - Open `docs/local/evidence/decor-room-phrase/compare.png`, `compare-scare.png` and `compare-light.png`. After: "Dropped a pumpkin in the dining room", "Flicker in the dining room at 9:3x pm", "Cozy: the dining room"; before: "… in the dining", "Flicker in the dining at …", "Cozy: the dining". Everything else in the tray (tiles, the other hints) is unchanged.
- **Watch out:**
  - Step 2's Find is the tail of line 86 only; the start of that line (from `setDropped` to `?? p.kind}`) stays as it is.
  - In step 6, `.map(roomPhrase)` passes the function itself; `roomPhrase` takes one string and ignores the extra arguments `map` hands it. Keep `.filter(Boolean)` before it so a missing room never becomes "room".
  - `roomPhrase` already lower-cases; do not add `.toLowerCase()` around it.
  - The `/src/state/…ts` imports in the check shots only work on the dev server (shots.mjs runs one); they reach the same module the app uses. Each hint stands about 5 seconds, so keep the placing `--eval` as the last step of each shot.
  - Other `.toLowerCase()` room names (`src/ui/ShopList.tsx` line 176, `src/ui/PlacePanel.tsx` line 147) are not this row.
- **Do not touch:** `src/layout/derive.ts`, `src/ui/ShopList.tsx`, `src/ui/PlacePanel.tsx`, `src/ui/ReplayNote.tsx`.
- **Stop and set the row to `blocked` if:** any Find does not match exactly once (`grep -cF` on its first line prints 1), or no room is named "Dining" on the house the shots boot with (the evals then throw; say which rooms there are).
- **Done when:** after dropping a pumpkin in the Dining room the Decor tray reads "Dropped a pumpkin in the dining room".
- **Report:** row id `decor-room-phrase`; lane `lane/decor-room-phrase`; commit hash; evidence `docs/local/evidence/decor-room-phrase/` (compare.png, compare-scare.png, compare-light.png); not verified: the replay note's wording on screen ("The same night replays with the dining room cozy.", seen in the dry run behind the open tray), which uses step 8's names.
