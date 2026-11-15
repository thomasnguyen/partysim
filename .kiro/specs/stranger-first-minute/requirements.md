# Requirements: stranger's first minute

## Requirement 1: The host opens on the night

**User Story:** As a first-time host, I want the public host route to show the house and one clear next action before I know the planner.

### Acceptance Criteria

1. WHEN the URL has no guest or sheet route, THE SYSTEM SHALL load the host HUD rather than the guest or setup-sheet page.
2. WHEN the URL has no stage override, THE SYSTEM SHALL start in the Night stage.
3. WHEN the house is ready on that first Night stage, THE SYSTEM SHALL hold the house, pitch, and Preview my invite action before the fuller planner settles in.

## Requirement 2: The first action has a payoff

**User Story:** As a first-time host, I want the obvious action to play the invite so I understand the product quickly.

### Acceptance Criteria

1. WHEN the host activates Preview my invite, THE SYSTEM SHALL start the cinematic trailer.
2. WHEN that preview finishes from the Night stage, THE SYSTEM SHALL land on the Invite stage.

## Requirement 3: The path has a phone tier

**User Story:** As a first-time phone viewer, I want the house to start in the lighter render tier without a separate product path.

### Acceptance Criteria

1. WHEN the app boots at the phone media query, THE SYSTEM SHALL cap DPR at 1.5 and disable Canvas shadows.
2. WHEN the first-minute flow is checked at 390×844, THE SYSTEM SHALL be inspected for clipped content, horizontal overflow, and a reachable preview action.
