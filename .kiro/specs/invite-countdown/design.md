# Design: invite countdown

## Files

- `src/ui/Invite.tsx`: add countdown line in `GuestCard`, import `nightsAway` from `src/sim/clock.ts`.
- `src/ui/invite.css`: style the countdown line (`gcard__countdown`).

## Data

- Input: `date` prop already passed to `GuestCard` (ISO string, e.g. "2026-11-14").
- Compute: `nightsAway(date)` returns whole nights from today (0 = tonight, negative = past).

## Screen

A short line of text under `gcard__when`, same typography as `gcard__events`:
- 3+ nights away: "3 nights to go."
- 2 nights away: "2 nights to go."
- 1 night away: "1 night to go."
- Tonight (0): "Tonight."
- Past (negative): no line rendered.

## Motion

None. The line fades in with the rest of the card on load.

## Errors

No error states. An invalid or missing date hides the countdown (falls back to existing "This Halloween" behavior in `dateLine`).
