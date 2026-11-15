# Tasks: live floor-plan reader

- [x] 1. Add the atomic Convex daily read reservation in `convex/planReaderQuota.ts` and call it from `convex/planReader.ts` after input validation and before inference. Cap at four attempts per UTC day; return a clear busy result when full.
- [x] 2. Run `npm run build` and inspect the existing upload flow. Commit the source change and this spec.
- [x] 3. Deploy `hauntplan-ai-proxy` from the existing Cloudflare proxy source and register only PartySim's token hash. Verify `/health` and authenticated model access without printing the token.
- [x] 4. Deploy Convex functions and set production-only `AI_PROXY_URL`, `AI_PROXY_TOKEN`, and `PLAN_READER_MODEL`.
- [x] 5. Use the public app's bundled sample floor plan for one real model read. Capture a phone-size editable-draft screenshot; record the outcome and update `docs/DEPLOY.md` and `docs/local/status.md`.
