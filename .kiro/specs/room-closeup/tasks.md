# Tasks: Room close-up

- [x] 1. Store: `closeUpRoomId` and `closeUpRoom(id)`; `selectRoom` glides between rooms in a close-up; cleared on
  house change, house preview, stage, editor, trailer, reaper pick and an asked event. _Req 1, 7, 8_
- [x] 2. Camera: the room as a subject of the `focus` mode (`st.roomId`), `roomShot` fitting the room box into
  `ROOM_BAND` at 1.5x–2.55x home, a room asked for winning over follow, `take()` ending the close-up. _Req 1, 4, 6, 9, 10_
- [x] 3. Veil: `scene/roomVeil.ts` projects the room box each frame and writes the hull into the HUD's veil path,
  fading 0.6 s; the svg and its CSS in `RoomTags` / `tags.css`. _Req 3, 6_
- [x] 4. Tag: the pill frames the room; the open controls gain Look in; in a close-up Back leads, the tag rides
  over the back wall without its tether; Escape leaves the close-up. `Back` glyph in `icons.tsx`. _Req 1, 2, 5, 6_
- [x] 5. Look: close-ups of all 4 Corner Cottage rooms and all 6 Long Bungalow rooms at 1440x900, the return, the
  glide in and out, Escape, wheel, room to room. Evidence in `docs/local/evidence/room-closeup/`.
- [x] 6. Perf: probe home vs close-up, same house, minute and guest count. renderMs 1.45–1.49 home, 1.38–1.41 in
  close-up; calls 362 home, 329 in close-up.
- [x] 7. `npm run check` with zero warnings; `npm run unused` reports nothing new.
