# Requirements: Path fog on cue

## Introduction

Roadmap row: "Path fog on cue: the fog machine's roll advances up the front path toward the door at a chosen
time." Acceptance: at the cue the fog reaches the doorstep within 10 party minutes and reads in a still from
the street.

Today the fog machine (a bought yard prop, `kind: 'fogmachine'`) sits on the lawn by the front gate and
breathes a fixed pool all night. This spec gives the same machine a cue: a party minute at which its fog rolls
off the lawn, up the front path and the steps, and pools at the front door. It is the same product, so the
shop list and the budget do not change. The roll is a picture only; the simulation keeps treating the machine
as the patch it already is.

## Glossary

- **Fog machine:** a `PlacedYardProp` with `kind: 'fogmachine'` (`src/layout/types.ts`).
- **Cue:** party minutes since the start (`party.minute`), stored on the fog machine as `cue`.
- **Front path:** `frontPathOf(layout)` in `src/layout/derive.ts`; the door is `openingPoint(layout, 'front')`.
- **Doorstep:** the ground just outside the front door, at the top of the front steps.
- **Roll:** the line of fog puffs that advances from the machine to the doorstep.

## Requirement 1: the cue lives on the fog machine

1.1 The fog machine shall carry an optional `cue` in party minutes.
1.2 When a look places a fog machine, the look shall set its cue to 9:00 pm (party minute 60).
1.3 When the host (or a script) calls `setFogCue(id, minute)`, the store shall set that machine's cue,
clamped to the night; when it is called with `null`, the machine shall have no cue.
1.4 Where a fog machine has no cue, the scene shall draw it exactly as before (no roll).

## Requirement 2: the roll advances up the front path

2.1 While the party minute is before the cue, the scene shall draw no fog on the front path from the roll.
2.2 When the party minute reaches the cue, the roll shall start at the machine and advance along the front
path's centreline, up the steps, to the doorstep.
2.3 The roll shall reach the doorstep 8 party minutes after the cue (inside the 10-minute acceptance).
2.4 The route shall come from `frontPathOf` and `openingPoint`; it shall not recompute the path.
2.5 When the party is scrubbed or replayed, the roll shall show the state for the minute on screen (it holds
no state of its own).
2.6 After the roll has pooled at the door for 40 party minutes, it shall thin out over 15 party minutes.

## Requirement 3: it reads from the street

3.1 When the roll has reached the doorstep, a 1440x900 still of the home view (which looks at the house from
the street side) shall show fog plainly covering the steps and the front door.
3.2 The fog shall be brighter at night than by day, following `env.haunt` like the other fog.

## Requirement 4: cost

4.1 The roll shall add no lights.
4.2 The roll shall be one instanced draw per fog machine, with one material per machine, and no allocation
inside `useFrame`.
4.3 While the roll is not showing, its mesh shall not be drawn.
4.4 Render ms from the `?perf` probe with the roll at the door shall stay inside the budget in the perf skill.

## Requirement 5: motion and the sim

5.1 Where the viewer prefers reduced motion, the puffs shall not drift; the roll still follows the party clock.
5.2 The roll shall not change the simulation: guest paths, moods and the replay of a seed stay the same.
