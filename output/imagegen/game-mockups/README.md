# Playable-world UI explorations

Three still mockups generated with OpenAI's built-in image generator on 2026-11-07, responding to the request for a more game-like interface with cool animation. Exact prompts and motion concepts are in `prompts.json`. These are static visual concepts, not rendered animations or implemented features. All houses are fictional.

## Midnight Builder
`04-midnight-builder.png` — sculptural house, decor inventory, placement preview, nightfall control, and shot thumbnails.

Proposed motion: a dragged prop lifts out of its inventory slot, snaps onto the porch, and releases fog that rolls down the steps. Nightfall lights windows in sequence. The trailer action moves the camera toward the front door. An orbitable house requires real geometry; a layered illustration can support smaller parallax movements without implying reconstruction from photos.

## The Door
`05-youre-invited.png` — guest RSVP as a first-person encounter with a haunted front door.

Proposed motion: the door subtly breathes, the invitation flutters, and the handle tilts on hover. A successful RSVP folds the invitation away and opens the door to a confirmation scene. The transition should follow successful RSVP persistence, not imply success prematurely.

## Haunt Map
`06-haunt-map.png` — photos, haunting, trailer, and invitations become locations in a miniature adventure world.

Proposed motion: selecting a step carries a light pulse along the route, the camera travels toward that location, and its controls arrive. Fog and lanterns provide restrained ambient movement. Production should make the route order more explicit: photos → house → trailer → invitations.

## Motion implementation direction
Use the existing eye-candy motion tokens: quick hover response, a short snap for prop placement, staggered reveals, and one 900ms cinematic transition per scene. Concentrate movement around the action rather than animating every object constantly. A reduced-motion alternative preserves all actions. The real-photo transformation still needs a faithful before/after surface; these fantasy houses are visual direction, not output fidelity evidence.

All three generated images visually inspected at 1586 × 992. No application code changed in this round.
