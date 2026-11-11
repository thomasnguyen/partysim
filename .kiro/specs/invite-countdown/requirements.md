# Invite countdown

## User story

As a guest opening my invite, I see how many nights remain until the party so I can feel the anticipation.

## Acceptance criteria

1. WHEN the guest page loads with a party date in the future THEN the system SHALL display a countdown line below the date (e.g. "3 nights to go").
2. WHEN the party is tonight (0 nights away) THEN the system SHALL display "Tonight."
3. WHEN the party date has passed THEN the system SHALL hide the countdown line.
4. WHEN the host previews the invite in stage 3 THEN the system SHALL show the same countdown as the guest page.
5. WHILE the guest page remains open past midnight THEN the system SHALL NOT update the countdown until the page reloads (no live ticking).
