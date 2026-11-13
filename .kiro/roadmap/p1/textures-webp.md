# textures-webp: ship the scene textures and the toy icons as WebP
- **Why:** a slow phone downloads about 6.4 MB of PNG textures and icons before the house rises (`slow-phone-load` is not met); the same pictures as WebP are about 0.9 MB.
- **Size:** S · **After:** none · **Overlaps lane:** none (it rewrites one import line per icon in ten `src/ui` and `src/editor` files; a lane that edits those import lines will conflict)
- **Read first:**
  - `docs/local/evidence/slow-phone-load/REPORT.md` (read only): "about 3 MB of PNGs start downloading at mount"; item 1 and 2 name the icons and `moon-haze.png`.
  - `src/scene/textures.ts` (read only): `t = new THREE.TextureLoader().load(url, done, undefined, done)` (line 100). three's `TextureLoader` loads a WebP URL the same way as a PNG URL, so no loader change is needed.
  - The texture imports this brief changes (11 lines):
    - `src/scene/Yard.tsx` lines 16-18: `import lawnGrainUrl from '../assets/textures/lawn-grain.png'`, `paversUrl ... pavers.png`, `deckUrl ... deck-planks.png`.
    - `src/scene/materials.ts` lines 4-6: `paint-strokes.png`, `plaster.png`, `floor-boards.png`.
    - `src/scene/Furniture.tsx` lines 18-20: `rug-warm.png`, `rug-cool.png`, `concrete.png`.
    - `src/scene/decor/Decor.tsx` lines 25-26: `import cobwebUrl from '../../assets/textures/cobweb.png'`, `import moonHazeUrl from '../../assets/textures/moon-haze.png'`. Lines 23-24 (`bulb-glow.png`, `ember.png`) stay PNG.
  - The icon imports this brief changes (62 lines, every `import x from '../assets/icons/<name>.png'`): `src/ui/BuildRail.tsx` (13, lines 13-25), `src/ui/shopArt.tsx` (24, lines 4-27), `src/ui/SkyClock.tsx` (2, lines 5-6), `src/ui/PlacePanel.tsx` (4), `src/ui/LooksTray.tsx` (5, lines 8-12), `src/ui/Setup.tsx` (2, lines 27-28), `src/ui/PartyFeed.tsx` (7, lines 16-22), `src/ui/PlanReader.tsx` (3, lines 8-10), `src/editor/Editor.tsx` (1, line 16), `src/ui/Cohost.tsx` (1, line 11: `jackPng`, Jack's clay art, so the icon set is now 45 files).
  - `src/ui/Cohost.tsx` also reads the icon folder by glob, lines 15-16: `import.meta.glob<string>('../assets/icons/*.png', ...)` and `ICONS[`../assets/icons/${stem}.png`]`. The glob must become `*.webp` or every card row's art falls back to the pumpkin. Step 4 does it.
  - `src/vite-env.d.ts` (read only): `/// <reference types="vite/client" />` already types `*.webp` imports.
  - `index.html` (read only): the loader uses `/src/assets/brand/mark-unlit.png`, `/src/assets/brand/mark.png` and `favicon.png`. `src/assets/brand/` is not touched.
- **Before you change code, shoot the before and record the bytes:**
  - `node scripts/shots.mjs --url "/?stage=plan" --only before`
  - `npm run build` then `ls -l dist/assets | grep -E '\.(png|webp)$' | awk '{s+=$5; n++} END {print n" files, "s" bytes"}'`. Expected on main 2087c35: `61 files, 6626869 bytes` (measured on 2087c35). Write the number down for the report.
- **Steps:**
1. Make the 11 texture WebPs. Run exactly (from the repo root):
```sh
cd src/assets/textures
/opt/homebrew/bin/cwebp -quiet -q 90 concrete.png -o concrete.webp
/opt/homebrew/bin/cwebp -quiet -q 90 deck-planks.png -o deck-planks.webp
/opt/homebrew/bin/cwebp -quiet -q 90 floor-boards.png -o floor-boards.webp
/opt/homebrew/bin/cwebp -quiet -q 90 lawn-grain.png -o lawn-grain.webp
/opt/homebrew/bin/cwebp -quiet -q 90 paint-strokes.png -o paint-strokes.webp
/opt/homebrew/bin/cwebp -quiet -q 90 pavers.png -o pavers.webp
/opt/homebrew/bin/cwebp -quiet -q 90 plaster.png -o plaster.webp
/opt/homebrew/bin/cwebp -quiet -q 90 rug-cool.png -o rug-cool.webp
/opt/homebrew/bin/cwebp -quiet -q 90 rug-warm.png -o rug-warm.webp
/opt/homebrew/bin/cwebp -quiet -q 90 -alpha_q 100 -exact cobweb.png -o cobweb.webp
/opt/homebrew/bin/cwebp -quiet -q 90 -alpha_q 100 -exact moon-haze.png -o moon-haze.webp
cd ../../..
```
`ls src/assets/textures/*.webp | wc -l` must print 11.
2. Make the 45 icon WebPs. Run exactly (from the repo root):
```sh
cd src/assets/icons
for n in animatronic apples backdrop bag bat blueprint camera candles carvingkit cobwebs cups drinks firepit fog fogfluid ghost ghostpencil-up ghostpencil glowballs glowsticks guest-cat guest-ghost guest-pumpkin guest-skeleton guest-vampire guest-witch hay jack lanterns markers mic moon pathlights pingpong plan pumpkin speaker stringlights sun ticket toiletpaper tombstones tracingpaper trails tub; do /opt/homebrew/bin/cwebp -quiet -q 90 -alpha_q 100 $n.png -o $n.webp; done
cd ../../..
```
`ls src/assets/icons/*.webp | wc -l` must print 45.
3. Point the texture imports at the WebPs. Run exactly:
```sh
sed -i '' -E "s#(assets/textures/(concrete|deck-planks|floor-boards|lawn-grain|paint-strokes|pavers|plaster|rug-cool|rug-warm|cobweb|moon-haze))\.png'#\1.webp'#" src/scene/Yard.tsx src/scene/materials.ts src/scene/Furniture.tsx src/scene/decor/Decor.tsx
```
After it, `src/scene/decor/Decor.tsx` reads, for example:
```ts
import bulbGlowUrl from '../../assets/textures/bulb-glow.png'
import emberUrl from '../../assets/textures/ember.png'
import cobwebUrl from '../../assets/textures/cobweb.webp'
import moonHazeUrl from '../../assets/textures/moon-haze.webp'
```
4. Point the icon imports at the WebPs. Run exactly:
```sh
sed -i '' -E "s#(assets/icons/[a-z-]+)\.png'#\1.webp'#" src/ui/BuildRail.tsx src/ui/shopArt.tsx src/ui/SkyClock.tsx src/ui/PlacePanel.tsx src/ui/LooksTray.tsx src/ui/Setup.tsx src/ui/PartyFeed.tsx src/ui/PlanReader.tsx src/editor/Editor.tsx src/ui/Cohost.tsx
sed -i '' -E 's#icons/\*\.png#icons/*.webp#; s#icons/\$\{stem\}\.png#icons/${stem}.webp#' src/ui/Cohost.tsx
```
The first command also turns the `pumpkin.png` fallback on `src/ui/Cohost.tsx` line 16 into `.webp`; the second turns the glob on line 15 and the `${stem}` lookup on line 16. Variable names (`pumpkinPng`, `sunPng` ...) stay as they are. Then `git diff --stat` must show exactly 14 files and 75 changed lines each way (11 texture lines, 62 icon import lines, 2 Cohost glob lines).
5. Confirm nothing still imports a converted PNG. Run:
```sh
grep -rnE "assets/icons/[a-z-]+\.png|assets/textures/(concrete|deck-planks|floor-boards|lawn-grain|paint-strokes|pavers|plaster|rug-cool|rug-warm|cobweb|moon-haze)\.png|icons/\*\.png|stem\}\.png" src scripts index.html
```
It must print nothing (exit code 1).
6. Remove the 56 PNGs that nothing imports any more. Run exactly (from the repo root):
```sh
cd src/assets/textures
git rm -q concrete.png deck-planks.png floor-boards.png lawn-grain.png paint-strokes.png pavers.png plaster.png rug-cool.png rug-warm.png cobweb.png moon-haze.png
cd ../icons
for n in animatronic apples backdrop bag bat blueprint camera candles carvingkit cobwebs cups drinks firepit fog fogfluid ghost ghostpencil-up ghostpencil glowballs glowsticks guest-cat guest-ghost guest-pumpkin guest-skeleton guest-vampire guest-witch hay jack lanterns markers mic moon pathlights pingpong plan pumpkin speaker stringlights sun ticket toiletpaper tombstones tracingpaper trails tub; do git rm -q $n.png; done
cd ../../..
git add src/assets/textures/*.webp src/assets/icons/*.webp
```
`src/assets/textures/originals/` keeps every full-size PNG; `bulb-glow.png`, `ember.png` and all of `src/assets/brand/` stay.
- **Check:** `npm run check` passes. Then:
  - `ls -l dist/assets | grep -E '\.(png|webp)$' | awk '{s+=$5; n++} END {print n" files, "s" bytes"}'` prints `61 files, 1124957 bytes` (measured in the dry run; within a few hundred bytes is fine). That is 83% less than the 6626869 before; the 56 converted files alone go from 6442954 to 941042 bytes (textures 3860115 to 480120, icons 2582839 to 460922). It must be at least 40% less.
  - `node scripts/shots.mjs --url "/?stage=plan" --same --note "WebP textures and icons: the house, the rail and the sky pill look the same"`
  - `node scripts/shots.mjs --tag night --url "/?stage=plan" --eval "__toyStore.getState().seekParty(150)" --click rail-shop --same --note "Night, shop sheet open: the moon haze, cobwebs and shop art look the same"`
  - `node scripts/shots.mjs --tag phone --phone --url "/?invite=1&to=Mabel" --same --note "Guest page: the house behind the invite looks the same"`
  - Open `docs/local/evidence/textures-webp/compare.png`, `compare-night.png` and `compare-phone.png` and check:
    - the floor boards, rugs, plaster walls, lawn, pavers, deck and garage concrete look the same before and after: no blockiness, no colour shift, no banding.
    - the rail icons (Decor pumpkin, Yard reaper, Events, Looks ghost, Flow, Plan, Shop bag) and the sun or moon in the stage 2 pill have clean edges: no dark or white fringe, no square behind them.
    - at night (`compare-night.png`): the shop sheet's product pictures have clean edges; the moon haze over the yard and the cobwebs look the same.
    - unchanged: every label, number and the camera framing. Guests may stand in different places (the sim is live); that is not a difference.
- **Watch out:**
  - `-alpha_q 100` keeps the transparency of every icon and of `cobweb` and `moon-haze` lossless. `-exact` keeps the colour under fully transparent pixels of the two scene textures, which three.js samples at their edges; do not drop it for those two.
  - q 90 was picked by eye: at q 80 the opaque textures are another 80 KB smaller, but q 90 leaves headroom. Do not lower it.
  - `sed -i ''` is the macOS form. If `sed` complains about `-i`, you are on GNU sed: use `sed -i -E` (no `''`) with the same expression.
  - `tracingpaper` is only in the editor's lazy chunk; it is converted too so the icon folder stays one format.
  - The `prompts.json` and `README.md` files in `src/assets/icons/` and `src/assets/textures/` record how the art was generated and still say `.png`. That is history; leave it.
- **Do not touch:** `src/assets/brand/` (the loader in `index.html` and the HUD wordmark share `mark.png`), `bulb-glow.png`, `ember.png`, `src/assets/textures/originals/`, `src/scene/textures.ts`, any variable name, `vite.config.ts`.
- **Stop and set the row to `blocked` if:** `/opt/homebrew/bin/cwebp` does not exist (`ls /opt/homebrew/bin/cwebp`); the grep in step 5 prints a line; `npm run check` fails with a missing `.png` module; or a compare shows a fringe, a box or a colour shift you cannot remove without lowering the quality setting.
- **Done when:** the image bytes in `dist/assets` drop by at least 40% (expected 6626869 to about 1124957) and the three compares show the same house, icons and guest page.
- **Report:** row id `textures-webp`; lane `lane/textures-webp`; commit hash; the before and after byte lines; evidence `docs/local/evidence/textures-webp/` (compare.png, compare-night.png, compare-phone.png); not verified: the 3G load time (re-run `docs/local/evidence/slow-phone-load/measure.mjs` if the owner asks).
