---
inclusion: always
---

# Tech stack and workflow

## Stack

| Layer | Choice | Notes |
|---|---|---|
| UI | React 19, TypeScript 7 (strict, `verbatimModuleSyntax`, `erasableSyntaxOnly`) | no `enum`, no parameter properties, type-only imports as `import type` |
| 3D | three 0.187 via `@react-three/fiber` 9, `@react-three/drei` 10, `@react-three/postprocessing` | one orthographic `Canvas`, `dpr={[1, 2]}` |
| State | zustand 5 | one store in `src/state/store.ts`; small feature stores (`trailer`, `editor`, `invite`) beside their feature |
| Styling | plain CSS, tokens in `src/index.css`, one `.css` per feature in `src/ui` | no CSS-in-JS, no Tailwind, no component library |
| Fonts | `@fontsource-variable/nunito`; `@fontsource/fredoka` | Nunito is the UI's only typeface; Fredoka 600 sets the wordmark alone (`--font-brand`, and the loader in `index.html`) |
| Build | Vite 8, `npm run build` = `tsc -b && vite build` | must pass before a step is done |
| Lint | oxlint, type-aware (`npm run lint`), config `.oxlintrc.json` | zero warnings: any warning fails. Errors: hook rules, exhaustive switches, floating/misused promises, needless assertions, the layer order |
| Dead code | knip (`npm run unused`), config `knip.json` | unused files and exports; run before committing |
| Tests | Vitest 5 (`npm test`), fast-check 4, config `vitest.config.ts` | the pure layers only, under `tests/`; property tests share one fixed seed in `tests/shared/fcConfig.ts`; the tests never import a view, a store (except the editor's history store `useEditor`), `convex/`, React or three |
| Backend | Convex (`convex/`), `npm run convex` | dev deployment URL in `.env.local` as `VITE_CONVEX_URL` |
| Data | `src/party/db.ts` (`PartyDb`): Convex when `VITE_CONVEX_URL` is set, `localStorage` otherwise | nothing above the adapter changes |
| Media scripts | `scripts/haunt-photo.mjs` (Node, image edit via a CLI tool) | runs only on the owner's machine; outputs are private |

The pure layers are tested (`npm test`); the views are not. **Verify a view by looking.** Run it, screenshot it at
real size (1440x900 desktop, 390x844 phone), film anything that moves. The sanctioned automated checks are
`npm run build`, `npm run lint`, `npm run unused`, `npm test`, `node scripts/sim-props.mjs` (the five that
`npm run gates` runs, in that order) and the perf probe. `docs/GATES.md` lists them and what stays a look.

## Commands

```
npm run dev        # Vite on http://localhost:5173
npm run build      # typecheck + bundle; the definition of "compiles"
npm run lint       # oxlint, type-aware, zero warnings
npm run check      # build then lint: the one command that says a step compiles
npm test           # the pure layers' tests (Vitest, fast-check); FC_SEED and FC_RUNS change the property runs
npm run gates      # build, lint, unused, tests, the sim property check: what CI runs; must pass before a step is done
npm run lane -- <name>   # a git worktree on its own branch for one spec (see lanes.md)
npm run crew:bots  # this project's Kiro Crew Bots: show them, or create them with -- --apply
npm run unused     # knip: unused files and exports
node scripts/shots.mjs --url "/" --click rail-shop   # before (main) and after (this lane) + compare.png
npm run convex     # Convex dev: push functions and schema, watch
npm run preview    # serve dist/
```

Useful URLs on the dev server: `/?perf` shows the frame probe chip; `/?stage=setup` or `/?stage=invite`
opens a host stage directly; `/?invite=1&to=Priya` boots the guest page.

## Conventions that keep the app fast

- **The sim is pure.** `src/sim/world.ts` owns typed arrays; React and three only read from it. No
  `new`, array literals or closures inside `step()` or `useFrame`. No `setState` inside `useFrame`.
- **Instance anything that repeats.** One `InstancedMesh` per repeated part. Shared materials. One
  shadow-casting light. No per-guest lights.
- **Motion is transforms and opacity only.** Never animate width, height, padding or margin. Use the
  easing and duration tokens in `src/index.css`. `prefers-reduced-motion` stops camera moves and hops.
- **Anything about a place is tagged over the place** through `src/ui/anchorBridge.ts`, not duplicated in
  the HUD.
- **`data-testid="kebab-name"`** on every control a demo or script clicks, so restyles never break a
  recording or the probe (`party-tally`, `perf`, the party slider).

## Secrets and private data

- Secrets live in `.env.local` only. The repo is public. Never commit a key, and never read one into
  client code except through `import.meta.env.VITE_*` for a value that is safe to publish.
- `docs/local/` is gitignored and holds the owner's real plan, photos and notes. Two dev-only Vite
  plugins in `vite.config.ts` serve it at `/__local/*`; production builds never include it.
- `.kiro/` is committed in full. Never add it, or any folder inside it, to `.gitignore`.

## Finishing a step

1. `npm run gates` passes (`npm run build`, `npm run lint`, `npm run unused`, `npm test` and the sim property check). A change to a pure layer carries a test; a change to a view is looked at.
2. Look at it: a screenshot or a short recording at real size, saved under `docs/local/evidence/`.
3. Log a design decision in `.design/decisions.md` if a visible choice was made; check `.design/vetoes.md` first.
4. Commit with a message that says what changed for the viewer. Add a line to `docs/local/status.md`.
