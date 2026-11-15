# Requirements: scene doors react to guests

## Requirement 1: A nearby guest opens a drawn door

**User Story:** As a host, I want the house doors to react to the tiny guests so the party reads as alive.

### Acceptance Criteria

1. WHEN the nearest interpolated guest position is less than 2 m from a drawn non-front door, THE SYSTEM SHALL move that door toward its open pose.
2. WHILE that distance stays from 2 m through 3 m, THE SYSTEM SHALL keep the door's current pose so it does not chatter at the threshold.
3. WHEN the nearest interpolated guest position is greater than 3 m, THE SYSTEM SHALL move that door toward its closed pose.

## Requirement 2: The leaf carries the motion

**User Story:** As a host, I want each leaf to swing from a hinge so the dollhouse reads as a house, not a flat plan.

### Acceptance Criteria

1. THE SYSTEM SHALL rotate each leaf from its hinge by no more than 90 degrees in its own swing direction.
2. WHEN reduced motion is active, THE SYSTEM SHALL use the reduced transition rate for proximity movement and skip the host-shut swing.
3. WHEN the host shuts an interior door for the night, THE SYSTEM SHALL swing it closed, then keep it closed while guests pass it.

## Requirement 3: Door scope stays clear

**User Story:** As a host, I want the normal scene doors and the shut-for-the-night doors to agree.

### Acceptance Criteria

1. WHEN house geometry is built, THE SYSTEM SHALL create animated specifications for every non-front door.
2. WHEN the host shuts an interior door, THE SYSTEM SHALL apply that decision only to the matching door leaf.
3. WHEN several guests approach different doors, THE SYSTEM SHALL keep one motion state per door.

## Requirement 4: The frame loop stays bounded

**User Story:** As a host, I want doors to add life without making the crowd stutter.

### Acceptance Criteria

1. WHILE a door updates in a frame, THE SYSTEM SHALL update refs and mesh transforms without React state updates.
2. WHILE a door updates in a frame, THE SYSTEM SHALL scan the existing guest buffers and keep no per-guest door state.
3. WHEN door behaviour changes, THE SYSTEM SHALL be checked by looking at a real-size clip and against the sim performance budget.
