# Phone Tier Performance

## Requirement

The 3D scene at phone viewport (390×844 CSS) must render within budget on the phone tier: capped DPR, fewer guests, acceptable 30 fps.

## Context

From the perf skill (`.agents/skills/perf/SKILL.md`):

- **Phone tier**: 20 guests, no shadows, 30 fps acceptable, DPR capped at 1.5
- **Desktop reference**: 1440×900 CSS, DPR 2, 50 guests, night, party running
- **Budget for phone**: frame ms under 33.3 (30 fps), renderMs under 6, simMs under 2, calls under 600, tris under 600k

The app currently sets `dpr={[1, 2]}` on the Canvas (App.tsx:31). This caps the pixel ratio between 1 and 2. For phone tier, we need to:

1. Detect phone viewport (matching the 720px media query already in use)
2. Cap DPR at 1.5 for phone tier
3. Disable shadows for phone tier
4. Target 20 guests on phone tier

## Acceptance

The perf probe at 390×844 reports under 16 ms render on the phone tier with 20 guests, party playing. Numbers labeled as "emulated" (headless Chrome) since no real device is used.

## Scope

- Detect phone viewport in the Canvas dpr prop
- Cap DPR at 1.5 for phone tier
- Disable shadows for phone tier (key directional light castShadow)
- Document the tier in code comments
- Measure before/after with probe script
- Capture screenshot at 390×844
- Record evidence

## Out of Scope

- Guest count reduction (the store controls this, and 20 is the phone target from perf skill)
- Real device testing (emulated only per task instructions)
- Changing the media query breakpoint (720px line is shared with CSS)
