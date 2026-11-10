# Requirements: Convex production deployment and host environment

## Introduction

The dev deployment used for local testing is not safe to hand to real guests. A production Convex
deployment is a separate, stable deployment whose URL is published in the static host's build env — the
dev URL in `.env.local` is kept intact for local work and is never replaced. `dist/` must be served from
a static host so a stranger's first load sees the sample cottage, with no private files and no dev-only
routes.

The two items are coupled: neither is useful alone, so this spec covers them together as a single runbook
the owner executes once. Task 1 (the `netlify.toml`) is the only code change; every other step is an
owner action.

## Glossary

- **Dev deployment:** `npx convex dev` — rebuilds functions on code changes, used only on `localhost`.
- **Prod deployment:** `npx convex deploy` — a stable, versioned deployment whose URL is safe to publish;
  a signed-in `npx convex deploy` creates it on first run with no deploy key required.
- **Host env:** environment variables set in the static host's UI for the build — separate from `.env.local`.
- **Private files:** `docs/local/` contents — the owner's real house plan, photos and evidence. These are
  gitignored and must never reach `dist/` or any deploy.
- **Owner-confirmed live URL:** the URL the owner verifies after the first successful deploy; not assumed
  in advance in this spec.

## Requirement 1: a stable Convex production deployment exists

**User Story:** As a host, I want my guests' replies to go to a stable server, so that I can share the link
without worrying that a future code change breaks the party record.

#### Acceptance Criteria

1. WHEN the owner runs `npx convex deploy` while signed in to Convex THE SYSTEM SHALL push
   `convex/schema.ts`, `convex/docs.ts`, `convex/parties.ts`, `convex/planReader.ts` and
   `convex/planReaderProxy.ts` to a production deployment on the owner's Convex team, creating it on
   first run if it does not yet exist.
2. THE SYSTEM SHALL keep `.env.local`'s existing `VITE_CONVEX_URL` (the dev deployment URL) unchanged for
   local development; the prod URL is added only to the static host's environment settings.
3. WHEN the plan-reader AI proxy is used in production THE SYSTEM SHALL read `AI_PROXY_URL` and
   `AI_PROXY_TOKEN` from Convex production environment variables set via `npx convex env set --prod`,
   never from `.env.local` or any committed file.

## Requirement 2: the static site is on a public host

**User Story:** As a stranger who receives a link, I want the live URL to load the sample
cottage in The Night stage at sunset, so that I can see the app without installing anything.

#### Acceptance Criteria

1. WHEN a browser loads the owner-confirmed live URL THE SYSTEM SHALL serve `dist/index.html` and all
   assets from the host's CDN.
2. THE SYSTEM SHALL build `dist/` with `npm run build`, with `VITE_CONVEX_URL` set to the prod deployment
   URL in the static host's environment settings (not from `.env.local`).
3. WHEN `/__local/*` is requested on the production host THE SYSTEM SHALL NOT expose any content from
   `docs/local/`; the response may be any status, but it MUST NOT contain private plan data, photos or
   evidence files. The two dev-only Vite plugins are `apply: 'serve'` and are never bundled.
4. THE SYSTEM SHALL NOT include any file from `docs/local/` in `dist/`; the gitignore rule already prevents
   it, but the build MUST be verified on a machine where `docs/local/` exists.
5. WHEN the static host builds the site it SHALL run `npm run build` with Node ≥ 20 and the prod
   `VITE_CONVEX_URL` env var set.

## Requirement 3: secrets never enter the repo

#### Acceptance Criteria

1. The prod `VITE_CONVEX_URL` SHALL exist only in the static host's environment settings — never committed.
2. `.env.local` SHALL continue to hold the dev `VITE_CONVEX_URL` for local work; it is gitignored and
   is never the source of truth for the production build.
3. AI proxy credentials SHALL be set via `npx convex env set --prod` and read by `convex/planReaderProxy.ts`
   as Convex environment variables; they are never set in `.env.local` or the static host's env.
4. THE SYSTEM SHALL CONTINUE TO pass `npm run lint` with no new secrets in any `src/` or `convex/` file.

## Requirement 4: deploy is repeatable

**User Story:** As the owner, I want to be able to push a new build after changing the app, so that the
live site always reflects the latest commit.

#### Acceptance Criteria

1. WHEN the owner pushes a commit to `main` on GitHub, the static host SHALL automatically run
   `npm run build` and deploy the result (continuous deployment via GitHub integration).
2. WHEN the Convex schema changes THE SYSTEM SHALL require the owner to run `npx convex deploy` manually
   before pushing to `main`, so the prod functions are always in sync with the client.
3. A `netlify.toml` at the repo root SHALL declare the build command (`npm run build`), the publish
   directory (`dist`), and the Node version (`20`).
4. THE SYSTEM SHALL NOT use Netlify Functions or any server-side compute; the site is fully static.
