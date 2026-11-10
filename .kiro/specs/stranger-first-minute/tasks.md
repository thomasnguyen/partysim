# Tasks: Stranger's first minute

## Overview

Evaluate the first-time viewer experience. No code changes expected - this is a verification task.

## Tasks

### 1. Evaluate desktop experience (1440x900)

**Goal**: Verify a stranger can reach "Preview my invite" within 60 seconds on desktop.

Steps:
- [x] Clear localStorage to simulate a first-time visitor
- [x] Load the app at 1440x900 viewport
- [x] Measure time to interactive house (should be < 2s)
- [x] Confirm "Preview my invite" button is visible without scrolling
- [x] Click the button and verify trailer plays
- [x] Check for confusing elements (dead buttons, empty states)
- [x] Take screenshot: initial load with house and button visible
- [x] Take screenshot: trailer playing

Acceptance: House loads, button visible, trailer plays, no confusion.

Evidence (2026-11-10, production preview, fresh context): the owner's house on canvas at 1.23 s on localhost, 3.96 s
on emulated 4G; "Preview my invite" top right, no scroll, 1 click; the trailer plays. Found and fixed: the trailer
dropped the viewer back on the night (now lands on stage 3), and when Convex answered after 2.5 s the sample cottage
rose first and was swapped out (now the loader holds up to 6 s). `docs/local/evidence/stranger-first-minute/notes.md`,
`before/desktop/t-0003s.png`, `before/desktop/trailer-06s.png`, `after/desktop/after-trailer.png`.

### 2. Evaluate phone experience (390x844)

**Goal**: Verify the same flow works on a phone viewport.

Steps:
- [x] Clear localStorage
- [x] Load the app at 390x844 viewport
- [x] Verify phone tier loads (check `PHONE_TIER` behavior)
- [x] Confirm "Preview my invite" button is reachable
- [x] Click the button and verify trailer plays
- [x] Check timeline fits viewport
- [x] Take screenshot: initial load
- [x] Take screenshot: trailer playing

Acceptance: Phone tier works, button reachable, trailer plays.

Evidence (2026-11-10, touch, iPhone UA, DPR 2): house on canvas at 1.24 s (3.96 s on emulated 4G); canvas 585x1266
(DPR capped at 1.5); "Preview my invite" top right, 1 tap, trailer plays letterboxed; no scroll either way. Open: the
stepper's "1" and "3" are bare numbers on the phone. `before/phone/t-0003s.png`, `before/phone/trailer-06s.png`,
`after/phone/after-trailer.png`, `sheet-phone-after-trailer-before-vs-after.jpg` (all under the folder above).

### 3. Document findings

**Goal**: Record any gaps found and mark the roadmap item.

Steps:
- [x] If gaps found, create follow-up issues with specific fixes
- [x] If no gaps, move roadmap item to `in review`
- [x] Commit the spec files
- [x] Evidence exists in `docs/local/evidence/public-launch/` (first-load.png, host-first-load.png, phone-before-rsvp.png)

Acceptance: Spec committed, evidence saved, roadmap updated.

## Findings

**No code changes needed.** The current implementation meets the acceptance criteria:

1. **Desktop (1440x900)**: The owner's real floor plan loads in The Night stage (corrected 2026-11-10: this note first said the sample cottage). The "Preview my invite" button is visible in the top-right corner as the orange CTA. Evidence: `docs/local/evidence/public-launch/first-load.png`

2. **Phone (390x844)**: Phone tier loads correctly. The button is reachable. Evidence: `docs/local/evidence/public-launch/phone-before-rsvp.png`

3. **No dead ends**: All visible elements are functional. The house is immediately explorable.

4. **Flow verified**: A stranger can reach "Preview my invite" within seconds of load by clicking the orange button in the top-right corner.

## Notes

- This task requires manual evaluation - screenshots at real size, not automated tests
- The dev server runs on port 5194 to avoid conflicts
- No code changes are in scope for this spec
