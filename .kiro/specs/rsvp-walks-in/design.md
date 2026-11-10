# Design: Your RSVP walks into the house

## Where it lives

`src/scene/RsvpWalkIns.tsx`, mounted in `src/scene/Scene.tsx` beside `Crowd`, outside the layout-keyed group so the
queue survives a storey switch, and not at all on the guest page (`?invite=1`, read as `CameraRig.tsx` reads it,
since `scene/` never imports `ui/`). A view only: it reads the party record and `env.haunt`; it writes nothing.

## Hearing a reply

`useReplyWatch` subscribes to `partyDb` `replies`. The first time the collection is known (`PartyDb.loaded`, a new
optional method; the Convex adapter answers from its cache, the local adapter omits it because reads are
synchronous) it records `id -> answer` as the baseline. Every later change compares against the map: a new Going
written in the last ten minutes, or an existing reply turning to Going, is pushed to a module-level queue as
`{ name, look }`. The ten-minute window keeps a hosted party's `seedOnce` (replies dated hours ago) from marching
the invented guests up the path when a phone first opens the link.

## The look

`useReply` in `src/ui/Invite.tsx` now writes `look` (the device's picked costume, when the reply is the device's own
name and it picked one) beside `answer` and `costume`. `ReplyDoc.look` is optional. The hosted validator in
`convex/docs.ts` checks only `answer` and `costume` and stores the body as `v.any()`, so no schema change or push is
needed; the host clamps an out-of-range value to the name's hashed look.

## The route (once per layout)

`routeOf(layout)`: the kerb (path centre, `streetYOf + 0.7`), the turn below the doorstep when the path is off the
door's axis, the doorstep (`door y + 0.5`) and one step inside (`door y - 0.75`). Lengths are accumulated and the
ground height (`groundY`, which rides the front steps) is sampled every 0.1 m into a `Float32Array`, so the frame
only interpolates a table.

## Drawing

The crowd's own parts, so the programs Crowd already compiled draw them and the first walker never hitches: one
`InstancedMesh` per costume for bodies and heads (capacity 3), one for faces (the painted face atlas, happy), one
for contact shadows, and one sprite per slot for the flag. Meshes are `visible = false` when empty, so an idle
party pays nothing. The walk is Crowd's stride: bob, sway, footfall squash, a forward lean; the night lift on the
paint matches the crowd's. The flag is a canvas drawn once per walker (pole, gold finial, plum swallowtail, the
name in Nunito 800), kept at 50 CSS px on screen at any zoom, anchored at the pole's foot above the head, rocking a
few degrees with the stride, depth test off so the name never hides behind a wall.

## Probe

Dev only: `window.__walkIns()` returns the queue length, the route, and a log with `Date.now()` when each reply was
heard and first drawn; `window.__walkIn(name, look?)` queues one by hand.
