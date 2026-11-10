# Design: live floor-plan reader

## Request path

`Setup` sample/upload button → `src/state/readPlan.ts` → `convex/planReader.read` → `convex/planReaderQuota.reserve` → `convex/planReaderProxy.readViaProxy` → dedicated Cloudflare Worker → Workers AI Scout → editable draft.

The existing proxy already handles image messages, JSON reply repair, and conversion to `RawPlanRead`. This spec adds a budget gate and deployment configuration; it does not rewrite the reader.

## Budget gate

Add a `planReadDays` table keyed by UTC day (`YYYY-MM-DD`) with an integer attempt count. An internal mutation reads and increments that one row atomically. The production cap is four valid attempts per day, including failed model calls. Invalid requests and unavailable configuration do not consume a slot. The action returns a short busy message when the cap is reached. The cap is global because the public app has no signed-in host identity and a per-browser counter would be trivial to evade.

The proxy may make one repair request for a malformed model reply. Four reads can therefore produce up to eight model calls. The account's Workers AI billing and free allocation remain separate from this app cap; usage must be checked in Cloudflare.

## Deployment

Deploy the existing `/Users/thomasnguyen/Desktop/ai-proxy` source as `hauntplan-ai-proxy` under the same Cloudflare account. Register the existing locally stored Hauntplan token in that Worker using its SHA-256 hash in `PROJECT_TOKEN_HASHES`. The RoomDone `ai-proxy` Worker is not modified. Set the dedicated Worker's URL and token in Hauntplan's production Convex environment. Deploy Convex functions before exposing the reader. Netlify only needs the existing public `VITE_CONVEX_URL`.

## Verification

Use the bundled fictional sample plan at the public URL, inspect the returned rooms and screenshot the editable draft at phone size. Check the Worker health endpoint, the public site, production Convex configuration names, and the repo secret guard. Do not upload any real house photo.
