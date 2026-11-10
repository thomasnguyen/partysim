# Requirements: decision beat

## Introduction

The decision beat is the payoff of the insight system: the host sees a jam, taps the fix, and watches the
number fall in real time on the same seed. Today the one-tap fix (path lights) restarts the night with a new
seed, so the before and after cannot be compared. This spec makes the fix replay the same seed and shows a
before/after number on screen, so one uninterrupted take proves the fix worked.

## Glossary

- **Decision beat:** the moment the host sees a jam, taps the fix, and watches the vibe score fall.
- **Before number:** the vibe score (0–100) at the moment the fix is tapped.
- **After number:** the vibe score at the same party minute after the replay.
- **Same seed:** `restartParty()` keeps `seed` and bumps `generation`; `reseedParty()` changes the seed.

## Requirement 1: the fix replays the same seed

**User Story:** As a host, I want the one-tap fix to replay the same party so I can see what changed.

#### Acceptance Criteria

1. WHEN the host taps "+ Path lights · replay the night" THE SYSTEM SHALL call `restartParty()` (same seed), not `reseedParty()`.
2. THE SYSTEM SHALL keep `party.seed` unchanged across the fix.
3. THE SYSTEM SHALL bump `party.generation` so the world rebuilds with the new yard prop.

## Requirement 2: the before number is captured

**User Story:** As a host, I want to see the vibe score before the fix so I know where I started.

#### Acceptance Criteria

1. WHEN the host opens the Vibe popover THE SYSTEM SHALL capture the current vibe score as `beforeScore`.
2. WHEN the host taps the fix THE SYSTEM SHALL freeze `beforeScore` and store it.
3. THE SYSTEM SHALL display `beforeScore` in the Vibe popover during the replay.

## Requirement 3: the after number appears on the same minute

**User Story:** As a host, I want to see the vibe score after the fix at the same point in the night.

#### Acceptance Criteria

1. WHEN the replay reaches the minute where the fix was tapped THE SYSTEM SHALL capture `afterScore`.
2. THE SYSTEM SHALL display `afterScore` beside `beforeScore` in the Vibe popover.
3. WHEN `afterScore < beforeScore` THE SYSTEM SHALL style the number in gold (improvement).
4. WHEN `afterScore >= beforeScore` THE SYSTEM SHALL style the number in lavender (no improvement or worse).

## Requirement 4: the beat is one uninterrupted take

**User Story:** As a demo viewer, I want to see the fix and the result without cuts.

#### Acceptance Criteria

1. THE SYSTEM SHALL NOT require a reload or a page change between the fix and the result.
2. THE SYSTEM SHALL keep the Vibe popover open across the replay.
3. THE SYSTEM SHALL show a transition animation between the before and after numbers.

## Requirement 5: the insight sentence clears on restart

**User Story:** As a host, I want the old jam sentence to go away when the night restarts.

#### Acceptance Criteria

1. WHEN `party.generation` changes THE SYSTEM SHALL reset the insight to its default state ("Flow looks even; no jams so far.").
2. THE SYSTEM SHALL re-analyze the flow after at least 8 seconds of sim time have elapsed.
