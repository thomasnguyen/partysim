---
inclusion: auto
name: private-data
description: Rules for the owner's real house plan, listing photos, haunted photo previews, guest names, seeds and sample content, secrets and .env files. Use when touching docs/local, src/local, src/preview, src/party/seed.ts, src/sim/names.ts, src/layout/samples.ts, scripts/haunt-photo.mjs, vite.config.ts or .gitignore.
---

# Private data and invented content

This repo is public and the product is about someone's real home. Two lines never cross.

## The owner's house stays on the owner's machine

- The real plan is `docs/local/house/my-house.plan.json`; haunted previews are `docs/local/previews/`.
  Both folders are gitignored. Two dev-only Vite plugins (`apply: 'serve'`) in `vite.config.ts` serve
  them at `/__local/house.plan.json` (only when the dev server is started with `LOCAL_HOUSE_PLAN`) and
  `/__local/previews/*`. `vite build` ignores those plugins, so a deployment boots the invented default house
  (`src/layout/homePlan.ts`) with its generated photos and never the owner's. Keep that contract: never import a file
  from `docs/local` into `src/`, never copy one into `public/` or `src/assets/`.
- Stills and recordings of the owner's house go in `docs/local/evidence/`, never in `docs/` proper.
- Real house photos need the owner's permission before any use; the house-number text on a front photo
  is private even in a generated image.

## Sample content is invented

- Guest names come from `INVENTED_NAMES` in `src/sim/names.ts`. Seeds in `src/party/seed.ts` the three
  layouts in `src/layout/samples.ts` and the default house in `src/layout/homePlan.ts` are fiction. Never add a real person's name, a real street address,
  or a real phone number to code, seeds, mocks, screenshots or docs. If a name sounds like a specific real
  person, pick another.
- Catalog products in `src/shop/catalog.ts` are real and verified (retailer, URL, price). That is the one
  place real-world data belongs, and it is about products, not people.

## Secrets

- `.env.local` only, matched by the `.env*` ignore rule. Nothing with `sk-`, `AKIA`, `gh[ps]_` or a
  private key ever enters a tracked file. Client code reads only `import.meta.env.VITE_*` values that
  are safe to publish (a Convex deployment URL is; an API key is not).
- `.kiro/` is committed in full and must never appear in `.gitignore`.
