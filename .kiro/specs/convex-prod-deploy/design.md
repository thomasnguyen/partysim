# Design: Convex production deployment and host environment

## Overview

One new file (`netlify.toml`) is committed; everything else is owner steps. No app code changes.
`.env.local` keeps the dev deployment URL untouched — it is the local working URL. The prod URL lives
only in the static host's environment settings.

```
owner's shell                    Convex dashboard            Static host UI
─────────────────────            ───────────────────         ──────────────────────────
npx convex deploy   ──────────▶  prod deployment             VITE_CONVEX_URL=<prod-url>
  (signed-in, first run          URL printed                  (build env only)
   creates it)                   ▲
npx convex env set --prod ───────┘
  AI_PROXY_URL / AI_PROXY_TOKEN
  (Convex runtime env only)

.env.local unchanged             GitHub push to main ──────▶ npm run build → dist/ deployed
(dev URL stays)
```

## The one new file: `netlify.toml`

```toml
[build]
  command = "npm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "20"
```

No redirects, no functions. The app reads `?stage=`, `?invite=`, `?p=` as root query params (not path
segments), so every deep link already resolves to `dist/index.html` without any path rewriting. No
`[[redirects]]` block is needed.

## Convex prod deployment (owner step)

The owner runs once from the repo root while signed in to Convex:

```sh
npx convex deploy
```

A signed-in `npx convex deploy` creates the production deployment on first run — no deploy key is
required. This pushes all functions in `convex/` (schema, docs, parties, planReader, planReaderProxy).
The printed URL is added to the static host's environment settings as `VITE_CONVEX_URL`. The existing
`.env.local` entry (dev URL) is left untouched so `npm run dev` continues to work against the dev
deployment.

If the AI proxy is in use, set its credentials in the Convex production environment only:

```sh
npx convex env set --prod AI_PROXY_URL   https://...
npx convex env set --prod AI_PROXY_TOKEN <token>
```

`convex/planReaderProxy.ts` already reads these from `process.env` in the Convex runtime.

## Static host setup (owner steps)

The owner creates or connects the site on the static host of their choice. Steps:

1. Create the site (or connect the existing one) to the GitHub repo on branch `main`.
2. Set `VITE_CONVEX_URL` = the prod URL (from `npx convex deploy` output) in the host's environment
   variable settings. No other secrets go here.
3. Trigger the first build (push a commit or use the host's manual deploy button).
4. Verify the live URL loads the sample cottage in The Night stage at sunset; the party clock darkens it later.

The static host's `VITE_CONVEX_URL` is used only during `npm run build` (Vite inlines it as
`import.meta.env.VITE_CONVEX_URL`). No runtime server reads it.

## Private-files contract

`docs/local/` is already gitignored. The two Vite plugins (`localHouse`, `localPreviews`) carry
`apply: 'serve'`; Vite strips them from production builds. The build output therefore never contains
`docs/local/` content regardless of whether the folder exists on the build machine.

Verification — run on the owner's machine (where `docs/local/` is populated):

1. **Build-output inspection:** `npm run build`, then inspect `dist/` for any file whose name matches a
   known private filename pattern — plan files, preview images and evidence:
   ```sh
   find dist/ -name "*.plan.json" -o -name "my-house*" -o -name "*-preview*" -o -name "*evidence*"
   ```
   Must return nothing.

2. **Live private-route check (on the deployed site):** request
   `<owner-confirmed-live-url>/__local/house.plan.json` and confirm the response body does not contain
   any recognisable plan data (room names, coordinates). The status code may be anything; only the
   absence of private content matters.

## What waits for the owner

Tasks 2–5 in `tasks.md` are owner steps. Kiro completes task 1 (the `netlify.toml`) only.

## Verification by looking

After task 5: open the live URL in a fresh browser. The sample cottage loads in The Night stage at sunset.
Navigate to `/?stage=invite`, copy the guest link, open it in a phone browser, RSVP — the reply appears
on the laptop within a breath. `/__local/house.plan.json` does not expose private plan data.
