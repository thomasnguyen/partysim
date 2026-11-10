# Design: Stranger's first minute

## Current state

The app already boots to the right place:

1. **Entry point**: `src/App.tsx` mounts `Hud` (not `GuestPage`) when `?invite=1` is absent
2. **Default stage**: `bootStage()` in `src/state/store.ts` returns `'plan'` (The Night) unless `?stage=` overrides it
3. **House**: `bootLocalPlan()` loads the saved plan, else the owner's real floor plan from Convex (`convex/homeHouse.ts`); the sample cottage (`defaultLayoutId` in `src/layout/samples.ts`) only when no backend answers
4. **"Preview my invite"**: The CTA button is in the top-right corner of `Hud.tsx`, test id `preview-invite`

## What needs evaluation

This is an **evaluation task**, not a code change. The question is whether the current flow works for a stranger, not whether we need to build something new.

### Desktop (1440x900)

- [ ] Does the house appear within 2 seconds?
- [ ] Is the "Preview my invite" button visible without scrolling?
- [ ] Does clicking it start the trailer?
- [ ] Are there any confusing elements (dead buttons, empty states)?

### Phone (390x844)

- [ ] Does the phone tier load correctly (capped DPR, no shadows)?
- [ ] Is the button reachable with a thumb (bottom half of screen or clearly visible)?
- [ ] Does the timeline fit the viewport?
- [ ] Does the trailer play smoothly?

## Decision

**No code changes expected.** The spec exists to verify the current experience meets the acceptance criteria. If gaps are found during evaluation, they become follow-up tasks.

## Files owned by this spec

- `.kiro/specs/stranger-first-minute/*` (this spec)
- No source files owned (evaluation only)

## Evidence to collect

1. Desktop screenshot at 1440x900: initial load with house and "Preview my invite" visible
2. Desktop screenshot: trailer playing after clicking the button
3. Phone screenshot at 390x844: initial load
4. Phone screenshot: trailer playing
