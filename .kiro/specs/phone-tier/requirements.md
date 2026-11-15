# Requirements: phone render tier

## Requirement 1: The phone starts within its render tier

**User Story:** As a guest on a phone, I want the haunted house to spend fewer pixels and no shadow-map work so it stays readable while it loads.

### Acceptance Criteria

1. WHEN the app boots at the shared phone media query, THE SYSTEM SHALL cap the Canvas device-pixel-ratio ceiling at 1.5.
2. WHEN the app boots outside that media query, THE SYSTEM SHALL keep the desktop ceiling at 2.
3. WHEN the app boots at the phone tier, THE SYSTEM SHALL disable Canvas shadows.

## Requirement 2: Adaptive resolution respects the tier

**User Story:** As a phone viewer on a slow device, I want adaptive resolution to stay inside the phone's visual limit.

### Acceptance Criteria

1. WHILE the performance monitor adjusts resolution, THE SYSTEM SHALL keep DPR between 1 and the tier's ceiling.
2. WHILE a trailer is playing, THE SYSTEM SHALL leave its current resolution unchanged.

## Requirement 3: The tier is observed honestly

**User Story:** As a host, I want a phone-tier claim tied to a reproducible probe rather than an assumed frame rate.

### Acceptance Criteria

1. WHEN the phone tier is measured, THE SYSTEM SHALL use the `?perf` probe at 390×844 and label headless results as emulated.
2. WHEN a measurement is recorded, THE SYSTEM SHALL state the guest target, DPR, render time, simulation time, calls, triangles, and whether shadows were disabled.
