# sheet-pins-apart: the setup sheet's numbered pins never cover each other or the map's edge
- **Why:** with every yard prop placed, pins on the sheet's map touch or cover each other (the drinks table and the two toasts, the food table and "Food's out", the reaper and "Reaper wakes") and a pin near the yard's corner is cut by the map border, so the host cannot read the numbers.
- **Size:** M (about 40 lines in one function) · **After:** none · **Overlaps lane:** sheet-title-nowrap (same file `src/ui/SetupSheet.tsx`, different lines; merges clean)
- **Read first:**
  - `src/ui/SetupSheet.tsx`:
    - `const R = 7.5` (line 18), the marker radius in sheet px.
    - `function spread(ms: Marker[], unit: number): Marker[] {` (lines 20-34): today it nudges a later marker round a ring at 2.1 R, at most 8 tries, and gives up after that. It never looks at the map's edge.
    - In `PlanMap`: the frame `const x0 = Math.max(minX, site.x)`, `const y0 = Math.max(minY, site.y)`, `const w = Math.min(maxX, site.x + site.w) - x0`, `const h = Math.min(maxY, site.y + site.d) - y0` (lines 58-61). The map's viewBox is exactly `x0 y0 w h` (line 68), so `x0..x0 + w` by `y0..y0 + h` is the drawn frame in metres.
    - `const px = 1 / scale` (line 64), one sheet px in metres, and `const placed = useMemo(() => spread(markers, px), [markers, px])` (line 66).
    - The pins: `<circle cx={m.x} cy={m.y} r={px * R} />` (line 113) and the dotted path-lights run from `m.x, m.y` to `m.to` (line 109).
  - `src/shop/setupMarkers.ts` (read only): `Marker` has `n`, `kind`, `label`, `note`, `x`, `y` and optional `to`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?sheet=1" --eval "(() => { __music.addSpeaker(); __music.addBar(); __music.addFood(); const s = __toyStore.getState(); const z = s.layout.site; s.addYardProp('pathlights', 1.6, -1.4, Math.PI, 4); s.addYardProp('fogmachine', 1.2, -1.4); s.addYardProp('fogmachine', z.x + z.w - 0.2, z.y + 0.2) })()" --focus setup-sheet-map --only before`
  The eval places a speaker, a second drinks table, a second food table, path lights, a fog machine, and a second fog machine 0.2 m inside the yard's top-right corner (the border case). In the before close-up, pin 6 is cut by the map's top-right border, and pins 1/15/14, 2/10 and 9/13 touch.
- **Steps:**
1. `src/ui/SetupSheet.tsx`. Find:
```ts
/** keep two markers that sit on the same spot from hiding each other: nudge the later one round a ring */
function spread(ms: Marker[], unit: number): Marker[] {
  const out: Marker[] = []
  for (const m of ms) {
    let x = m.x
    let y = m.y
    for (let k = 0; k < 8 && out.some((o) => Math.hypot(o.x - x, o.y - y) < R * 2 * unit); k++) {
      const a = k * (Math.PI / 4) + 0.6
      x = m.x + Math.cos(a) * R * 2.1 * unit
      y = m.y + Math.sin(a) * R * 2.1 * unit
    }
    out.push({ ...m, x, y })
  }
  return out
}
```
Replace with:
```ts
/** clear sheet px between two markers' discs, and between a disc and the map's edge */
const GAP = 3

/**
 * keep markers from hiding each other: a fixed number of passes pushes every close pair apart along the line between
 * them (two on one spot part along a set angle) and keeps each disc inside the frame. No randomness: the same sheet
 * always draws the same.
 */
function spread(ms: Marker[], unit: number, x0: number, y0: number, x1: number, y1: number): Marker[] {
  const min = (R * 2 + GAP) * unit
  const pad = (R + GAP) * unit
  const out = ms.map((m) => ({ ...m }))
  for (let pass = 0; pass < 60; pass++) {
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i]
        const b = out[j]
        const d = Math.hypot(b.x - a.x, b.y - a.y)
        if (d >= min) continue
        const ang = d > 1e-6 ? Math.atan2(b.y - a.y, b.x - a.x) : j * 2.4
        const push = (min - d) / 2
        a.x -= Math.cos(ang) * push
        a.y -= Math.sin(ang) * push
        b.x += Math.cos(ang) * push
        b.y += Math.sin(ang) * push
      }
    }
    for (const m of out) {
      m.x = Math.min(Math.max(m.x, x0 + pad), x1 - pad)
      m.y = Math.min(Math.max(m.y, y0 + pad), y1 - pad)
    }
  }
  return out
}
```
2. `src/ui/SetupSheet.tsx`. Find:
```ts
  const placed = useMemo(() => spread(markers, px), [markers, px])
```
Replace with:
```ts
  const placed = useMemo(() => spread(markers, px, x0, y0, x0 + w, y0 + h), [markers, px, x0, y0, w, h])
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the after, with the saved settings) and the phone: `node scripts/shots.mjs --tag phone --phone --url "/?sheet=1" --eval "(() => { __music.addSpeaker(); __music.addBar(); __music.addFood(); const s = __toyStore.getState(); const z = s.layout.site; s.addYardProp('pathlights', 1.6, -1.4, Math.PI, 4); s.addYardProp('fogmachine', 1.2, -1.4); s.addYardProp('fogmachine', z.x + z.w - 0.2, z.y + 0.2) })()" --focus setup-sheet-map`. Open `docs/local/evidence/sheet-pins-apart/compare.png` and `compare-phone.png` and check, in the after close-ups:
  - every pin 1 to 15 is a whole disc with a visible strip of paper between it and every other pin; no two discs touch.
  - pin 6 (the corner fog machine) sits wholly inside the map border, with a small gap to it.
  - the path lights' dotted run still starts at pin 4.
  - unchanged: the map's size and frame, the rooms, the walls, the legend on the right, the title.
- **Watch out:**
  - `spread` works in metres; `unit` is `px`, so `min` is two radii plus 3 sheet px, and `pad` keeps a disc 3 px inside the edge. Do not change `R`.
  - The pass count is fixed (60) and two markers on the exact same spot part along `j * 2.4` radians. Keep both: no `Math.random`, so the same sheet always prints the same picture.
  - `const a = out[i]` and `const b = out[j]` compiled without an undefined check in the dry run (the tsconfig does not set `noUncheckedIndexedAccess`). If the build says they may be undefined, add `if (!a || !b) continue` after them and nothing else.
  - Pins move on the map only. The legend numbers and labels, and the 3D scene, do not change.
  - With 15 pins this is 60 x 105 pair checks on a render, which is nothing; it runs only when the markers or the frame change (the `useMemo` deps).
- **Do not touch:** `src/shop/setupMarkers.ts`, `src/ui/setupSheet.css`, the frame math (lines 46-64), the pin and run JSX.
- **Stop and set the row to `blocked` if:** `function spread(ms: Marker[], unit: number): Marker[] {` is not in `src/ui/SetupSheet.tsx`; `const x0`, `const y0`, `const w` or `const h` is not defined above `const placed` in `PlanMap`; or the after close-up still shows two touching discs.
- **Done when:** with every yard prop placed (desktop and phone), no two pin discs touch and none crosses the map border.
- **Report:** row id `sheet-pins-apart`; lane `lane/sheet-pins-apart`; commit hash; evidence `docs/local/evidence/sheet-pins-apart/` (compare.png, compare-phone.png); not verified: the three sample houses (the boot shows the owner's plan), and the printed PDF.
