# Design: stranger's first minute

The entry chooses one page before the app mounts: host HUD for the normal route, guest page for an invite URL, and the
setup sheet only for its explicit route. The store defaults to the Night stage. Once the scene reports ready, the HUD's
first-seconds hook holds the house, pitch, and one Preview my invite action before the rest of the planner settles.

The CTA sets the cinematic flag. At the end of a non-recorded host preview, the cinematic layer moves the host to the
Invite stage. The phone uses the same flow through the Canvas phone tier; it is not a second screen.

## Verification

`node scripts/sim-props.mjs` does not decide boot perception, layout overflow, or trailer readability. The code path
is traced in the checked tasks. The desktop and phone walkthrough remains open until a fresh browser session records
screenshots and a trailer clip at the two stated sizes.
