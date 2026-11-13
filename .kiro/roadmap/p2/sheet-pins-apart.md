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
  - `src/ui/setupSheet.css` (read only): `.sheet__pin--event circle { fill: #fff; stroke-width: 1.6; }` (line 44) with `vector-effect: non-scaling-stroke` (line 41). An event pin's ring is 1.6 screen px wide and half of it lies outside the disc, so two event pins `GAP` sheet px apart show only `GAP - 1.6` px of paper between them.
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
/** clear sheet px between two markers' discs, and between a disc and the map's edge: wider than the event ring's stroke */
const GAP = 6

/**
 * place the markers in order, each at the free point nearest its own spot: its spot if no placed disc is within two radii
 * plus GAP, else the first free point on rings of growing radius round it. Every candidate is clamped inside the frame
 * before it is tested, so a placed disc never crosses the edge and never comes closer than GAP to another. No randomness:
 * the same sheet always draws the same.
 */
function spread(ms: Marker[], unit: number, x0: number, y0: number, x1: number, y1: number): Marker[] {
  const min = (R * 2 + GAP) * unit
  const pad = (R + GAP) * unit
  const clampX = (x: number) => Math.min(Math.max(x, x0 + pad), x1 - pad)
  const clampY = (y: number) => Math.min(Math.max(y, y0 + pad), y1 - pad)
  const out: Marker[] = []
  const free = (x: number, y: number) => out.every((o) => Math.hypot(o.x - x, o.y - y) >= min)
  for (const m of ms) {
    const cx = clampX(m.x)
    const cy = clampY(m.y)
    let x = cx
    let y = cy
    // ring k sits k half-gaps out with 6k points on it; 60 rings reach past any map's far corner
    for (let k = 1; k <= 60 && !free(x, y); k++) {
      const steps = 6 * k
      for (let i = 0; i < steps; i++) {
        const a = 0.6 + (i / steps) * Math.PI * 2
        const qx = clampX(cx + Math.cos(a) * k * min * 0.5)
        const qy = clampY(cy + Math.sin(a) * k * min * 0.5)
        if (free(qx, qy)) {
          x = qx
          y = qy
          break
        }
      }
    }
    out.push({ ...m, x, y })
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
  - every pin 1 to 15 is a whole disc with a clear strip of paper, about as wide as a pin's digit stroke or wider, between it and every other pin; no two discs or rings touch. Look hardest at 1/14/15, 2/10, 9/13 and 4/5/12.
  - pin 6 (the corner fog machine) sits wholly inside the map border, with paper between the disc and the border.
  - the path lights' dotted run still starts at pin 4.
  - unchanged: the map's size and frame, the rooms, the walls, the legend on the right, the title.
- **Watch out:**
  - Why the first attempt failed (branch `lane/sheet-pins-apart-blocked-1`): it pushed pairs apart for 60 passes with `GAP = 3`. Measured in the browser, the closest event pins (14/15) ended 1.4 screen px apart, because the event ring's 1.6 px stroke eats most of a 3 px gap, and thing pins (4/5) ended under 3 px apart, which reads as touching. Pushing pairs apart also never proves the last pass left every pair clear. Do not go back to it.
  - This version cannot leave two discs closer than `GAP`: a marker is only ever put at a point `free()` has just accepted against every marker already placed, and every candidate is clamped inside the frame before that test. Measured on the dry run (desktop and phone, owner's house, every yard prop, fog machine in the corner): closest pair 5.1 screen px of paper, pin 6 5.9 px inside the border. The map draws at its own size on both (257 px wide), so sheet px are screen px.
  - Keep `GAP = 6`, `60` rings, `6 * k` points per ring and the start angle `0.6`. No `Math.random`: the same sheet always prints the same picture. Do not change `R`.
  - Markers are placed in `n` order, so the set-up things (1 to 9) keep their true spots and an event pin (10 to 15) is the one that steps aside. That is intended: the thing is where the host puts it; the event spot is approximate.
  - `spread` works in metres; `unit` is `px`, so `min` is two radii plus 6 sheet px between centres and `pad` keeps a disc 6 px inside the edge.
  - Pins move on the map only. The legend numbers and labels, and the 3D scene, do not change. The dotted path-lights run starts from the placed pin 4, as before.
  - It runs only when the markers or the frame change (the `useMemo` deps); 15 markers is a few thousand distance checks at most.
- **Do not touch:** `src/shop/setupMarkers.ts`, `src/ui/setupSheet.css` (the strokes stay as they are; `GAP` already allows for them), the frame math (lines 46-64), the pin and run JSX.
- **Stop and set the row to `blocked` if:** `function spread(ms: Marker[], unit: number): Marker[] {` is not in `src/ui/SetupSheet.tsx`; `const x0`, `const y0`, `const w` or `const h` is not defined above `const placed` in `PlanMap`; or, with the Steps applied exactly, the after close-up still shows two touching discs or a disc on the border (do not tune `GAP` or the rings yourself: the dry run passed with these numbers, so a failure means the code or the shot differs from the brief; say which pins).
- **Done when:** with every yard prop placed (desktop and phone), no two pin discs touch and none crosses the map border.
- **Report:** row id `sheet-pins-apart`; lane `lane/sheet-pins-apart`; commit hash; evidence `docs/local/evidence/sheet-pins-apart/` (compare.png, compare-phone.png); not verified: the three sample houses (the boot shows the owner's plan), and the printed PDF.
