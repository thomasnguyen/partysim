# Buildable low-poly dollhouse

Generated with OpenAI's built-in image generator on 2026-11-07. Exact prompt: `prompt.txt`. Deliverable: `mockup.png`.

Scope: a single-floor roofless model made from extruded walls, simple furniture meshes, an orthographic camera, and HTML room controls. Proposed animation: walls rise from the floor plan, camera tilts, then windows dim and light up in sequence. These are proposed interactions; the deliverable is a still image.

Visually reviewed at 1586 × 992. The image communicates the intended construction simplicity and readable room selection. Source-plan and model corridor geometry are illustrative and not an exact conversion. In implementation, both views must derive from the same structured layout. The generated bottom toggle redundantly repeats 3D; implement as a clear two-option control. No application code changed.

## Halloween refinement

`halloween-v2.png` is the revised OpenAI-generated concept, using the first image as structural reference. Exact edit prompt: `halloween-v2-prompt.txt`.

Responds to the user's request for a stronger Halloween theme and more mature UX: compact navigation, one primary advance action, dominant haunted miniature, smaller source plan, anchored room inspector, clear selection, and a dedicated prop shelf. Pumpkins, candles, cobweb textures, paper bats/ghost, orange practical lighting, and layered fog establish the seasonal identity. Core geometry remains one roofless floor with simple furniture; trees and moon can be flat background art.

This is a still mockup, not implemented software. During implementation, derive room inventory counts and source-plan geometry from shared data; the illustration's visible props do not exactly match the selected-room inventory. Keep Halloween decoration separate from the uploaded layout geometry so the source home stays recognizable.
