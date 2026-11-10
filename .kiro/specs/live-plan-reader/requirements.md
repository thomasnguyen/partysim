# Requirements: live floor-plan reader

## Goal

The public Hauntplan site reads an uploaded floor-plan picture with Cloudflare Workers AI and opens an editable draft. The image is sent from the browser to the Hauntplan Convex action, then to a Hauntplan-specific Worker proxy. The browser never receives the proxy token.

## Acceptance criteria

1. A separate `hauntplan-ai-proxy` Worker uses the existing `ai-proxy` implementation and Cloudflare account. It has only a Hauntplan token hash; the RoomDone Worker and its token maps are unchanged.
2. Production Convex has `AI_PROXY_URL`, `AI_PROXY_TOKEN`, and `PLAN_READER_MODEL` set. The first points to the new Worker's `/v1` URL; the token stays in Convex environment variables. No secret is committed or set in Netlify.
3. The public `planReader.read` action validates image size before reserving a read. An atomic Convex mutation allows at most four valid read attempts per UTC day across the public deployment. A rejected attempt makes no model call. Failed and unreadable attempts still count, since they may consume inference.
4. The default model is Cloudflare's `@cf/meta/llama-4-scout-17b-16e-instruct`. The existing client upload and editable draft flow is used without a new screen.
5. A real call with the bundled fictional sample floor plan returns a room draft. A phone-size screenshot shows the resulting editable plan. `npm run build` passes. No test framework is added.
6. The deployment record states the model, endpoint, cap, verification result, and that the code uses the pre-existing proxy implementation. It never claims that copied code was newly authored by Kiro.
