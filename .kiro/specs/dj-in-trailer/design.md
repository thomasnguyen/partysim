# Design Document

## Overview

Two small changes in the trailer layer: the session picks a take minute inside the DJ set, and the flight's backyard
beat aims at the booth. Both key off one pure helper, so the clock and the camera always agree on which set is shown.
The scene already draws the booth, the spinning records and the dancers; the recorder already copies the WebGL canvas, so
the MP4 follows the screen with no recorder change.

## Architecture

```
party.events ──▶ trailer/timeline.ts headlineSet(events) ──┬─▶ trailer/store.ts session.begin: djTakeMinute(set) ─▶ seekParty
                                                           └─▶ scene/CameraRig.tsx: eventSpotOf(set, …) ─▶ planFlight({ dj }) ─▶ backyard beat
scene/DjBooth.tsx draws the booth; sim gathers the floor (unchanged) ─▶ canvas ─▶ trailer/recorder.ts (unchanged)
```

## Components and Interfaces

- `src/trailer/timeline.ts`
  - `headlineSet(events: readonly PartyEvent[]): PartyEvent | null`: the earliest `style === 'dj'` event.
  - `djTakeMinute(set: PartyEvent): number`: `max(0, set.at + min(6, max(0, set.duration - 7)) - BEATS.backyard[0])`
    (one party minute per trailer second, `MINUTES_PER_SECOND`), so the floor has had 6 minutes to fill when the beat opens
    and the set is still playing when it closes at 15 s.
- `src/trailer/store.ts` `session.begin`: with a headline set, seek to `djTakeMinute` and mark `restoreMinute`; without,
  the old branch, untouched.
- `src/trailer/framing.ts` `ringBox(cx, cz, r, az, pol)`: the screen box of a circle of radius `r` on the ground (and its
  dancers up to 1.2 m), the same projection as `extents`, so `frameBox` can set it in a band.
- `src/trailer/flight.ts` `FlightInput.dj?: { x: number; y: number }` (plan space). When present the backyard beat's
  focal and zoom come from `frameBox(ringBox(booth, 2.8 m), …, { x0: 0.2, x1: 0.8, y0: 0.14, y1: 0.62 })` at the beat's
  middle azimuth; the orbit (`homeAz + 2° + 12° k`), polar angle and blend-in stay.
- `src/scene/CameraRig.tsx` trailer mode: when planning a take, pass `dj: eventSpotOf(headlineSet(events), layout,
  attraction, yardProps)` when there is a set.

## Data Models

No new state. `FlightInput` gains one optional field.

## Correctness Properties

**Runnable coverage:** `node scripts/sim-props.mjs` does not cover these trailer and camera properties. Properties 1
and 4 are checked from the live take's clocks; Property 2 is checked by the no-set branch and still; Property 3 is
checked by projecting the booth in the live camera. Those checks stay by eye or through the dev handles below.

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: The set plays through the party beat

*For any* DJ set with duration of at least 13 minutes, the world minute during trailer seconds 9 to 15 lies inside `[set.at, set.at + set.duration)`.

**Validates: Requirements 1.1**

### Property 2: No set, no change

*For any* timeline without a `dj` event, `headlineSet` is null, `session.begin` takes the old branch and `planFlight` receives no `dj`, so every beat's shot is the one the old code computed.

**Validates: Requirements 1.4, 2.3**

### Property 3: The booth is in the band

*For any* house with a DJ set, at trailer second 12 the Booth_Spot projects inside the band 20-80 % x 14-62 % of a 1440x900 viewport.

**Validates: Requirements 2.1**

### Property 4: The clock comes back

*For any* take with a DJ set, after the take ends `party.minute` equals the minute before it began.

**Validates: Requirements 1.2, 1.3**

## Error Handling

A set at minute 0 to 2 clamps the take minute to 0 (the floor fills on screen rather than already full). A booth spot
off the walkable lot still frames: the camera only needs a point.

## Testing Strategy

No test framework (AGENTS.md). Property 1 and 4: read `__toyStore.getState().party.minute` and the world minute in the
dev console through a take. Property 3: project the booth with the live camera at t = 12 s in a playwright script.
Property 2: diff the code paths (the no-set branches are the old code verbatim) and a still of a no-set trailer at 12 s
beside one from `main`. Requirements 2.1, 2.2 and 3.1 are checked by looking: stills at 1440x900 at 10, 12 and 14 s on
screen, and frames pulled with ffmpeg from a saved MP4. Requirement 2.4: a reduced-motion take still at 12 s.
`npm run check` and `npm run unused` pass.
