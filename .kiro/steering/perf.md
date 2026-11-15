---
inclusion: fileMatch
fileMatchPattern: ["src/scene/**", "src/App.tsx", "src/ui/PerfProbe.tsx", "src/trailer/**"]
---

# Frame rate and the 3d scene

Build the visible slice first. Then measure the bottleneck that actually moved; a code-reading estimate is
not a performance result.

## Budgets and tiers

- Desktop reference: 1440×900 CSS, DPR 2, 50 guests, night, party running. Aim for frame time under 8.3 ms;
  stay below 16.6 ms. Keep `renderMs` under 3 ms (6 ms floor), `simMs` under 1 ms (2 ms floor), calls below
  400 (600 floor), and triangles below 300k (600k floor).
- Phone is a tier, not a port: 390×844 CSS, DPR capped at 1.5, 20 guests, no shadows; 30 fps is acceptable.
  Headless measurements are emulated, never real-device claims.

## Scene rules

- Instance repeated geometry and share materials. One mesh or light per guest is never acceptable.
- In `useFrame`, mutate refs and instance buffers. Do not call `setState`, allocate objects, or create closures.
  The sim may publish a summary at four hertz or less.
- Keep one shadow-casting light. A new post effect, shadow, transparent layer or material only lands with a
  before-and-after probe row.
- Animate transforms or opacity, not layout. Keep the Canvas DPR cap and the probe's test ids intact.

## Measure and react

Use `?perf` for the live chip and `node .kiro/skills/perf/scripts/probe.mjs <url> --guests 10,25,50` for a
repeatable desktop ladder. Keep the layout, night state and party state fixed; take three samples and report
the median and range with viewport and machine. Save a still with `--shot` when the change is visual.

- High `renderMs` and calls: merge static work, instance repeats, share materials.
- High frame time with low CPU columns: reduce pixels, overdraw, shadows or post effects.
- High `simMs`: profile the world, stagger replans and remove hot-path allocation.
- Phone-only trouble: lower DPR, guests, then shadows—in that order.
