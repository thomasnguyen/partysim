# Requirements: the invite is a door you enter

## Introduction

A guest who opens their invite link should first meet the host's own front door at night, with their name on it.
One tap swings the door open, the camera moves through the doorway, and the trailer starts with sound. The tap is
also the gesture that unlocks audio. After the trailer, the guest page appears as it does today. The feature is
phone first (390x844) and must also work on a laptop (1440x900). With reduced motion, nothing swings and nothing
moves: the tap cuts straight to the trailer.

Scope: the guest page boot (`?invite=1`), the 3D front door in the night scene, the camera shot that frames it,
and the trailer hand-off. Out of scope: the host's stages 1 to 3, the trailer's content and cards, RSVP and the
party record, and which house boots.

## Glossary

- **Guest link**: a URL with `invite=1` and `to=<name>` (for example `/?invite=1&to=Mabel`). It boots the guest page.
- **Door layer**: the full-screen first screen on the guest page. It holds the name, the hint and the tap target.
- **Front door**: the house's front door in the 3D scene, built from `frontDoor(layout)` (`src/layout/derive.ts`) and
  drawn by `FrontDoor` (`src/scene/Features.tsx`).
- **Door leaf**: the movable part of the front door (the swinging panel). It is hinged on its local x axis.
- **Door shot**: the camera framing that puts the front door close, filling about 45% of the screen height.
- **Swing**: the leaf's rotation from its ajar angle (0.62 rad) to its open angle (about 1.9 rad).
- **Reduced motion**: the store field `useToy.reducedMotion`, read once at load from the user's OS setting.
- **Trailer hand-off**: the moment the camera flight of the trailer starts from the door shot rather than from the
  house's home view.
- **Guest card**: the existing poster (`GuestCard`, `src/ui/Invite.tsx`) with the RSVP and the `guest-trailer` button.

## Requirements

### Requirement 1: The first screen is the door

**User story:** As a guest, I want the first thing I see on my invite to be the host's front door with my name on
it, so that the invite feels like arriving at a real house.

#### Acceptance criteria

1. WHEN a guest opens a guest link with a `to` name, THE Guest page SHALL show the door layer first, before the guest card and before the trailer.
2. WHEN the door layer is showing, THE Guest page SHALL show the guest's name in large clay title type over the front door.
3. WHEN the door layer is showing, THE Guest page SHALL show the hint "Tap the door" under the name.
4. WHEN a guest link has no `to` name, THE Guest page SHALL show the door with the word "You" in place of the name, and SHALL NOT show an empty or broken string.
5. THE door layer SHALL NOT display any text beyond the name and the hint.
6. WHEN the guest page loads without the guest link parameters, THE host screens SHALL behave as they do today.

### Requirement 2: One tap opens the door and starts the trailer

**User story:** As a guest, I want one tap to open the door and start the trailer, so that I do not have to hunt for a second button.

#### Acceptance criteria

1. WHEN the guest taps anywhere on the door layer, THE Guest page SHALL start the door swing.
2. WHEN the door swing starts, THE 3D front door leaf SHALL rotate from its ajar angle toward its open angle over about 0.9 s.
3. WHEN the door swing starts, THE Guest page SHALL start the trailer within 1.5 s of the tap.
4. WHEN the trailer starts, THE Guest page SHALL have unlocked audio, so the trailer plays with sound.
5. THE tap alone SHALL be sufficient: the guest SHALL NOT need a second tap to start the trailer.
6. WHILE the door swing or the trailer hand-off is running, THE door layer SHALL NOT accept a second tap that starts another swing.

### Requirement 3: The camera moves through the doorway

**User story:** As a guest, I want the camera to move through the doorway, so that the trailer begins from inside the house.

#### Acceptance criteria

1. WHILE the door layer is showing, THE camera SHALL hold the door shot.
2. WHEN the guest taps, THE camera SHALL ease from the door shot toward the doorway over the swing duration.
3. WHEN the trailer starts, THE camera flight SHALL begin from the door shot, so that the hand-off has no visible jump.
4. THE door shot SHALL frame the front door so that it fills about 45% of the screen height at 390x844 and at 1440x900.
5. WHILE the phone layout is showing the scene, THE camera SHALL keep the door in view above the door layer's name and hint.

### Requirement 4: Reduced motion cuts instead of moving

**User story:** As a guest who has asked for reduced motion, I want the tap to cut straight to the trailer, so that I
see no swing and no camera move.

#### Acceptance criteria

1. WHILE `useToy.reducedMotion` is true, THE door SHALL NOT swing: the leaf SHALL stay at its final angle, or be set to its open angle without animation.
2. WHILE `useToy.reducedMotion` is true, THE camera SHALL NOT move to the doorway; it SHALL cut to the trailer's first frame.
3. WHILE `useToy.reducedMotion` is true, THE tap SHALL start the trailer with no delay beyond the trailer's own start.
4. WHILE `useToy.reducedMotion` is true, THE door layer's fade SHALL use no transition longer than the token `--dur-quick`.

### Requirement 5: The guest card still comes after the trailer

**User story:** As a guest, I want the RSVP page to appear after the trailer as it does today, so that nothing I rely on
moves.

#### Acceptance criteria

1. WHEN the trailer ends or the guest skips it with a tap, THE Guest page SHALL show the guest card as it does today.
2. THE `guest-trailer` button SHALL remain in the guest card and SHALL still start the trailer when clicked.
3. WHEN the guest card's `guest-trailer` button starts the trailer, THE door layer SHALL NOT be shown again.
4. THE guest card SHALL show the same name, date and RSVP controls as before this feature.

### Requirement 6: It works on a phone first and on a laptop

**User story:** As a host, I want the door to work on the phone guests use and on the laptop I plan on, so that every
guest gets the same first screen.

#### Acceptance criteria

1. AT 390x844, THE door layer SHALL fill the viewport and the name and hint SHALL be fully visible without scrolling.
2. AT 1440x900, THE door layer SHALL fill the viewport and the name and hint SHALL be fully visible without scrolling.
3. THE door layer SHALL take taps across the whole screen, even though the guest card's `.guest` layer is `pointer-events: none`.
4. WHEN the door layer is removed, THE guest card SHALL NOT be blocked by any invisible layer.

### Requirement 7: The sound is unlocked by the tap

**User story:** As a guest, I want the trailer's sound to play, so that the trailer feels like a film.

#### Acceptance criteria

1. THE door layer's tap target SHALL carry `data-sfx="cta"` or `data-sfx="none"`, so that the foley choice is explicit.
2. WHEN the guest taps the door layer, THE audio unlock SHALL happen through the existing capture-phase listeners in `src/audio/sfx.ts`, with no new audio code.
3. WHEN the trailer starts from the door, THE trailer audio SHALL be audible on a phone that started muted until the tap.

### Requirement 8: The host's screens do not change

**User story:** As a host, I want the three stages and the 3D night to look and behave as they do today.

#### Acceptance criteria

1. THE host page (no `invite=1`) SHALL NOT show the door layer.
2. THE stage 2 (`?stage=plan`) view SHALL look unchanged, with the same screenshot before and after the feature.
3. THE front door's leaf SHALL remain at its ajar angle (0.62 rad) on every host view, with no swing.
4. THE camera's `orbit`, `focus`, `out` and `ink` modes SHALL behave as they do today.

## Non-functional requirements

- **Motion:** transforms and opacity only, with the tokens in `src/index.css`. No animation of width, height, padding or margin.
- **Allocation:** no `new`, array literal or closure inside `useFrame`. No `setState` inside `useFrame`.
- **Lights:** no new light. Shadows stay as they are.
- **Scary, not graphic:** the door and the hint carry dread, not gore. No red, no neon, no glowing borders, no emoji.
- **Orange:** the guest page's only bright accent stays the hot-orange date and rule. The door layer adds no orange fill.
- **Names:** the name shown is a guest name only. No generated faces. No real person in any sample.
- **Verification:** `npm run check` passes with zero warnings. Evidence is screenshots and notes in `docs/local/evidence/door-enter/`.
