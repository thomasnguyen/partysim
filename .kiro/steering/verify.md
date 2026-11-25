---
inclusion: manual
---

# Verify by looking

The pure layers have tests (`npm test`, under `tests/`); the views have none. A change to a view is verified when someone
has looked at it at real size and the build passes.
Run this before calling anything done.

1. `npm run build` passes. `npm run lint` is clean. `npm run gates` passes (it adds unused code, `npm test` and the sim
   property check); a test for a pure layer says nothing about how a view looks, so steps 2 to 6 still apply.
2. Open the change in the real app (`npm run dev`), at **1440x900** for the host and **390x844** for the
   guest page (`/?invite=1&to=Priya`). Use the Playwright MCP server from `.kiro/settings/mcp.json`
   or a live browser; set the viewport before the screenshot.
3. Screenshot the before and the after into `docs/local/evidence/<topic>/`. In a lane, one foreground command
   does it with no dev server to manage: `node scripts/shots.mjs --url "/?stage=plan" --click rail-shop`
   shoots main and the lane and writes `compare.png` side by side (`--phone` for 390x844, `--eval` to seek).
   Anything that moves gets a short recording or a motion strip, not a still.
4. Look at the screenshot and answer in one line each: what reads first in two seconds, does anything
   look generic, is there one bright thing or two, does any text clip or wrap badly.
5. For scene or sim work, open `/?perf` at 80 guests and read renderMs and simMs against
   `.kiro/steering/perf.md`.
6. Click the happy path once by hand: the control a demo would press, the state it should reach.
7. Log a visual decision in `.design/decisions.md` (date, what, why, evidence path). Add one line to
   `docs/local/status.md`.

Report: what changed for the viewer, the evidence paths, one honest miss if there is one.
