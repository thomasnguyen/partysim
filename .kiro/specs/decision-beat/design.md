# Design: decision beat

## Overview

The decision beat is a two-number readout in the Vibe popover: the vibe score before the fix, and the vibe
score at the same minute after the replay. It proves the one-tap path-lights fix works on the same seed.

## Data model

### Store additions (src/state/store.ts)

No new store fields. The existing `party.seed` and `party.generation` already support the replay.

### Insight store additions (src/insight/store.ts)

```typescript
interface InsightState {
  // existing fields...
  
  // new fields for the decision beat
  beforeScore: number | null  // vibe score (0–100) at the moment of the fix
  afterScore: number | null   // vibe score at the same minute after replay
  fixMinute: number | null    // party minute where the fix was applied
}
```

### Vibe capture (src/ui/Vibe.tsx)

The Vibe component reads `party.summary.vibe` and converts to a 0–100 score. On fix tap, it calls a new
action that captures the current vibe and minute.

## Flow

1. Host sees a jam sentence in InsightTag.
2. Host taps "+ Path lights · replay the night".
3. InsightTag's onClick:
   - Captures `beforeScore = Math.round(vibe * 100)` and `fixMinute = party.minute`.
   - Stores them in `useInsight`.
   - Adds the path lights yard prop.
   - Calls `restartParty()` (same seed, bumps generation).
4. SimDriver rebuilds the world with the new yard prop.
5. Vibe popover stays open, showing "Before: 58" (frozen).
6. Party replays from minute 0.
7. When `party.minute >= fixMinute`:
   - Vibe captures `afterScore = Math.round(vibe * 100)`.
   - Displays "After: 44" in gold (improvement) or lavender (no change/worse).
8. After 3 seconds, the before/after numbers fade and the popover returns to normal.

## UI

### Vibe popover addition

Inside the popover, below the advice paragraph, a glass chip appears when `beforeScore !== null`:

```
┌─────────────────────────────────┐
│ [mood bars]                     │
│                                 │
│ The front door is the bottle-   │
│ neck around 10 pm; light the    │
│ side path so guests go round.   │
│                                 │
│ ┌─────────────────────────────┐ │
│ │ Before 58 → After 44       │ │
│ └─────────────────────────────┘ │
│                                 │
│ [Illustrative simulation note]  │
└─────────────────────────────────┘
```

- Gold (`--sun`) when `afterScore < beforeScore`.
- Lavender (`--moon`) when `afterScore >= beforeScore`.
- Fades out after 3 seconds.

### Motion

- Chip slides in from below with `--dur-arrive` and `--ease-pop`.
- Number ticks with the existing `vibe-tick` animation.
- Fade out with `--dur-base`.

## Code changes

### src/insight/store.ts

Add `beforeScore`, `afterScore`, `fixMinute` fields and a `captureBefore(score, minute)` action.

### src/ui/InsightTag.tsx

On fix tap, call `useInsight.getState().captureBefore(score, minute)` before adding the prop and restarting.

### src/ui/Vibe.tsx

Render the before/after chip when `beforeScore !== null`. Capture `afterScore` when `minute >= fixMinute` and
`afterScore === null`. Clear both after 3 seconds.

### src/insight/analyze.ts

Reset `beforeScore`, `afterScore`, `fixMinute` to null in `EVEN` (the default state). The existing `generation`
watch in `Heatmap.tsx` already triggers re-analysis on restart.

## Edge cases

- **Fix tapped before first summary:** `beforeScore` is null, so no chip appears.
- **Replay reaches a different vibe:** The after number reflects the actual new vibe.
- **Multiple fixes in one session:** Each new fix overwrites `beforeScore` and clears `afterScore`.
- **Popover closed during replay:** The chip still appears when the popover reopens (fields stay in store).

## Out of scope

- No changes to the sim, the heat field, or the insight analysis.
- No new yard props besides path lights (the existing fix).
- No audio or camera changes (those lanes own those files).
