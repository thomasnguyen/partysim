---
inclusion: fileMatch
fileMatchPattern: ["convex/**", "src/party/**"]
---

# Convex

The backend is Convex. The dev deployment is already created; its URL is `VITE_CONVEX_URL` in `.env.local`.
Run `npm run convex` (watch + push) beside `npm run dev`. The shared party record spec is
`.kiro/specs/shared-party-record/`.

- Only `import.meta.env.VITE_CONVEX_URL` reaches the client. `CONVEX_DEPLOYMENT` and any deploy key stay in `.env.local` and the host's settings.
- Commit `convex/` including `convex/_generated/`.
- No `convex-test` or other test framework for Convex (see tech steering), and the tests under `tests/` never import from `convex/`. The pure layers are tested (`npm test`); verify the backend and the views with two browsers side by side, and `npm run gates` must pass before a step is done.

These rules override what you remember about Convex APIs:

#[[file:convex/_generated/ai/guidelines.md]]
