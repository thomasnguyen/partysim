# Requirements: Room close-up

## EARS form

**When** a host taps a room tag in the 3D house,
**If** the party is live and no other modal is open,
**Then** the camera shall punch in to frame that room at toy scale, the rest of the house shall dim, and the room's furniture, props and guests shall remain visible at full brightness.

**When** the camera is in a room close-up,
**If** the host taps the room tag again, or taps outside the room, or presses Escape, or the party ends,
**Then** the camera shall glide back to the home view and the house shall return to full brightness.

**When** the host switches house, opens the editor, starts the trailer, or a seek moves the clock,
**If** a room close-up is active,
**Then** it shall cancel and return the camera to the home view.

## Acceptance

Every room in both sample houses (Corner Cottage and Long Bungalow) has a framed close-up at 1440x900 desktop. The frame budget holds while in close-up: renderMs under 6 ms, no new draw calls.

## Scope

- In scope: camera punch-in to room center, dimming of non-room geometry, tap-out to return, cancel on stage/edit/trailer change.
- Out of scope: phone (same behavior, tested only on desktop), per-guest highlighting, zoom or pan within the close-up, persisting the close-up state.

## Dependencies

- `src/scene/CameraRig.tsx`: camera modes (orbit, focus, trailer). Adds `room` mode.
- `src/ui/RoomTags.tsx`: triggers the punch-in on tap.
- `src/state/store.ts`: `focusRoomId` field, `focusRoom` action.
- `src/scene/env.ts`: `roomDim` value for dimming.
- `src/scene/House.tsx`, `src/scene/Yard.tsx`, `src/scene/Furniture.tsx`, `src/scene/props/PropsLayer.tsx`, `src/scene/Crowd.tsx`: read `roomDim` to dim non-focused geometry.
