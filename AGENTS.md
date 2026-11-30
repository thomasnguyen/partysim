# PartySim

Your party invite is a horror movie trailer set in your real house. What the product is: `.kiro/steering/product.md`. How the code fits together: `ARCHITECTURE.md` (read it before
your first change). The event's rules are at https://kiroween.devpost.com/rules. `docs/SPEC.md` is the original brainstorm, not the product.

## Rules

- **Tests for the pure layers, looking for the views.** `layout`, `sim`, the editor's and shop's logic, `party`, `insight`, `cohost` and the trailer's schedule are tested with Vitest and fast-check (`npm test`, files under `tests/`). The views (`ui`, `scene`, every `.tsx` file) are verified by looking: run it, screenshot it at real size, film anything that moves. `npm run gates` (build, lint, unused, tests, the sim property check) must pass before a step is done.
- **Visible work:** load the `eye-candy` skill first; larger work goes through `design-lead`. Agents make the design calls without asking. They log them in `.design/decisions.md`, and `.design/vetoes.md` overrides them.
- **Stop and ask only for:** anything public, spending money, deleting data you did not create, and claims that may not be true.
- **Sample content is invented.** Never put a real person's name or address in code, mocks or seeds. Real house photos need permission.
- **Secrets stay in `.env.local`,** never in the repo. This repo goes public.
- **Convex** is the backend (`convex/`, dev deployment URL in `.env.local` as `VITE_CONVEX_URL`). Read `convex/_generated/ai/guidelines.md` before writing Convex code. Run `npx convex dev` beside `npm run dev`.
- **Kiro:** steering in `.kiro/steering/` (product, tech, structure, lanes always on; design, sim, perf by file; `/verify` and `/kickoff` by hand), specs in `.kiro/specs/`, hooks in `.kiro/hooks/`, agents in `.kiro/agents/`, the direction in `.kiro/roadmap/` (`north_star.md` is read-only for agents; `roadmap.md` says what is next). Prefer a spec for anything that takes more than one sitting.
- **Keep `.kiro/` committed.** Never add it or any folder inside it to `.gitignore`.
- **Local notes:** `docs/local/` is gitignored; `docs/local/status.md` says what is done and what is next. Add a line when a step finishes.
- Keep replies short: what changed, the evidence, what to do next.
