# ros-prep: a "Before the doors" checklist
- **Why:** the host gets a to-do list for the week, the day before and the last hour, built from what is actually planned.
- **Size:** M · **After:** none · **Overlaps lane:** none (`src/ui/RunOfShow.tsx` is also edited by copy-says-truth and ros-print-1/2 in this backlog)
- **Read first:**
  - `src/ui/RunOfShow.tsx`: the imports (lines 4-14: `import { useState } from 'react'`, `import { useToy } from '../state/store'`, `import { rulesOf, twistOf } from '../sim/games'`, `import type { PartyEvent } from '../sim/types'`); `const needsOf = (ev: PartyEvent) => {` and its doc comment (lines 21-29); in `RunOfShow`, `const sorted = [...events].sort((a, b) => a.at - b.at)` and `const nowId = ...` (line 52); the title `<div className="tl-fpop__title">` ... `</div>` followed by `<ol className="ros__list">` (lines 55-61).
  - `src/state/store.ts`: `props: PlacedProp[]` and `yardProps: PlacedYardProp[]` are top-level fields of the `useToy` state (lines 133 and 135, beside `budget` and `lookId`), so `useToy((s) => s.props)` and `useToy((s) => s.yardProps)` are right. `src/ui/shopLines.ts` reads them the same way.
  - `src/ui/shopLines.ts`: `export function useShopLines()` returns `{ lines, total }`, not an array.
  - `src/shop/catalog.ts`: `export interface Line {` (about line 235) with `item: Product`, and `Product` has `retailer: string`.
  - `src/layout/types.ts`: `export type PropKind = 'pumpkin' | 'candle' | 'ghost' | 'fog'`, `export interface PlacedProp` (with `kind: PropKind`), `export type YardPropKind = 'pathlights' | 'fogmachine' | 'speaker' | 'bar' | 'food'`, `export interface PlacedYardProp` (with `kind: YardPropKind`).
  - `src/party/db.ts`: `pref(key: string): string | null` / `setPref(key: string, value: string): void` on `partyDb` (device-local strings), `useCollection`. `src/party/seed.ts`: `export interface SlotDoc extends Doc {` with `item: string` and `claimedBy: string | null`.
  - `src/sim/runOfShow.ts`: `detailOf(ev).runBy`. `src/sim/clock.ts`: `formatClock`.
- **Before you change code, shoot the before:**
  `node scripts/shots.mjs --url "/?stage=plan&p=local" --click timeline-show --click ros-prep-toggle --only before`
  `node scripts/shots.mjs --tag reload --url "/?stage=plan&p=local" --click timeline-show --click ros-prep-toggle --click ros-prep-0 --eval "setTimeout(() => location.reload(), 100)" --eval "new Promise((r) => setTimeout(r, 12000))" --click timeline-show --click ros-prep-toggle --only before`
- **Steps:**
  1. Create `src/shop/prep.ts` with exactly:
     ```ts
     // The host's checklist before the doors open, built from what is planned: the shopping list, each game's supplies, the
     // fog and the pumpkins, the potluck's open slots, and who runs what. Pure; the run of show (ui/RunOfShow.tsx) draws it.
     import type { PlacedProp, PlacedYardProp } from '../layout/types'
     import { formatClock } from '../sim/clock'
     import { rulesOf } from '../sim/games'
     import { detailOf } from '../sim/runOfShow'
     import type { PartyEvent } from '../sim/types'
     import type { Line } from './catalog'

     /** what a game needs for the twist in play, by name; empty for anything that is not a game */
     export const suppliesOf = (ev: PartyEvent): string[] => {
       const rules = rulesOf(ev)
       if (!rules) return []
       return rules.supplies.filter((s) => !s.twist || s.twist === ev.twist).map((s) => s.item)
     }

     interface PrepItem {
       when: 'week' | 'day' | 'hour'
       text: string
     }

     /** the checklist in order: this week, the day before, the last hour; a line whose input is empty is left out */
     export const prepOf = ({
       events,
       startMin,
       props,
       yardProps,
       lines,
       unclaimed,
     }: {
       events: PartyEvent[]
       startMin: number
       props: PlacedProp[]
       yardProps: PlacedYardProp[]
       lines: Line[]
       unclaimed: string[]
     }): PrepItem[] => {
       const out: PrepItem[] = []
       if (lines.length) {
         const shops = [...new Set(lines.map((l) => l.item.retailer))]
         out.push({ when: 'week', text: `Buy the list: ${lines.length} things from ${shops.join(', ')}` })
       }
       for (const ev of events) {
         const needs = suppliesOf(ev)
         if (needs.length) out.push({ when: 'day', text: `Gather for ${ev.label}: ${needs.join(', ')}` })
       }
       if (props.some((p) => p.kind === 'fog') || yardProps.some((p) => p.kind === 'fogmachine')) out.push({ when: 'day', text: 'Fill the fog machine' })
       const pumpkins = props.filter((p) => p.kind === 'pumpkin').length
       if (pumpkins > 0) out.push({ when: 'day', text: `Set out ${pumpkins} ${pumpkins === 1 ? 'pumpkin' : 'pumpkins'}` })
       if (unclaimed.length) out.push({ when: 'day', text: `Still unclaimed on the potluck: ${unclaimed.join(', ')}` })
       if (yardProps.some((p) => p.kind === 'pathlights')) out.push({ when: 'hour', text: 'Path lights on' })
       out.push({ when: 'hour', text: 'Walk past the reaper once to test it' })
       for (const ev of events) {
         const runBy = detailOf(ev).runBy
         if (runBy) out.push({ when: 'hour', text: `Tell ${runBy} they run ${ev.label} at ${formatClock(startMin + ev.at, { minutes: 'nonzero' })}` })
       }
       return out
     }
     ```
  2. `src/ui/RunOfShow.tsx`, imports. Find:
     ```tsx
     import type { PartyEvent } from '../sim/types'
     ```
     Replace with:
     ```tsx
     import type { PartyEvent } from '../sim/types'
     import { partyDb, useCollection } from '../party/db'
     import type { SlotDoc } from '../party/seed'
     import { prepOf, suppliesOf } from '../shop/prep'
     import { useShopLines } from './shopLines'
     ```
  3. `src/ui/RunOfShow.tsx`. Find:
     ```tsx
     /** what a game needs, for the twist in play */
     const needsOf = (ev: PartyEvent) => {
       const rules = rulesOf(ev)
       if (!rules) return ''
       return rules.supplies
         .filter((s) => !s.twist || s.twist === ev.twist)
         .map((s) => s.item)
         .join(', ')
     }
     ```
     Replace with:
     ```tsx
     /** what a game needs, for the twist in play */
     const needsOf = (ev: PartyEvent) => suppliesOf(ev).join(', ')

     /** the device pref that keeps the ticked checklist lines, by their text */
     const PREP_KEY = 'prep-done'
     const readTicked = (): string[] => {
       try {
         const v: unknown = JSON.parse(partyDb.pref(PREP_KEY) ?? '[]')
         return Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string') : []
       } catch {
         return []
       }
     }
     /** the checklist's three groups, in the order prepOf returns them */
     const WHEN = [
       { id: 'week', label: 'This week' },
       { id: 'day', label: 'The day before' },
       { id: 'hour', label: 'The last hour' },
     ] as const
     ```
  4. Run `grep -n 'rulesOf(' src/ui/RunOfShow.tsx`. If it prints nothing, run `grep -n "from '../sim/games'" src/ui/RunOfShow.tsx`, and replace the line it prints (on main: `import { rulesOf, twistOf } from '../sim/games'`) with:
     ```tsx
     import { twistOf } from '../sim/games'
     ```
     If `rulesOf(` prints a line (ros-print-2 is on main), leave the games import as it is.
  5. `src/ui/RunOfShow.tsx`, in `RunOfShow`. Find:
     ```tsx
       const nowId = sorted.filter((e) => minute >= e.at && minute < e.at + e.duration).at(-1)?.id ?? null
     ```
     Replace with:
     ```tsx
       const nowId = sorted.filter((e) => minute >= e.at && minute < e.at + e.duration).at(-1)?.id ?? null
       // before the doors: a checklist from what is planned, ticks kept on this device
       const props = useToy((s) => s.props)
       const yardProps = useToy((s) => s.yardProps)
       const { lines } = useShopLines()
       const slots = useCollection<SlotDoc>('potluck')
       const [prepOpen, setPrepOpen] = useState(false)
       const [ticked, setTicked] = useState<string[]>(readTicked)
       const unclaimed = slots.filter((s) => s.claimedBy === null).map((s) => s.item)
       const prep = prepOf({ events: sorted, startMin, props, yardProps, lines, unclaimed })
       const tick = (text: string) => {
         const next = ticked.includes(text) ? ticked.filter((t) => t !== text) : [...ticked, text]
         setTicked(next)
         partyDb.setPref(PREP_KEY, JSON.stringify(next))
       }
     ```
  6. `src/ui/RunOfShow.tsx`, in the JSX. Find:
     ```tsx
           </div>
           <ol className="ros__list">
     ```
     Replace with:
     ```tsx
           </div>
           <button type="button" className="ros__fold" data-testid="ros-prep-toggle" aria-expanded={prepOpen} onClick={() => setPrepOpen((o) => !o)}>
             Before the doors · {prep.length} things
           </button>
           {prepOpen && (
             <div className="ros__prep" data-testid="ros-prep">
               {WHEN.map((g) => {
                 const items = prep.map((p, i) => ({ ...p, i })).filter((p) => p.when === g.id)
                 if (!items.length) return null
                 return (
                   <div key={g.id} className="ros__prepgroup">
                     <p className="ros__prephead">{g.label}</p>
                     {items.map((p) => {
                       const done = ticked.includes(p.text)
                       return (
                         <label key={p.i} className={`ros__prepitem${done ? ' is-done' : ''}`}>
                           <input type="checkbox" checked={done} onChange={() => tick(p.text)} data-testid={`ros-prep-${p.i}`} /> {p.text}
                         </label>
                       )
                     })}
                   </div>
                 )
               })}
             </div>
           )}
           <ol className="ros__list">
     ```
  7. `src/ui/runofshow.css`. Find:
     ```css
     .ros__foot { justify-content: space-between; align-items: center; gap: 10px; }
     ```
     Replace with:
     ```css
     /* before the doors: a fold over the rows, three groups of tick boxes; open, it scrolls inside the sheet and the rows shrink */
     .ros__fold { width: 100%; text-align: left; padding: 8px 12px; border-radius: 12px; background: var(--chip); color: var(--peach); font-size: 13px; font-weight: 800; }
     .ros__prep { flex: none; max-height: 40vh; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; display: flex; flex-direction: column; gap: 10px; padding: 2px 2px 4px; }
     .ros__prepgroup { display: flex; flex-direction: column; gap: 5px; }
     .ros__prephead { margin: 0; font-size: 11.5px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--peach-dim); }
     .ros__prepitem { display: flex; align-items: flex-start; gap: 8px; font-size: 13px; font-weight: 650; line-height: 1.35; color: var(--peach); cursor: pointer; }
     .ros__prepitem input { flex: none; margin: 2px 0 0; accent-color: var(--sun); }
     .ros__prepitem.is-done { color: var(--peach-faint); text-decoration: line-through; }
     .ros__foot { justify-content: space-between; align-items: center; gap: 10px; }
     ```
  8. Run `grep -n '@media print {' src/ui/runofshow.css` and `grep -n 'ros__fold, .ros .ros__prep' src/ui/runofshow.css`. Only if the first prints a line and the second prints nothing, find the line:
     ```css
     @media print {
     ```
     and replace it with:
     ```css
     @media print {
       .ros .ros__fold, .ros .ros__prep { display: none; }
     ```
     In every other case, skip this step (on today's main there is no print block; a ros-print-1 that already hides them needs nothing).
- **Check:** `npm run check` passes. Then run `node scripts/shots.mjs` and `node scripts/shots.mjs --tag reload`. Open `docs/local/evidence/ros-prep/compare.png` and check:
  - In the after half, a full-width button "Before the doors · N things" sits under the sheet's title, and below it three caps headings: "THIS WEEK", "THE DAY BEFORE", "THE LAST HOUR".
  - Under "The day before" there is a line "Gather for Beer pong: Party cups, Ping pong balls, Glow-in-the-dark balls". Under "The last hour" is "Walk past the reaper once to test it".
  - The sheet still ends above the timeline bar inside the 900 px frame, with its rows scrolling inside it, not running off screen.
  - Unchanged: the rows (Doors open, Food's out, Beer pong ...) and the foot.
  Then open `compare-reload.png`. In the after half, the first line "Buy the list: ..." has its box ticked (gold), its text faded and struck through.
- **Watch out:**
  - Corrected: `useShopLines()` returns `{ lines, total }`. Destructure `const { lines } = useShopLines()`, as in step 5. Passing the object as `lines` fails the type check. Checked: `props` and `yardProps` are top-level `useToy` state, not under `party`.
  - Corrected: the original placed the toggle "above the Doors open row". It goes between the title and the `<ol className="ros__list">`. Inside the list, the rail line (`.ros__list::before`) would run through the checklist.
  - Corrected: the old brief said the lint layer rule checks `src/shop/prep.ts`. It does not: `.oxlintrc.json` lists only `catalog.ts`, `decorPlan.ts` and `looks.ts` under `src/shop`. Keep `prep.ts` pure by hand anyway, with exactly the imports given: no React, no store, no `party/db`. Export only `suppliesOf` and `prepOf` (knip flags unused exports). `PrepItem` stays unexported. That is fine because the build emits no declarations.
  - `noUnusedLocals`: once `needsOf` calls `suppliesOf`, `rulesOf` is unused in `RunOfShow.tsx` on today's main. Step 4 removes it with one grep. All hooks go at the top of `RunOfShow`, before its `return`, as step 5 places them. `useState` and `useToy` are already imported.
  - The reload shot reloads the page from inside an `--eval`. If its log prints `eval new Promise... failed` and `after-reload.png` shows the sheet closed, run `node scripts/shots.mjs --tag reload` once more before you judge it. The URL uses `p=local`, so the pref key is `hauntplan.party.local.prep-done` and nothing is written to Convex.
- **Do not touch:** `src/sim/*`, `src/layout/types.ts`, `src/shop/catalog.ts`, `src/ui/shopLines.ts`, the "Copy as text" output (`runOfShowText`), the rows.
- **Stop and set the row to `blocked` if:** a "find" snippet is not in the file even after a grep; `after-reload.png` shows the box unticked after the second try (say what the shot shows); the build needs another file.
- **Done when:** at 1440x900 with the default night, `ros-prep-toggle` opens a "Gather for ..." line under "The day before" and "Walk past the reaper once to test it" under "The last hour", and `ros-prep-0` ticked is still ticked after a reload.
- **Report:** ros-prep · lane/ros-prep · <commit sha> · docs/local/evidence/ros-prep/ (compare.png, compare-reload.png) · not verified: the potluck line (no potluck is seeded at `/?stage=plan`), path lights and fog lines (none on the default night).
