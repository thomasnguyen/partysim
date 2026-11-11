# Requirements Document

## Introduction

This feature adds door animation to the Hauntplan 3D scene. Currently, guests walk straight through door openings without the door reacting. The door should open when guests approach and close after they pass through, creating a more immersive and realistic party simulation.

## Glossary

- **System**: The Hauntplan 3D scene renderer (React Three Fiber)
- **Guest**: A simulated party attendee rendered as a wooden pawn
- **FrontDoor**: The main entrance door component in Features.tsx
- **Door State**: Open (90° from closed), Closed (0°), Opening (animating to open), Closing (animating to closed)
- **Proximity Zone**: The distance threshold around a door at which guests trigger the door to open
- **Opening**: A door or arch in a wall (from layout data)
- **Layout**: The compiled house description containing wall positions and door openings

## Requirements

### Requirement 1: Door Open on Guest Approach

**User Story:** As a host watching the party simulation, I want doors to open when guests approach them, so the scene looks realistic and guests don't walk through solid doors.

#### Acceptance Criteria

1. WHEN a guest enters the proximity zone of a door, THE System SHALL animate the door to the open state.
2. THE System SHALL define the proximity zone as 1.2 metres from the door's centre point.
3. WHILE any guest is within the proximity zone, THE door SHALL remain open.
4. WHEN the last guest leaves the proximity zone, THE System SHALL animate the door to the closed state.

### Requirement 2: Door Animation

**User Story:** As a host, I want door animations to feel natural and match the Halloween dollhouse aesthetic.

#### Acceptance Criteria

1. THE door animation SHALL rotate around the door's hinge (outer edge, camera-side).
2. THE door SHALL open to 90 degrees (fully open) over 0.4 seconds using an ease-out curve.
3. THE door SHALL close over 0.5 seconds using an ease-in curve.
4. IF reduced motion is preferred (prefers-reduced-motion), THEN THE System SHALL skip animations and instantly set door state.

### Requirement 3: Front and Back Doors

**User Story:** As a host, I want both the front and back doors to respond to guests, since guests may enter and exit through both.

#### Acceptance Criteria

1. THE System SHALL track proximity for the front door (marked as `front` in layout).
2. THE System SHALL track proximity for the back door (marked as `back` in layout).
3. WHEN multiple doors have guests in proximity, THE System SHALL handle each door independently.

### Requirement 4: Guest Pathfinding Integration

**User Story:** As the simulation, I need to know when guests are heading toward a door to trigger the animation appropriately.

#### Acceptance Criteria

1. THE System SHALL check all active guests' positions against door proximity zones every frame.
2. THE proximity check SHALL use interpolated guest positions (simFrame.alpha between px/py and x/y).
3. THE System SHALL detect guests within the door's approach path (not just radial distance).

### Requirement 5: Performance

**User Story:** As a user on lower-end devices, I want door animations to not impact frame rate.

#### Acceptance Criteria

1. THE door animation SHALL NOT allocate new objects per frame.
2. THE door state tracking SHALL use a simple counter or flag, not complex data structures.
3. THE System SHALL verify the feature does not exceed simMs budget (target under 1ms additional).