# Design Document

## Overview

A lights-out hunt gets a start: the first leg of each hunter is a dash into the nearest room. Three pieces in
`src/sim/world.ts`, one number in `src/sim/tuning.ts`; nothing above the sim changes.

## Architecture

```
evalEvents (style-'none' event starts)
   │ noneDark = twistOf(none)?.fx === 'lights-out'; huntLegs.fill(0)
   ▼
goHunt(i) ── first leg && noneDark ──▶ nearestRoomPoint(i) ──▶ goal in the nearest room
   │            otherwise ───────────▶ huntPoint()          (unchanged)
   ▼
followPath: speed × HUNT_SCRAMBLE while scrambling(i)
separate:   two scrambling hunters skip each other (as homeward guests already do)
```

## Components and Interfaces

- `huntLegs` (one row in `FIELDS`, `Uint8Array`, spawn 0): 0 not yet set off, 1 dashing in, 2 searching; reset with
  `noneRole` when the style-`none` event changes. `goHunt` sets 1 when it dashes, else 2.
- `noneDark` (world-level boolean): the style-`none` event under way has the `lights-out` fx (`twistOf` from `sim/games.ts`),
  re-read whenever that event object changes (`noneEv`), so a twist picked mid-hunt takes effect on the next step.
- `noneAt`: the hunt's start minute. `goHunt` dashes only while `minute - noneAt < HUNT_DASH_WINDOW` (3), so a hunter
  freed from the drinks line ten minutes in searches at a walk instead of sprinting alone.
- `nearestRoomPoint(i)`: the room whose rectangle is nearest the guest (straight line), then a random reachable,
  unblocked spot inset `HUNT_INSET` inside it (12 tries through the world `rng`). Spread over the room, not at its nearest
  edge, so the first in do not stand in the doorway the rest come through. Returns false when nothing is found, and
  `goHunt` falls back to `huntPoint`.
- `scrambling(i)`: `noneDark && huntLegs[i] === 1 && purpose[i] === PURPOSE.wander && isHunter(i)`.
- `followPath`: speed multiple is 1.35 for an event, `HUNT_SCRAMBLE` while scrambling, else 1 (unchanged otherwise).
- `separate`: a pair of scrambling hunters is skipped, like the homeward stream.

## Data Models

`HUNT_SCRAMBLE = 2.8` and `HUNT_DASH_WINDOW = 3` in `src/sim/tuning.ts`. A party minute is one sim second (`MINUTES_PER_SECOND`), so "3 party
minutes" leaves about 3 s of walking; at a 0.9 to 1.3 m/s walk a hunter dashes at 2.5 to 3.6 m/s and covers 8 to 11 m.
Measured: 1.8 left the owner's house at 23 % (6/26), 2.4 at 31 % (8/26) for seed 1031.

## Correctness Properties

**Runnable coverage:** `node scripts/sim-props.mjs` checks the base pure-world replay only; it does not arrange and
seek a hunt, so it is not evidence for Properties 1–3. The recorded hunt runs below check Properties 1 and 3; the
before-and-after fingerprint comparison checks Property 2. The dash itself is checked by looking.

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: The house fills as the lights go out

*For any* of the owner's house, Corner Cottage and Long Bungalow, with 50 guests and seed 1031 or 7, a scavenger hunt with the Lights out twist at its `at` minute, the count of guests reading `DOING.hunting` who are Inside at `at + 3` is at least a third of `summary().attending`.

**Validates: Requirements 1.1, 1.2, 1.3, 1.7**

### Property 2: Other nights replay unchanged

*For any* of the three houses and seeds 1031 and 7, the Night_Fingerprint at minutes 30, 90, 115, 150, 200 with no hunt, and at `at + 3`, `at + 10`, `at + 30` with a classic hunt, equals the one from commit `ebdc76b`.

**Validates: Requirements 2.1, 2.2**

### Property 3: Same seed, same dash

*For any* house and seed, two seeks to the same minute of the same lights-out night give the same Night_Fingerprint.

**Validates: Requirements 2.3**

## Error Handling

No reachable room (a house with no rooms, or all walled off): `nearestRoomPoint` returns false and the hunter walks to
`huntPoint`'s yard fallback. A hunter busy when the hunt begins gets the dash when it first calls `goHunt`.

## Testing Strategy

No test framework (AGENTS.md). `docs/local/evidence/hunt-indoors/measure.mjs` boots the dev server, sets the seed and 50
guests, reads the world through `simFrame` and `inspect`, and writes JSON: Property 1 at `+3`, Property 2 against the same
script run on `ebdc76b`'s `world.ts` and `tuning.ts`, Property 3 by running twice. Requirements 1.5, 1.6 and 2.4 are checked by
reading the diff. Requirement 3.1 is checked by looking: a clip of the dash on the owner's house at 1440x900. `npm run check` after
every task, `npm run unused` at the end; the `?perf` probe's `simMs` stays under 1 ms.
