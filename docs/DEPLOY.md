# Deployment plan

This document records what is needed to stand up an independent production deployment of Hauntplan
under the site name **hauntplan-kiro**, separate from the original `comingtoyourhouse` deployment.
The copy is in a private GitHub repository; the new site and backend are not live yet.

## What exists today (2026-11-09)

| Item | State |
|---|---|
| GitHub repo | `thomasnguyen/hauntplan-kiro` — **private**. Must be made public before Kiroween submission (deadline 2026-12-04). |
| Netlify site | Not yet created. |
| Convex deployment | This checkout's local `.env.local` still points to the original Hauntplan dev project (`oceanic-civet-660`). The original project also has a production deployment (`content-quail-772`). A separate Convex project is recommended for an independent new site; none has been configured here. |
| Cloudflare ai-proxy auth | The Worker is live at `https://ai-proxy.corgi-quest.workers.dev`. A separate Hauntplan Bearer token has been minted in this checkout's ignored `.env.local`, but its hash is not registered with the Worker. The existing Cloudflare CLI login must be renewed before changing secrets. |
| `.env.local` | Present locally and gitignored. It contains the original dev Convex connection; do not use it as this site's production target. |

---

## 1. Netlify site

### Create the site

Create a new Netlify site named **hauntplan-kiro**, connected to the `thomasnguyen/hauntplan-kiro`
GitHub repo, main branch. Check that the Netlify GitHub App has access to this private repo.
If it does not, use a repo-specific read-only deploy key and a push webhook, as the original site does.

`netlify.toml` already specifies the correct build settings:

```toml
[build]
  command = "npm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "20"
```

No changes to `netlify.toml` are needed.

### Environment variables in Netlify

Set these in **Site configuration → Environment variables** before the first deploy.
Never commit these values.

| Variable | Value | Required |
|---|---|---|
| `VITE_CONVEX_URL` | Production Convex deployment URL (see §2) | Yes — without it the app works offline only |

No other `VITE_*` variables are needed for a working build. The plan reader runs server-side in
Convex, not in the browser; its secrets are Convex env vars, not Netlify env vars.

### Routing

The invite uses query parameters on `/`, so it works without a pathname redirect.
If a new pathname route is added later, configure a Netlify SPA fallback and verify it.

---

## 2. Convex production deployment

A separate Convex project keeps this copy's parties and deployments independent of the original app.
The original project already has both a dev deployment (`oceanic-civet-660`) and a production
deployment (`content-quail-772`). This local checkout currently targets that original project.
**Do not run `npx convex deploy` until `.env.local` has been reconfigured for the new project**;
the command otherwise targets the original project's production deployment.

Steps (run locally, not automated here):

```bash
# 1. Reconfigure this checkout for a new Convex project (interactive):
npx convex dev --configure new --once
# 2. Confirm .env.local now names the new dev deployment and new project.
# 3. After checking the target project, deploy its production functions:
npx convex deploy
# 4. Put that new project's production URL in Netlify as VITE_CONVEX_URL.
```

The Convex schema (`convex/schema.ts`) and functions (`convex/*.ts`) are committed and deploy
when `npx convex deploy` is run against the intended project.

### Plan reader env vars (Convex, optional)

The plan reader (`convex/planReader.ts`) is off unless one of two sets of env vars is present in the
Convex deployment. Without them every read returns `unavailable` and the host traces plans by hand —
this is the correct initial state.

**Proxy path (preferred, cheaper):**

```bash
npx convex env set AI_PROXY_URL   https://ai-proxy.corgi-quest.workers.dev/v1  --prod
npx convex env set --prod AI_PROXY_TOKEN  # enter the token interactively; keep it out of shell history
# optional: override the default model (Llama 4 Scout)
npx convex env set PLAN_READER_MODEL @cf/meta/llama-4-scout-17b-16e-instruct    --prod
```

**Anthropic path (fallback, more expensive):**

```bash
npx convex env set --prod ANTHROPIC_API_KEY  # enter the key interactively
```

The proxy takes precedence when both `AI_PROXY_URL` and `AI_PROXY_TOKEN` are set. To revert to
Anthropic, remove the proxy token: `npx convex env remove AI_PROXY_TOKEN --prod`.

---

## 3. Cloudflare ai-proxy token (blocked)

The plan reader's proxy path requires a Bearer token minted specifically for hauntplan-kiro and
registered in the Worker's `APP_TOKEN_HASHES` (or `PROJECT_TOKEN_HASHES`) Cloudflare secret.

**Registration is currently blocked:** the `wrangler` Cloudflare account auth is expired. Renew it
before modifying Worker secrets:

```bash
cd /Users/thomasnguyen/Desktop/ai-proxy
npx wrangler login
```

Once auth is renewed, follow the runbook in
`comingtoyourhouse/docs/local/overnight/plan-reader-cloudflare.md` §"Owner runbook", step 1–2:

1. The Hauntplan token is already stored locally in `.env.local`. Compute its SHA-256 hash without printing the token.
2. Add the hash to `APP_TOKEN_HASHES` without erasing RoomDone's entry. Read the runbook carefully;
   `wrangler secret put` replaces the whole map.
3. After approval for Workers AI usage, verify a small request to `/v1/chat/completions` returns 200.
4. Add a rate limit before enabling public plan reading; then set `AI_PROXY_TOKEN` in Convex production (§2).

Do not proceed with the proxy path until the curl check passes.

---

## 4. Making the repo public (before submission)

The Kiroween rules require a **public** GitHub repository with an open source license. This repo is
currently private. Before submitting:

1. Confirm `docs/local/` is fully gitignored (it is — see `.gitignore`).
2. Confirm no secrets are committed (`.env*` is gitignored).
3. Confirm `.kiro/` is committed and not in `.gitignore` (it is — required by the rules).
4. In GitHub: Settings → Danger Zone → Change repository visibility → Public.

The MIT license is committed as `LICENSE`. The repo's About section should detect it automatically.

---

## 5. Checklist

- [ ] Renew Cloudflare `wrangler login` auth (unblocks §3)
- [ ] Create production Convex deployment; note the URL
- [ ] Create Netlify site `hauntplan-kiro`, connect to repo, set `VITE_CONVEX_URL`
- [ ] Verify first Netlify deploy passes (`npm run build` output matches local)
- [ ] Register the locally minted ai-proxy token hash, verify with curl (§3)
- [ ] Set `AI_PROXY_URL` and `AI_PROXY_TOKEN` in Convex prod; verify plan reader returns non-`unavailable`
- [ ] Make repo public (do last, after secrets are confirmed clean)
- [ ] Add live URL to `README.md` and Kiroween Devpost submission
