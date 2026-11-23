# knip-config: knip's own configuration hints are gone
- **Why:** every `npm run unused` run ends with five "Configuration hints" from knip: four `ignore` globs that match nothing in its `project` (`.claude/**`, `.kiro/**`, `.agents/**`, `convex/_generated/**`) and an `entry` pattern (`src/main.tsx`) knip already finds through Vite. They are noise under the real findings. Removing them changes what knip reads by nothing: the `project` globs never include those folders.
- **Size:** S · **After:** none · **Overlaps lane:** none (only `knip.json`).
- **Files:** `knip.json`. Nothing else.
- **Read first:** `knip.json` (5 lines of config); `package.json`'s `unused` script (read only).
- **Before you change code:** `mkdir -p docs/local/evidence/knip-config && npx knip > docs/local/evidence/knip-config/knip-before.txt; true`. Its last section is "Configuration hints (5)".
- **Steps:**
1. `knip.json`. Find:
```json
  "$schema": "https://unpkg.com/knip@5/schema.json",
  "entry": ["src/main.tsx", "scripts/*.mjs", "convex/*.ts"],
  "project": ["src/**/*.{ts,tsx}", "convex/**/*.ts", "scripts/**/*.mjs"],
  "ignore": [".claude/**", ".kiro/**", ".agents/**", "convex/_generated/**"],
  "ignoreBinaries": ["codex", "kirocrew"]
```
Replace with:
```json
  "$schema": "https://unpkg.com/knip@5/schema.json",
  "entry": ["scripts/*.mjs", "convex/*.ts"],
  "project": ["src/**/*.{ts,tsx}", "convex/**/*.ts", "scripts/**/*.mjs"],
  "ignoreBinaries": ["codex", "kirocrew"]
```
- **Check:** `npm run check` passes. `npx knip > docs/local/evidence/knip-config/knip-after.txt; true`. Compare the two files: "Configuration hints (5)" and its five lines are gone, and every other section (Unused exports, Unused exported types, any other) has the same lines as before. Then `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --same --note "nothing a viewer sees changes"`. Open `docs/local/evidence/knip-config/compare.png`: both sides are the same night.
- **Watch out:** if knip-after.txt lists any file under `.claude/`, `.kiro/`, `.agents/` or `convex/_generated/`, the ignore was doing something after all: put that one glob back and say so in the report.
- **Do not touch:** any file but `knip.json`; `package.json`; `.design/`; anything under `convex/`.
- **Stop and set the row to `blocked` if:** the Find does not match exactly once, or knip-before.txt has no "Configuration hints" section.
- **Done when:** `npx knip` prints no configuration hints and its findings are unchanged.
- **Report:** row id `knip-config`; lane `lane/knip-config`; commit hash; evidence `docs/local/evidence/knip-config/` (knip-before.txt, knip-after.txt, compare.png).
