# tonight-span-pm: the Tonight list says "8 pm to 1:50 am", not "8 to 1:50 am"
- **Why:** the Tonight section's caption on the guest page (and in stage 3's phone preview) reads "8 to 1:50 am". The start drops its "pm" because the code always strips the first time's suffix, so a night that runs past midnight reads as 8 am to 1:50 am. The suffix may only be dropped when both ends share it ("8 to 11 pm").
- **Size:** S · **After:** none · **Overlaps lane:** jump-bring-hidden also edits `src/ui/GuestSheet.tsx` (lines 31-34 and 63-64); this row edits line 438 only
- **Seen on 2026-11-25 (main 39d1782):** 390x844 `/?invite=1&to=Mabel`, door, Escape, `jump-tonight`: the section label reads "TONIGHT" with "8 to 1:50 am" on its right. Stage 3 (`/?stage=invite`) shows the same "8 to 1:50 am" in the phone.
- **Read first:**
  - `src/ui/GuestSheet.tsx` line 438, in `function Tonight(`: `const span = `${formatClock(startMin, { minutes: 'nonzero', suffix: false })} to ${formatClock(startMin + last.at + last.duration, { minutes: 'nonzero' })}``, shown as the Section's `status`.
  - `src/sim/clock.ts` lines 46-53 (read only): `formatClock` returns `"8 pm"`, `"8:30 pm"`, `"1:50 am"`: the time, one space, then `am` or `pm`. So the last two characters are always the suffix and `.slice(0, -3)` drops " pm".
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?invite=1&to=Mabel" --phone --click guest-door --press Escape --click jump-tonight --focus guest-tonight --note "the Tonight caption reads 8 pm to 1:50 am" --only before`
- **Steps:**
1. `src/ui/GuestSheet.tsx`. Find:
```tsx
  const span = `${formatClock(startMin, { minutes: 'nonzero', suffix: false })} to ${formatClock(startMin + last.at + last.duration, { minutes: 'nonzero' })}`
```
Replace with:
```tsx
  // "8 to 11 pm" only when both ends share am/pm; a night that runs past midnight reads "8 pm to 1:50 am"
  const from = formatClock(startMin, { minutes: 'nonzero' })
  const until = formatClock(startMin + last.at + last.duration, { minutes: 'nonzero' })
  const span = `${from.slice(-2) === until.slice(-2) ? from.slice(0, -3) : from} to ${until}`
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after) and stage 3: `node scripts/shots.mjs --tag invite --url "/?stage=invite" --focus guest-tonight --note "the phone preview's Tonight caption: 8 pm to 1:50 am"`. Open `docs/local/evidence/tonight-span-pm/compare.png` and `compare-invite.png` and check:
  - after: the caption right of "TONIGHT" reads "8 pm to 1:50 am".
  - before: "8 to 1:50 am".
  - unchanged: the gutter times ("8 pm", "8:30 pm", …) and the help line under the label.
- **Watch out:**
  - Keep `{ minutes: 'nonzero' }` on both calls; only the suffix logic changes.
  - Do not edit `formatClock` in `src/sim/clock.ts`: other callers rely on it.
  - Type the step's code exactly; `from` and `until` are new local names inside `Tonight` and clash with nothing there.
- **Do not touch:** `src/sim/clock.ts`, the `Gutter` component, anything under `convex/`.
- **Stop and set the row to `blocked` if:** the Find does not match exactly once (`grep -cF 'const span = ' src/ui/GuestSheet.tsx` prints 1).
- **Done when:** at 390x844 the guest page's Tonight caption reads "8 pm to 1:50 am".
- **Report:** row id `tonight-span-pm`; lane `lane/tonight-span-pm`; commit hash; evidence `docs/local/evidence/tonight-span-pm/` (the compare pngs); not verified: a night that ends before midnight (it should read "8 to 11:30 pm"; same code path).
