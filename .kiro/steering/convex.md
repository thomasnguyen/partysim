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
- No `convex-test` or other test framework (see tech steering). Verify with two browsers side by side.

These rules override what you remember about Convex APIs:

#[[file:convex/_generated/ai/guidelines.md]]
