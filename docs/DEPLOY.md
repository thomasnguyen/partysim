# Deployment state

The copied Hauntplan app has its own public repo, backend and live URL. The original
`comingtoyourhouse` site and Convex project remain separate.

| Service | Current state (2026-11-09) |
|---|---|
| GitHub | [thomasnguyen/hauntplan-kiro](https://github.com/thomasnguyen/hauntplan-kiro) is public. GitHub detects the MIT license. The original code's provenance is in [PORT.md](PORT.md). |
| Netlify | [hauntplan-kiro.netlify.app](https://hauntplan-kiro.netlify.app) is live. Site ID: `ccfb3f64-8f4f-48d8-a4a9-c283e38bae30`. It builds `main` with `npm run build`, publishes `dist`, and uses Node 20. A read-only GitHub deploy key and push webhook are configured for automatic builds. |
| Convex | The separate `hauntplan-kiro` project has dev deployment `fastidious-quail-387` and production deployment `abundant-jay-632`. Netlify's `VITE_CONVEX_URL` is `https://abundant-jay-632.convex.cloud`. The local `.env.local` points to this project's dev deployment. |
| Cloudflare | `hauntplan-ai-proxy` is deployed in the same account from the existing `ai-proxy` source at `https://hauntplan-ai-proxy.corgi-quest.workers.dev`. Its only secret is Hauntplan's token hash. The RoomDone Worker is unchanged. |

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

The public reader is on. Production Convex has `AI_PROXY_URL`, `AI_PROXY_TOKEN`,
and `PLAN_READER_MODEL` set; Netlify has none of those secrets. The model is
`@cf/meta/llama-4-scout-17b-16e-instruct` through the dedicated Worker. Its
proxy code predates this repo and is reused unchanged. Kiro CLI wrote the atomic
Convex quota: at most four valid read attempts per UTC day across this public
deployment. A read can make one repair call, so the maximum is eight model calls
per day through this app. The quota consumes a slot even when the model fails.

On 2026-11-10 UTC, the public phone flow read the bundled fictional sample plan
in about 12 seconds and produced an editable five-room draft; Convex recorded one
quota attempt. The picture labels six rooms, so Scout missed Dining in this run.
See the ignored `docs/local/evidence/live-plan-reader/phone-after-read.png`.
Cloudflare's [pricing page](https://developers.cloudflare.com/workers-ai/platform/pricing/)
lists a 10,000-Neuron daily free allocation and the
[Scout model page](https://developers.cloudflare.com/workers-ai/models/llama-4-scout-17b-16e-instruct/)
lists its token pricing. The app's four-read cap does not control other Workers AI
usage on the same account; check the Cloudflare dashboard for account usage.
