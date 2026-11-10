# Design: Room close-up

## Camera move

The close-up reuses the existing focus machinery (event punch-in) with a new mode: `room`. The shot frames the room's center at 2x home zoom, the camera slightly higher (polar angle 4° steeper), and the azimuth nudged 5° toward the room's longest wall so the furniture reads.

- Duration: 1.1 s in (same as event focus), 1.4 s out (same as event out).
- Easing: `easeInOutSine` for the move, with the last 10% snapping on `easeOutCubic` for the landing.
- Reduced motion: hold at the home view, only the dim changes.

## Dimming

While a room is framed, everything outside that room dims to 40% brightness. This is achieved through a new `env.roomDim` value (0 = no dim, 1 = full dim). Shared materials in the scene read this via a uniform:

- House walls, floors, trim: dimmed.
- Furniture in other rooms: dimmed.
- Props in other rooms: dimmed.
- Guests in other rooms (or outside): dimmed.
- Yard (fence, lawn, path, trees, pergola, drinks table): dimmed.
- The framed room's furniture, props, guests: full brightness.
- The attraction (reaper): dimmed unless the close-up is the yard (no room has id 'yard', so this is always dimmed).

The dimming uses material brightness (uniform `brightness` on shared materials), not a post effect, to stay within the draw call budget. No new meshes, no new passes.

## Store

New field in `ToyState`:

```ts
focusRoomId: string | null
focusRoom: (id: string | null) => void
```

This mirrors `focusEventId`. Setting it triggers the camera transition. Clearing it returns to orbit mode.

## Cancel conditions

The close-up cancels (returns to orbit, clears `focusRoomId`) when:

1. `focusRoom(null)` is called (tap the tag again, tap outside, Escape key).
2. The editor opens (`editing` becomes true).
3. The trailer starts (`cinematic` becomes true).
4. The house changes (`layout` changes).
5. A seek or restart (`generation` bumps or `seekTo` is set).

## Interaction

- Tapping a room tag when not in close-up: starts the close-up.
- Tapping the same room tag while in close-up: exits.
- Tapping a different room tag: switches to that room (glide, not jump).
- Clicking empty canvas (no room, no prop, no event): exits.
- Escape key: exits.

The room tag itself stays visible and clickable during the close-up, showing "Back" instead of "Living room +".

## Test ids

- `room-tag`: unchanged, but while in close-up shows "Back" text.
- `room-controls`: unchanged.

## Files

| File | Change |
|---|---|
| `src/state/store.ts` | Add `focusRoomId`, `focusRoom`. |
| `src/scene/CameraRig.tsx` | Add `room` mode, compute room shot, handle transitions. |
| `src/scene/env.ts` | Add `roomDim`, `roomBright` (inverse, for the focused room). |
| `src/scene/House.tsx` | Read `roomDim` on floor materials; pass to child floors. |
| `src/scene/Furniture.tsx` | Dim furniture not in focused room. |
| `src/scene/props/PropsLayer.tsx` | Dim props not in focused room. |
| `src/scene/Crowd.tsx` | Dim guests not in focused room. |
| `src/scene/Yard.tsx` | Dim yard geometry during close-up. |
| `src/ui/RoomTags.tsx` | Trigger `focusRoom` on tap; show "Back" during close-up. |
