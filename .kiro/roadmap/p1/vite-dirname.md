# vite-dirname: the build stops warning about the Vite config
- **Why:** every `npm run build` opens with a Vite warning: "Your Vite config uses features that are unsupported by `configLoader: 'native'`... `__dirname` (vite.config.ts:15:58). Use `import.meta.dirname` instead". Native config loading is planned as Vite's default, and then the two dev-only plugins that serve the owner's private plan and photo previews from `docs/local/` would break. `import.meta.dirname` is the same folder in an ES module (Node 20.11 and later).
- **Size:** S · **After:** none · **Overlaps lane:** none (only `vite.config.ts`).
- **Files:** `vite.config.ts`. Nothing else.
- **Read first:** `vite.config.ts` lines 1-45: `localHouse` (line 15 uses `__dirname`) and `localPreviews` (line 39 uses `__dirname`). Both plugins have `apply: 'serve'`, so a production build never runs them.
- **Before you change code:** `mkdir -p docs/local/evidence/vite-dirname && npm run build > docs/local/evidence/vite-dirname/build-before.txt 2>&1`. It contains "unsupported by `configLoader: 'native'`".
- **Steps:**
1. `vite.config.ts`. Find:
```ts
  configureServer(server) {
    const file = process.env.LOCAL_HOUSE_PLAN ?? resolve(__dirname, 'docs/local/house/my-house.plan.json')
    server.middlewares.use('/__local/house.plan.json', (_req, res) => {
```
Replace with:
```ts
  configureServer(server) {
    const file = process.env.LOCAL_HOUSE_PLAN ?? resolve(import.meta.dirname, 'docs/local/house/my-house.plan.json')
    server.middlewares.use('/__local/house.plan.json', (_req, res) => {
```
2. `vite.config.ts`. Find:
```ts
  configureServer(server) {
    const dir = resolve(process.env.LOCAL_PREVIEWS ?? resolve(__dirname, 'docs/local/previews'))
    server.middlewares.use('/__local/previews', (req, res) => {
```
Replace with:
```ts
  configureServer(server) {
    const dir = resolve(process.env.LOCAL_PREVIEWS ?? resolve(import.meta.dirname, 'docs/local/previews'))
    server.middlewares.use('/__local/previews', (req, res) => {
```
- **Check:** `npm run check` passes. `npm run build > docs/local/evidence/vite-dirname/build-after.txt 2>&1`: the `configLoader` and `__dirname` lines are gone (the "Some chunks are larger than 500 kB" note stays; it is not this row's). `grep -c __dirname vite.config.ts` prints 0. Then `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --same --note "nothing a viewer sees changes"`. Open `docs/local/evidence/vite-dirname/compare.png`: both sides are the same night (the shots script runs the dev server through this config, so the plugins loaded).
- **Watch out:** change only the two `__dirname` words. Do not change `resolve`, the env variable names or the middleware paths.
- **Do not touch:** any file but `vite.config.ts`; `package.json`; `.design/`; anything under `convex/`.
- **Stop and set the row to `blocked` if:** either Find does not match exactly once, or the after shot fails to load the app.
- **Done when:** the build no longer prints the native config loader warning and the dev server still serves the app.
- **Report:** row id `vite-dirname`; lane `lane/vite-dirname`; commit hash; evidence `docs/local/evidence/vite-dirname/` (build-before.txt, build-after.txt, compare.png).
