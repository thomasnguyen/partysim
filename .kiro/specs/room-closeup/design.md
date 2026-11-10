# Design: Room close-up

## State

`closeUpRoomId: string | null` in `useToy` (beside `selectedRoomId`), set with `closeUpRoom(id)`.

- `closeUpRoom(id)` selects the room too and clears `focusEventId`; `closeUpRoom(null)` drops the selection if it
  was the framed room, so Back lands on the closed pill again.
- `selectRoom(id)` during a close-up moves it to that room; `selectRoom(null)` (a guest picked) keeps the shot.
- Cleared by `houseReset`, `previewHouse`, `setStage`, `setEditing`, `setCinematic(true)`, `selectAttraction(true)`,
  `focusEvent(id)`. `placeProp` carries it to the toy's room.

## Camera (`scene/CameraRig.tsx`)

The close-up is the existing `focus` mode with a room as its subject (`st.roomId`) instead of an event
(`st.focusId`). It reuses the punch-in's glide (1.1 s in on `easeInOutSine`, the zoom landing on `easeOutCubic`, 1.4 s
out), its hand-off to a wheel or drag (`take()` also clears `closeUpRoomId`), its cancel on the editor, the trailer
and an arrival. A room asked for wins over follow.

`roomShot`: home azimuth, polar `ROOM_POL` (6° more overhead than home, to see over the near walls). The room's box
(footprint grown to the wall centre lines, `FLOOR_Y` to `WALL_DEFAULTS.height`) is fitted into `ROOM_BAND`
(x 0.2–0.86, y 0.24–0.8 of the screen: clear of the rail, the clock, the vibe pill and the timeline, with headroom
for the tag), zoom clamped to 1.5x–2.55x home (the orbit's own limit is 2.6x).

## Dimming (`scene/roomVeil.ts` + `ui/RoomTags.tsx`)

Not through materials: the house, furniture, props and crowd share materials across rooms, so a per-room dim would
mean new materials or shader patches and new draw calls. Instead a veil:

- RoomTags renders one full-screen `<svg class="closeup-veil">` in the HUD at `z-index: -1` (over the canvas, under
  every pill), one `<path fill-rule="evenodd">`, night ink at 0.7 alpha, the whole svg blurred 10 px so the edge is
  light, not a cut.
- Each frame, after the rig places the camera, `drawRoomVeil` projects the room box's 8 corners, wraps their convex
  hull (gift wrap, preallocated arrays), and writes `d` and opacity only when they change. Fade 0.6 s in and out.
- Cost: zero draw calls, zero materials, no shader change; one attribute write per frame only while the camera moves.

## Tag

In a close-up the tag shows `Back · Room name · Lights · Clear N` (`room-back`); out of one, the open controls gain
`Look in` (`room-closeup`). The anchor height in a close-up comes from `closeUpTagHeight`: the height over the
room's centre whose screen point clears the back wall's top, so the pill floats above the room like a title; the
tether and dot are hidden there (they would point at air). Escape leaves the close-up before Hud's own Escape.

## Test ids

`room-tag` (now frames the room), `room-controls`, `room-closeup` (new), `room-back` (new), `room-light`,
`room-clear`.
