# Tasks: Stranger's first minute

## Overview

Evaluate the first-time viewer experience. No code changes expected - this is a verification task.

## Tasks

### 1. Evaluate desktop experience (1440x900)

**Goal**: Verify a stranger can reach "Preview my invite" within 60 seconds on desktop.

Steps:
- [ ] Clear localStorage to simulate a first-time visitor
- [ ] Load the app at 1440x900 viewport
- [ ] Measure time to interactive house (should be < 2s)
- [ ] Confirm "Preview my invite" button is visible without scrolling
- [ ] Click the button and verify trailer plays
- [ ] Check for confusing elements (dead buttons, empty states)
- [ ] Take screenshot: initial load with house and button visible
- [ ] Take screenshot: trailer playing

Acceptance: House loads, button visible, trailer plays, no confusion.

### 2. Evaluate phone experience (390x844)

**Goal**: Verify the same flow works on a phone viewport.

Steps:
- [ ] Clear localStorage
- [ ] Load the app at 390x844 viewport
- [ ] Verify phone tier loads (check `PHONE_TIER` behavior)
- [ ] Confirm "Preview my invite" button is reachable
- [ ] Click the button and verify trailer plays
- [ ] Check timeline fits viewport
- [ ] Take screenshot: initial load
- [ ] Take screenshot: trailer playing

Acceptance: Phone tier works, button reachable, trailer plays.

### 3. Document findings

**Goal**: Record any gaps found and mark the roadmap item.

Steps:
- [ ] If gaps found, create follow-up issues with specific fixes
- [ ] If no gaps, move roadmap item to `in review`
- [ ] Commit the spec files
- [ ] Add evidence to `docs/local/evidence/stranger-first-minute/`

Acceptance: Spec committed, evidence saved, roadmap updated.

## Notes

- This task requires manual evaluation - screenshots at real size, not automated tests
- The dev server runs on port 5194 to avoid conflicts
- No code changes are in scope for this spec
