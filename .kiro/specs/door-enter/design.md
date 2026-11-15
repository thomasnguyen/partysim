# Design: the invite is a door you enter

## Overview

A guest link boots `GuestPage` (`src/ui/Invite.tsx`). This feature puts a door layer in front of it. The layer
shows the guest's name over the host's front door in the 3D night scene. One tap swings the door leaf open,
the camera moves through the doorway, and the trailer starts. The existing guest card appears after the trailer,
unchanged.

The feature adds three things: a store flag that says the door is the current screen, a camera shot that frames
the door, and a swing driven by the door leaf's rotation. The trailer and the guest card are reused as they are.

## Code facts this design relies on

- Guest boot: `isGuestBoot()` in `src/ui/inviteLink.ts:62` checks `?invite=1`. `readLink()` (`inviteLink.ts:63-72`)
  gives `{ to, date, startMin, events }`. `src/main.tsx` lazy-loads `GuestPage`.
- Name: `partyDb.me()` (`src/party/db.ts:91-101`) returns the `?to` name first.
- `GuestPage` (`src/ui/Invite.tsx:224-264`): its effect (`233-253`) calls `setHaunt(1)` and `setFollow(false)`. Then, 2200 ms
  after the `hauntplan:scene-ready` event (or at once if `window.__sceneReady` is set), it calls `seekParty(150)`
  (10:30 pm). It renders `<div className="guest" data-testid="guest-page">` around `<GuestCard live/>`, then `<Cinematic/>`.
- `GuestCard` (`Invite.tsx:61-136`): the poster, and the button at `:93` with `data-testid="guest-trailer"`,
  which calls `useTrailer.getState().play(false)`. This stays.
- `.guest` is `pointer-events: none` (`src/ui/invite.css:205`). The door layer sets `pointer-events: auto` on itself.
- Trailer: `play(false)` (`src/trailer/store.ts`) sets `cinematic` through `useToy.setCinematic(true)`. While it plays,
  `.guest.is-hidden` fades the page out. A tap on `.cine` skips it (`src/ui/Cinematic.tsx:137`). At 22 s it ends and the
  page fades in. `session.begin()` in the same file may seek the party to a show minute when the party clock is outside
  50 to 320 min, and it sets `haunt` to 1. It restores the party clock on exit.
- Audio: `src/audio/sfx.ts:225-238` installs capture-phase `pointerdown`, `touchend` and `keydown` listeners. They call
  `unlock` (`:122-127`) for any target. `data-sfx` picks the foley (`sfx.ts:37-48`).
- The 3D front door: `FrontDoor` in `src/scene/Features.tsx:29-160`, built from `frontDoor(layout)` (`src/layout/derive.ts:89`).
  Position is `frameOf(layout, d.wall)` (`src/scene/buildHouse.ts:66`, outward normal `nx`, `nz`) plus
  `wallPoint(f, opening.at, 0, mid)` (`src/scene/geometry.ts:212`). Facing is `yaw = atan2(f.nx, f.nz)`. Height is
  `opening.height ?? 2.05`.
- The door leaf is its own group (`Features.tsx:130`): `position=[door.ih2, FLOOR_Y, door.depth/2+0.01]`,
  `rotation={[0, 0.62, 0]}`. It is hinged on local +x. It has no ref yet.
- Plan-space alternative: `openingPoint(layout, 'front')` (`derive.ts:107`) with `toWorld` (`derive.ts:7`).
- Camera: `src/scene/CameraRig.tsx`, orthographic. Modes `orbit | focus | out | trailer | ink`. The state `st` is at
  `:242-282`, `aim()` at `:381-647`. The room close-up uses `closeUpRoomId`, `roomShot()` (`:181`), read at `:447-451`,
  eased at `:578-609` with `FOCUS_IN_S` 1.1 s and `easeInOutSine`. Reduced motion jumps (`u = 1`). Focus needs
  `store.phase === 'live'`, which is set 1.3 s after load.
- Trailer flight (`CameraRig.tsx:387-400`): the flight blends from `s.opener ?? s.home` (`:576`) over 1.5 s.
  `place()` is in `src/trailer/framing.ts:169`.
- Phone: `src/ui/invite.css:301-302` scales the canvas `translateY(-6%) scale(1.14)` while `.guest` is visible.
- Reduced motion: `useToy.getState().reducedMotion`, read once at load. Tokens in `src/index.css:42-50` (`--ease-glide`,
  `--dur-hero` 900 ms). The global reduced rule is `index.css:257-261`.

## Architecture

```
GuestPage (boot, ?invite=1)
  │ sets useToy.doorShot = true   (the store flag)
  ▼
DoorLayer (new, Invite.tsx or a sibling file)            CameraRig.tsx
  name + "Tap the door"                                    doorShot() holds the door framing while doorShot is set
  tap ─▶ useDoor.open()  ─────────────────────────────▶    on open: ease to the doorway (or cut), set s.opener
  │                                                        to the door shot so the trailer flight continues
  │ 0.8 s later: useTrailer.play(false)                   
  ▼                                                       
Features.tsx FrontDoor leaf group (ref)                   
  useFrame: rotation.y from 0.62 to ~1.9 over ~0.9 s      
```

The door's open state lives beside the scene state in `src/state/door.ts`, so
the swing and the layer share it without the main store growing. The main store gets one field only:
`doorShot: boolean`, the flag the camera reads. The door store holds `phase: 'closed' | 'opening' | 'open'` and
`openedAt` (performance.now() at the tap, 0 when closed).

Read the stores inside `useFrame` with `useX.getState()`, never with a hook. Do not `setState` inside `useFrame`.

## Components and interfaces

### 1. Store

`src/state/store.ts`: add `doorShot: boolean` and `setDoorShot(on: boolean)`. Default false. The host never sets it.

`src/state/door.ts`:

```ts
// the guest's front door: closed until the tap, then swinging, then open
export type DoorPhase = 'closed' | 'opening' | 'open'
interface DoorState {
  phase: DoorPhase
  openedAt: number          // performance.now() at the tap, 0 when closed
  open: () => void          // no-op unless phase is 'closed'
  reset: () => void         // used only by tests of the flow in dev, never by a guest
}
export const useDoor = create<DoorState>(...)
```

`open()` sets `phase` to `'opening'` and `openedAt` to `performance.now()`. The swing takes `SWING_S = 0.9`. When the
swing ends (`useFrame` sees `now - openedAt >= SWING_S`), the scene sets `phase` to `'open'`. The trailer starts 0.8 s
after the tap (see `DoorLayer`). Under reduced motion `open()` sets `phase` to `'open'` at once.

### 2. Camera: `CameraRig.tsx`

- `doorShot()`: a shot built like `roomShot()` (`:181`). It looks at the front door's world point from the front path,
  at night. The distance is set so the door fills about 45% of the screen height in an orthographic view. The shot
  returns the same type `roomShot()` returns, so `aim()` and `place()` can use it.
- `aim()`: when `useToy.getState().doorShot` is true, and `useDoor` is `'closed'`, the camera holds `doorShot()`.
  When the phase is `'opening'`, the camera eases toward the doorway over `SWING_S`, using `easeInOutSine`. Reduced
  motion jumps (`u = 1`).
- On the tap, set `s.opener` to the door shot so the trailer flight begins where the camera is. This keeps the 1.5 s
  blend at `:576` from making a jump.
- `doorShot()` is only used when `store.phase === 'live'`. The host's stage 2 camera does not read `doorShot` at all,
  because it is `false` on the host.

### 3. Front door: `Features.tsx` (`FrontDoor`)

- Add a `ref` to the leaf group at `:130`.
- In `useFrame`, read `useDoor.getState()`. When `phase` is `'closed'`, set `rotation.y = 0.62`. When `phase` is
  `'opening'`, set `rotation.y = 0.62 + (1.9 - 0.62) * easeOutCubic(t)`, where `t = min(1, (now - openedAt)/SWING_S)`.
  When `phase` is `'open'`, set `rotation.y = 1.9`. Under reduced motion, set `1.9` at once.
- Do not allocate: the easing is a plain function on numbers.
- Host views: the door store's phase stays `'closed'`, so `rotation.y` stays at `0.62`. This is required by
  Requirement 8.3. Guard the effect with `useToy.getState().doorShot`, so a host view never reads a swing.

### 4. Door layer: `Invite.tsx` (and a `door.css` beside it)

- `GuestPage` renders `<DoorLayer name={link.to} />` first. It is shown while `useDoor` phase is `'closed'` or
  `'opening'`. It is removed from the DOM once `'open'` and the trailer has started (or, under reduced motion, at once).
- Markup: `<button type="button" className="door" data-testid="guest-door" data-sfx="cta" onPointerUp={...}>`. The
  button covers the screen. Its text is the name (clay title style, Nunito 900) and, beneath it, "Tap the door".
- `name` is `link.to` trimmed. When empty, the name line reads "You". Never render an empty string or `undefined`.
- The tap handler: call `useDoor.getState().open()`. Then `window.setTimeout(() => useTrailer.getState().play(false), 800)`
  (0 ms under reduced motion). Guard against a second tap: the button is `disabled` while the phase is not `'closed'`.
- CSS: `pointer-events: auto` on the layer. Its fade is opacity only, using `--dur-quick` under reduced motion, and
  `--dur-stage` otherwise. The name and hint are centred on the lower third in phone portrait.

### 5. Guest card

No change to `GuestCard` or its button. The card is still inside `.guest`, which is hidden while the trailer plays
and fades in when it ends. `guest-trailer` still calls `play(false)`. The door is not shown again after the first
open: `DoorLayer` is only mounted once per page load, and `useDoor` stays `'open'` for the rest of the page.

## Correctness properties

These are checked by looking (see the testing strategy). Each one is worded so a screenshot or a store read can
prove it or disprove it.

**Runnable coverage:** `node scripts/sim-props.mjs` does not cover this guest-page animation. Properties 1–7 are
checked by the stated phone and host runs, including a reduced-motion take; the script's simulation checks are not
evidence for this door.

1. **The door is the first screen.** On `/?invite=1&to=Mabel` at load, the door layer is visible, the guest card is
   not, and the cinematic flag is false.
2. **One tap is enough.** One tap on the door layer sets `phase` to `'opening'`, and the trailer's `cinematic` becomes
   true within 1.5 s of the tap.
3. **No second swing.** A second tap during `'opening'` does not reset `openedAt`.
4. **Swing and trailer agree.** The leaf rotation reaches 1.9 at `openedAt + 0.9 s` (within one frame), and the
   trailer starts at `openedAt + 0.8 s`. The trailer's first frame shows the house from the door shot, not the home view.
5. **Reduced motion cuts.** With `reducedMotion` true, the leaf is at 1.9 on the first frame after the tap, the camera
   has no interpolation, and the trailer starts within the same frame plus its own start.
6. **The replay still works.** After the trailer ends, `guest-trailer` on the card starts it again, and the door layer
   is not shown.
7. **Host views are unchanged.** On the host page, `doorShot` is false, the door phase stays `'closed'`, and the leaf
   stays at 0.62 rad.
8. **Names never break.** With no `to`, the layer shows "You". No string shows `undefined`, `null` or `NaN`.
9. **Dynamic paths allocate nothing.** The `FrontDoor` `useFrame` and `doorShot` evaluation create no arrays or objects
   per frame. Checked by reading the code, not by a test.

## Error handling

- **No front door in the layout.** `frontDoor(layout)` may return no door (for example, a plan with no front opening).
  Then `FrontDoor` renders nothing, `doorShot()` falls back to the house's home view, and the door layer still shows
  the name. The tap still starts the trailer after 0.8 s. The guest is never stuck on the layer.
- **Scene not ready.** If the tap comes before `window.__sceneReady`, the door layer still shows and the swing starts
  when the scene mounts. The trailer still starts at 0.8 s. The existing `seekParty(150)` at 2200 ms still runs.
- **Audio locked.** The tap unlocks audio through `sfx.ts`. If the browser refuses the unlock, the trailer still plays,
  muted. Nothing throws.
- **Double tap.** The button is `disabled` after the first tap, and `open()` is a no-op unless the phase is `'closed'`.
- **Unmount during the swing.** `DoorLayer` clears its timer on unmount, so the trailer does not start after the page
  is gone.
- **Missing name.** Shown as "You" (Requirement 1.4).

## Testing strategy

This repository has no test framework and none is wanted (`.kiro/steering/tech.md`). Verification is by building,
linting, and looking.

- **Build and lint:** `npm run check` after every task. It runs `tsc -b && vite build`, then oxlint with zero warnings.
  `npm run unused` before each commit.
- **Look at it:** `node docs/local/evidence/fleet/look.mjs --lane . --port <PORT> --path '/?invite=1&to=Mabel' --wait 9000 --shot <file>`,
  with `--phone` for 390x844. Use the port assigned to this session only.
  - The door screen at 390x844 and at 1440x900, with the name and hint fully visible.
  - Mid-swing, from a `--eval` read of `useDoor` and a screenshot taken during `'opening'`.
  - The first trailer frame after the hand-off (`window.__toyStore.getState().cinematic` true, the trailer on screen).
  - Reduced motion: the page emulated with reduced motion, the tap cuts, and no intermediate leaf angle is recorded.
  - Host stage 2 (`/?stage=plan`), compared to the screenshot taken before any change.
- **Probe:** `?perf` on the guest page, to confirm the swing adds no draw calls or per-frame allocation. Report the
  numbers only if measured in the session.
- **Rule:** every screenshot is opened and described in one line before its task is ticked. A screenshot that does not
  show the thing means the task is not done.
- **Not verified by any automated test:** the phone audio unlock on a real device. Say so in the report.
