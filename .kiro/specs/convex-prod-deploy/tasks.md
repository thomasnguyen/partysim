# Implementation plan: convex-prod-deploy

Task 1 is Kiro's (a committed file, no deployment, no secrets). Tasks 2–5 are owner steps that
require a shell, a browser, or static host access that Kiro must not perform.

- [x] 1. Add `netlify.toml` at the repo root
  - `command = "npm run build"`, `publish = "dist"`, `NODE_VERSION = "20"`; no functions, no redirects
  - `npm run check` passes; commit only this file with `Co-Authored-By: Kiro <noreply@kiro.dev>`
  - _Requirements: 2.1, 2.5, 4.1, 4.3, 4.4_

- [x] 2. **Owner step:** create the Convex production deployment
  - From the repo root on the owner's machine, while signed in to Convex: `npx convex deploy`
  - A signed-in first run creates the prod deployment; no deploy key needed
  - Note the printed prod URL — it goes into the static host's env (task 4), NOT into `.env.local`
  - `.env.local` keeps its existing dev `VITE_CONVEX_URL` unchanged
  - If AI proxy is active: `npx convex env set --prod AI_PROXY_URL <url>` and
    `npx convex env set --prod AI_PROXY_TOKEN <token>` (Convex runtime env only, not the static host)
  - _Requirements: 1.1, 1.2, 1.3, 3.1, 3.2, 3.3_

- [x] 3. **Owner step:** create or connect the static host site to the GitHub repo
  - Create a new Netlify site (or connect the existing one) to the `comingtoyourhouse` repo on `main`
  - Build command and publish directory are declared in `netlify.toml`; confirm the host picks them up
  - _Requirements: 2.1, 4.1_

- [x] 4. **Owner step:** set the prod Convex URL in the static host's environment settings
  - Add `VITE_CONVEX_URL` = the prod URL from task 2 to the host's environment variable settings
  - No other secrets go here
  - _Requirements: 2.2, 3.1_

- [ ] 5. **Owner step:** trigger the first deploy and verify
  - Push a commit to `main` (or use the host's manual deploy button) and wait for the build to pass
  - Open the live URL: the sample cottage loads in The Night stage at sunset, then darkens with the party clock
  - Build-output inspection (on the owner's machine, where `docs/local/` exists):
    `npm run build && find dist/ -name "*.plan.json" -o -name "my-house*" -o -name "*-preview*" -o -name "*evidence*"`
    — must return nothing
  - Live private-route check: request `<live-url>/__local/house.plan.json` and confirm the response
    body contains no private plan data (room names, coordinates) regardless of HTTP status
  - Two-browser check: `/?stage=invite` → copy link → phone RSVP → reply appears on laptop without reload
  - Agent verification on 2026-11-09: `https://hauntplan.netlify.app/` served commit `5ec5992`;
    build output contained no private files; `/__local/house.plan.json` returned 404 with no plan data;
    a fresh phone RSVP changed the host from 6 Going / 9 answered to 7 / 10 without reload.
    Screenshots: `docs/local/evidence/public-launch/`. Owner URL review is pending.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 4.1_

- [ ] 6. **Owner step:** confirm the remaining deployment boundaries.
  - Open because this needs the production Convex and static-host accounts. Confirm that lint remains clean after
    production configuration, and that a schema change still requires the owner's explicit production deploy.
  - _Requirements: 3.4, 4.2_
