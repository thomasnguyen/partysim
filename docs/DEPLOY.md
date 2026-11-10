# Deployment state

The copied Hauntplan app has its own public repo, backend and live URL. The original
`comingtoyourhouse` site and Convex project remain separate.

| Service | Current state (2026-11-09) |
|---|---|
| GitHub | [thomasnguyen/hauntplan-kiro](https://github.com/thomasnguyen/hauntplan-kiro) is public. GitHub detects the MIT license. The original code's provenance is in [PORT.md](PORT.md). |
| Netlify | [hauntplan-kiro.netlify.app](https://hauntplan-kiro.netlify.app) is live. Site ID: `ccfb3f64-8f4f-48d8-a4a9-c283e38bae30`. It builds `main` with `npm run build`, publishes `dist`, and uses Node 20. A read-only GitHub deploy key and push webhook are configured for automatic builds. |
| Convex | The separate `hauntplan-kiro` project has dev deployment `fastidious-quail-387` and production deployment `abundant-jay-632`. Netlify's `VITE_CONVEX_URL` is `https://abundant-jay-632.convex.cloud`. The local `.env.local` points to this project's dev deployment. |
| Cloudflare | Wrangler device login works for the account that owns RoomDone's `ai-proxy` Worker. The shared Worker has not been changed. Hauntplan's distinct token is only in local, ignored `.env.local`; its hash is not registered with the Worker or set in Convex. The AI floor-plan reader remains off. |

## Deploying changes

Push to `main` to trigger a Netlify build. The repo-specific deploy key has read access
only; the GitHub push webhook is active. `netlify.toml` holds the build settings.

Run `npx convex deploy` from this checkout when Convex functions change. Confirm
that `.env.local` still names `hauntplan-kiro` first: Convex chooses the production
deployment of the project configured there. Do not put Convex or Cloudflare secrets
in Netlify; the browser only needs `VITE_CONVEX_URL`.

## Live verification

The first manual production deploy returned 200 at `/`; the private `__local` house
path returned 404. At 1440 × 900 the invite screen rendered with its 3D house.
A phone-sized guest used an invite link carrying a party ID and submitted an RSVP
with an invented name. On reopening the same host party, its count rose from
6 going / 9 answered to 7 going / 10 answered. Evidence is in the ignored
`docs/local/evidence/public-kiro/` folder. This check proves persistence across
devices; it does not prove an update without a host reload.

## AI floor-plan reader

Production Convex has no `AI_PROXY_URL`, `AI_PROXY_TOKEN`, or `ANTHROPIC_API_KEY`,
so the reader returns its designed unavailable message. No Workers AI model call
was made during this deployment.

The existing `ai-proxy` Worker has both `APP_TOKEN_HASHES` and
`PROJECT_TOKEN_HASHES` secrets. Wrangler lists their names but cannot read their
values. Do not replace either map without the complete existing entries; doing so
could cut off RoomDone. Before turning the reader on, add a rate limit, choose an
isolated token registration path, review model cost, and verify a real floor-plan
read. Keep the proxy token on the server side in Convex.
