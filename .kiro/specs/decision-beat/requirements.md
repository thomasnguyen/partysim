# Requirements: decision beat

## Introduction

The decision beat is the payoff of the insight system: the host sees the night's worst jam with its own count,
taps the one-tap fix, watches the same night (same seed) replay to the same minute, and reads the count again.
The number that falls is the problem's count (guests stuck at the jam), shown as a caption, never a hero number,
and always labelled illustrative. Earlier work showed the Vibe score instead and only fired on one sentence that
the default house never reached, because a seek skipped the flow field and left no insight at all.

## Glossary

- **Insight:** the one sentence `insight/analyze.ts` writes about the worst narrow spot, with its place, cell and advice.
- **Stuck guest:** a guest arriving, walking or queuing who covers less than 0.3 m/s for one party minute or more in one go.
- **The jam's count:** how many different guests got stuck within `STUCK_RADIUS` (2 m) of the insight's cell, from the
  start of the night to the current minute.
- **Fix:** advice the simulation reacts to. Today only path lights (`action.id === 'pathlights'`); other advice stays words.
- **Same seed:** `restartParty()` keeps `seed` and bumps `generation`; `reseedParty()` changes the seed.
- **Beat:** the tap, the replay and the before/after count, held in `useInsight.beat`.

## Requirement 1: the flow field sees every step

**User Story:** As a host, I want the insight to be there after I jump to a minute, not only after watching the night play.

#### Acceptance Criteria

1. WHEN the simulation steps, live or during a seek, THE SYSTEM SHALL add that step to the flow field.
2. WHEN a seek goes back in time or the world is rebuilt, THE SYSTEM SHALL reset the flow field, as before.
3. WHEN the host seeks a sample house to 9:15 pm, THE SYSTEM SHALL name a jam with a count.

## Requirement 2: the problem carries its own count

**User Story:** As a host, I want to know how many guests the jam actually caught.

#### Acceptance Criteria

1. WHEN the insight names a place, THE SYSTEM SHALL show under the sentence "N guests stuck here by <clock> · illustrative".
2. THE SYSTEM SHALL count each guest once per spot, by stable guest id.
3. WHILE the flow is even, THE SYSTEM SHALL show no count and no fix.
4. THE SYSTEM SHALL set the count as a 12 px caption, never larger than the sentence.

## Requirement 3: the fix replays the same seed to the same minute

**User Story:** As a host, I want the one-tap fix to replay the same party so I can see what changed.

#### Acceptance Criteria

1. WHERE the insight's advice is a fix the simulation reacts to, THE SYSTEM SHALL show "+ <Fix> · replay the night" (`data-testid="insight-action-<id>"`).
2. WHEN the host taps it, THE SYSTEM SHALL record the jam's spot, the minute and the count before, apply the fix, and call `restartParty()`.
3. THE SYSTEM SHALL keep `party.seed` unchanged and bump `party.generation`.
4. WHEN the night has restarted, THE SYSTEM SHALL fast-forward it to the recorded minute over about 2.6 s, so the guests visibly refill the house.
5. IF reduced motion is on, THEN THE SYSTEM SHALL jump to the minute in one seek.
6. WHEN the replay reaches the minute, THE SYSTEM SHALL resume play if the night was playing at the tap.

## Requirement 4: the count is read again at the same spot

**User Story:** As a host, I want the before and after numbers side by side, from the same place and minute.

#### Acceptance Criteria

1. WHILE the replay runs, THE SYSTEM SHALL show "Replaying the same night with <fix>…" and "stuck here by <clock> <before> → <count so far>".
2. WHEN the replay reaches the minute, THE SYSTEM SHALL freeze the after count, read at the recorded spot.
3. IF the after count is lower, THEN THE SYSTEM SHALL say "With <fix>, fewer guests get stuck at <place>.", strike the before number and colour the after number gold.
4. IF the after count is not lower, THEN THE SYSTEM SHALL say so plainly ("made no difference" / "made <place> worse") in lavender, never red.
5. THE SYSTEM SHALL caption the result "Same seed, same minute · illustrative simulation".
6. THE SYSTEM SHALL NOT show or compare the Vibe score as part of the beat.

## Requirement 5: the beat ends when the night moves on

**User Story:** As a host, I want the live sentence back once the comparison no longer describes the screen.

#### Acceptance Criteria

1. WHEN the party restarts again, reseeds or changes house, THE SYSTEM SHALL drop the beat.
2. WHEN the host seeks away, or the night plays more than 20 minutes past the beat's minute, THE SYSTEM SHALL return to the live sentence.
