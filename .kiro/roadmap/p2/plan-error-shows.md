# plan-error-shows: a plan file the picker cannot read says so where the host can see it
- **Why:** importing a broken file from the plan picker (`plan-import`) sets the error line "Could not read that file as JSON.", but nobody sees it. The picker stays open, and on the desktop the open picker stands right over the error line (both sit above the thumb); on a phone the line sits at `bottom: calc(var(--pad) + 70px)`, which is inside the timeline, so only an orange sliver shows at its left edge. After 4 s the error goes away and the host never learns why nothing happened.
- **Size:** S · **After:** none · **Overlaps lane:** phone-thumb-clear and plan-pick-over-tags (same file `src/ui/planthumb.css`, other lines; merge clean in any order)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan` at 1440x900: `plan-button`, then a bad JSON file on `plan-import-file`: `.plan__error` is at y 732-767 and `plan-picker` at y 591-775, so the picker covers it. At 390x844 the same: `.plan__error` at y 723-758, the timeline at y 710-834; the error is behind the timeline.
- **Read first:**
  - `src/ui/PlanThumb.tsx` lines 57-64, `pick` (the import):
    ```tsx
      const pick = async (f: File | undefined) => {
        if (!f) return
        const r = await parsePlanFile(f)
        if ('error' in r) return setError(r.error)
        const res = loadPlan(r.plan)
        if (!res.ok) return setError(`Plan has problems: ${res.problems[0]}`)
        setOpen(false)
      }
    ```
    It closes the picker only on success. Line 82 (read only): `{error && <div className="plan__error" role="alert">{error}</div>}`; the error clears itself after 4 s (lines 45-49).
  - `src/ui/planthumb.css` lines 28-29, the error's place on the desktop:
    ```css
    .plan__error {
      position: absolute; left: var(--pad); bottom: calc(var(--pad) + 96px); max-width: 320px;
    ```
    At 1440x900 that is x 37, right over the rail's Ask Jack tile (the rail runs down to y 760 beside the thumb).
  - `src/ui/planthumb.css` line 67, the phone's place for it (inside the phone block that starts at line 59):
    ```css
      .plan__error { bottom: calc(var(--pad) + 70px); max-width: calc(100vw - 32px); }
    ```
  - `docs/FEATURES.md` line 82 says "a bad file (error under the thumb, 4 s)".
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click plan-button --eval "(() => { const i = document.querySelector('[data-testid=plan-import-file]'); const dt = new DataTransfer(); dt.items.add(new File(['{nope'], 'plan.json', { type: 'application/json' })); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })) })()" --focus ".plan__error" --note "after a bad file the picker closes and the error line reads clear of the rail, above the plan caption" --only before`
- **Steps:**
1. `src/ui/PlanThumb.tsx`. Find:
```tsx
    const r = await parsePlanFile(f)
    if ('error' in r) return setError(r.error)
    const res = loadPlan(r.plan)
    if (!res.ok) return setError(`Plan has problems: ${res.problems[0]}`)
    setOpen(false)
```
Replace with:
```tsx
    const r = await parsePlanFile(f)
    // close the picker either way: left open, it stands over the error line above the thumb
    setOpen(false)
    if ('error' in r) return setError(r.error)
    const res = loadPlan(r.plan)
    if (!res.ok) setError(`Plan has problems: ${res.problems[0]}`)
```
2. `src/ui/planthumb.css`. Find:
```css
  position: absolute; left: var(--pad); bottom: calc(var(--pad) + 96px); max-width: 320px;
```
Replace with:
```css
  /* right of the rail, whose Ask Jack tile reaches down beside the thumb */
  position: absolute; left: calc(var(--pad) + 96px); bottom: calc(var(--pad) + 96px); max-width: 320px;
```
3. `src/ui/planthumb.css`. Find:
```css
  .plan__error { bottom: calc(var(--pad) + 70px); max-width: calc(100vw - 32px); }
```
Replace with:
```css
  .plan__error { left: var(--pad); bottom: 200px; max-width: calc(100vw - 32px); }
```
4. `docs/FEATURES.md`. Find:
```md
a bad file (error under the thumb, 4 s)
```
Replace with:
```md
a bad file (the picker closes and the error shows above the thumb for 4 s)
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the saved before and after), then the phone: `node scripts/shots.mjs --tag phone --phone --url "/?stage=plan" --click plan-button --eval "(() => { const i = document.querySelector('[data-testid=plan-import-file]'); const dt = new DataTransfer(); dt.items.add(new File(['{nope'], 'plan.json', { type: 'application/json' })); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })) })()" --focus ".plan__error" --note "on a phone the error stands above the thumb, clear of the timeline"`. Open `docs/local/evidence/plan-error-shows/compare.png` and `compare-phone.png`:
  - desktop after: the picker is closed; a small orange-edged line "Could not read that file as JSON." stands above "My house" (the caption right of the thumb), with a gap between it and the rail's Ask Jack tile on its left.
  - desktop before: the picker is still open and no error line is visible.
  - phone after: the picker is closed and the same line sits above the plan thumb, fully above the timeline. Phone before: the picker is open and the line is hidden behind the timeline.
  - unchanged: the thumb, its caption, the timeline, the rail.
- **Watch out:**
  - Keep `setOpen(false)` before both `setError` calls, as written; do not leave the old `setOpen(false)` at the end as well.
  - The second `setError` loses its `return` because it is now the last statement; do not add anything after it.
  - Step 2 changes only `left`; keep `bottom: calc(var(--pad) + 96px)`. Step 3 adds `left: var(--pad);` because the phone has no side rail.
  - Do not change the 4 s timer or the error's colours.
- **Do not touch:** `src/local/houseStorage.ts`, the picker's options, `.plan-pick`, `.plan`, `.plan__thumb`.
- **Stop and set the row to `blocked` if:** `grep -cF "if ('error' in r) return setError(r.error)" src/ui/PlanThumb.tsx` does not print 1, or `grep -cF ".plan__error { bottom: calc(var(--pad) + 70px)" src/ui/planthumb.css` does not print 1.
- **Done when:** at 1440x900, after a bad file from the picker, the picker is closed and "Could not read that file as JSON." is readable above the plan caption, clear of the rail.
- **Report:** row id `plan-error-shows`; lane `lane/plan-error-shows`; commit hash; evidence `docs/local/evidence/plan-error-shows/` (compare.png, compare-phone.png); not verified: the "Plan has problems" path (a JSON plan that parses but fails the checks), which takes the same line.
