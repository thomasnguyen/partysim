# Tasks: Room close-up

## 1. Store field and action

- [ ] Add `focusRoomId: string | null` to `PartyState` in `src/state/store.ts`.
- [ ] Add `focusRoom: (id: string | null) => void` action that sets `focusRoomId`.
- [ ] On house change (`setLayout`), clear `focusRoomId`.

_Requirements: store field, action, cancel on house change._

## 2. Camera room mode

- [ ] In `src/scene/CameraRig.tsx`, add `room` as a fourth mode alongside `orbit`, `focus`, `trailer`, `out`.
- [ ] Compute the room shot: center on `roomCenter(room)`, 2x home zoom, polar 4° steeper, azimuth nudged 5° toward longest wall.
- [ ] Transition to `room` mode when `focusRoomId` is set; transition back to `orbit` when cleared.
- [ ] Cancel room mode on editor open, trailer start, house change, seek/restart.

_Requirements: camera punch-in, duration, easing, cancel conditions._

## 3. Dimming via shared env

- [ ] In `src/scene/env.ts`, add `roomDim: number` (0 = no dim, 1 = full dim) and `roomBright: number` (inverse, for focused room).
- [ ] In `CameraRig`, when entering room mode, animate `roomDim` from 0 to 1 over 0.5 s; when exiting, animate back.
- [ ] Export `roomDim` from `env.ts` for materials to read.

_Requirements: dimming value, animation timing._

## 4. House and furniture dimming

- [ ] In `src/scene/House.tsx`, pass `roomDim` to floor materials; dim floors not in focused room.
- [ ] In `src/scene/Furniture.tsx`, dim furniture meshes not in focused room.

_Requirements: house dims, furniture dims per room._

## 5. Props and crowd dimming

- [ ] In `src/scene/props/PropsLayer.tsx`, dim props not in focused room.
- [ ] In `src/scene/Crowd.tsx`, dim guest instances not in focused room.

_Requirements: props dim, guests dim per room._

## 6. Yard dimming

- [ ] In `src/scene/Yard.tsx`, dim all yard geometry (fence, lawn, path, trees, pergola, drinks) during any room close-up.

_Requirements: yard dims during close-up._

## 7. Room tag trigger and label

- [ ] In `src/ui/RoomTags.tsx`, on tap call `focusRoom(room.id)` if not already focused; if same room is focused, call `focusRoom(null)`.
- [ ] While `focusRoomId` matches the room, show "Back" instead of "{room.name} +".

_Requirements: trigger punch-in, tap again to exit, label change._

## 8. Cancel on outside click and Escape

- [ ] In `src/ui/RoomTags.tsx` or a canvas click handler, call `focusRoom(null)` when clicking empty canvas.
- [ ] Add Escape key handler to call `focusRoom(null)` when in close-up.

_Requirements: tap outside or Escape to exit._

## 9. Verify: both sample houses

- [ ] Start dev server on port 5203, open `http://localhost:5203` at 1440x900.
- [ ] For each room in Corner Cottage: tap the room tag, wait for punch-in, verify the room is framed and the rest dimmed, tap again to exit.
- [ ] Repeat for Long Bungalow (switch house via plan picker).
- [ ] Run perf probe at `?perf` during a close-up: confirm renderMs under 6 ms.

_Requirements: acceptance test, perf budget._
