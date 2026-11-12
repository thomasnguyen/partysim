# trailer-end-ask: after the trailer, land on "Are you coming?"
- **Why:** a guest who has just watched the trailer is shown the one thing to do next.
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/Invite.tsx` (3 lanes; this one edits the imports, `GuestCard`'s observer effect and its RSVP row only; invite-where, now merged, already changed `GuestCard`'s signature (it has `where`) and the `gcard__when` block; leave them), `src/ui/invite.css` (invite-where is merged and already edited its lines; this row edits the `.gcard__rsvp` rule at about line 202 and adds after the `@container` line at about line 216)
- **Read first:**
  - `src/ui/Invite.tsx`: `function GuestCard(` (about line 65), `const reply = useReply(w)` (line 67; `useReply` returns `{ answer, setAnswer }`, `answer` is `Answer | null`), the sticky-row observer `const io = new IntersectionObserver(` (about line 77), the pin `<span ref={pin} className="gsec__pin" aria-hidden="true" />` (about line 147), `<div ref={stick} className={`gstick${stuck ? ' is-stuck' : ''}`}` (about line 148), `<div className="gcard__rsvp" role="radiogroup" aria-label="Are you coming?">` (about line 150).
  - `src/ui/Cinematic.tsx`. Read it only. The trailer ends by `setCinematic(false)` (about line 96, unchanged) when `el >= TRAILER_TOTAL` (22 s), or on Escape, Skip or a tap.
  - `src/ui/media.ts`. Read it only. `export const REDUCED = '(prefers-reduced-motion: reduce)'` and `export const matches = (query: string) => ...`.
  - `src/ui/invite.css`: `.gcard__rsvp { flex: 1; min-width: 0; display: grid; ...}` (about line 202).
- **Before you change code, shoot the before:** run all three of these:
  - `node scripts/shots.mjs --url "/?invite=1&to=Priya&p=local" --phone --click guest-door --eval "__toyStore.getState().setCinematic(false)" --only before`
  - `node scripts/shots.mjs --url "/?invite=1&to=Priya&p=local" --phone --click guest-door --eval "new Promise((r) => { const t0 = Date.now(); const id = setInterval(() => { if (__toyStore.getState().cinematic === false || Date.now() - t0 > 40000) { clearInterval(id); r(0) } }, 100) })" --tag real --only before`
  - `node scripts/shots.mjs --url "/?invite=1&to=Priya&p=local" --phone --click guest-door --eval "__toyStore.getState().setCinematic(false)" --click rsvp-going --tag answered --only before`
- **Steps:**
  1. `src/ui/Invite.tsx`: find:
     ```tsx
     import { cssVars } from './cssVars'
     import { hasRestoredNight } from '../state/partySync'
     ```
     Replace with:
     ```tsx
     import { cssVars } from './cssVars'
     import { REDUCED, matches } from './media'
     import { hasRestoredNight } from '../state/partySync'
     ```
  2. `src/ui/Invite.tsx`, in `GuestCard`: find:
     ```tsx
         io.observe(el)
         return () => io.disconnect()
       }, [])
     ```
     Replace with:
     ```tsx
         io.observe(el)
         return () => io.disconnect()
       }, [])
       // the trailer has just ended on the guest's own page and they have not answered: bring the RSVP row to the middle and
       // ring it once. Only the live page; the host's phone preview never plays the trailer into itself
       const cinematic = useToy((s) => s.cinematic)
       const wasCinematic = useRef(cinematic)
       const [asking, setAsking] = useState(false)
       const answered = reply.answer !== null
       useEffect(() => {
         const was = wasCinematic.current
         wasCinematic.current = cinematic
         if (!live || !was || cinematic || answered) return
         pin.current?.scrollIntoView({ block: 'center', behavior: matches(REDUCED) ? 'auto' : 'smooth' })
         setAsking(true)
         const t = window.setTimeout(() => setAsking(false), 2400)
         return () => window.clearTimeout(t)
       }, [cinematic, live, answered])
     ```
  3. `src/ui/Invite.tsx`: find:
     ```tsx
             <div ref={stick} className={`gstick${stuck ? ' is-stuck' : ''}`} style={cssVars({ '--i': 3 })} data-testid="guest-rsvp">
               <div className="gstick__row">
                 <div className="gcard__rsvp" role="radiogroup" aria-label="Are you coming?">
     ```
     Replace with:
     ```tsx
             <div ref={stick} className={`gstick${stuck ? ' is-stuck' : ''}`} style={cssVars({ '--i': 3 })} data-testid="guest-rsvp">
               {!answered && (
                 <p className="gcard__ask" data-testid="rsvp-ask">
                   Are you coming?
                 </p>
               )}
               <div className="gstick__row">
                 <div className={`gcard__rsvp${asking && !answered ? ' is-asking' : ''}`} role="radiogroup" aria-label="Are you coming?">
     ```
  4. `src/ui/invite.css`: find:
     ```css
     .gcard__rsvp { flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
     ```
     Replace with:
     ```css
     .gcard__rsvp { position: relative; flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
     ```
  5. `src/ui/invite.css`: find:
     ```css
     @container (max-width: 300px) { .gcard__rsvp button { font-size: 13px; } }
     ```
     Replace with:
     ```css
     @container (max-width: 300px) { .gcard__rsvp button { font-size: 13px; } }
     /* after the trailer (Invite.tsx GuestCard): the one question over the answers, and a gold ring that lands once round them */
     .gcard__ask { margin: 0 0 -2px; font-size: 13px; font-weight: 800; color: var(--peach); }
     .gcard__rsvp.is-asking::after {
       content: ''; position: absolute; inset: -5px; border-radius: var(--r-pill); box-shadow: 0 0 0 2px var(--sun); pointer-events: none;
       animation: ask-ring var(--dur-hero) var(--ease-glide) 1 both;
     }
     @keyframes ask-ring { from { opacity: 0; transform: scale(1.06); } to { opacity: 1; transform: none; } }
     @media (prefers-reduced-motion: reduce) { .gcard__rsvp.is-asking::after { animation: none; } }
     ```
- **Check:** `npm run check` passes, then run `node scripts/shots.mjs`, `node scripts/shots.mjs --tag real` and `node scripts/shots.mjs --tag answered`. Open docs/local/evidence/trailer-end-ask/compare.png and check:
  - In the after half, "Are you coming?" sits just above Going / Maybe / Can't.
  - In the after half, a thin gold pill-shaped ring surrounds all three answer buttons, and the row is in view.
  - In compare-real.png (the trailer played out in full; the shot is taken 1.5 s after it ended), the after half shows the same line and ring.
  - In compare-answered.png's after half, Going is filled and neither "Are you coming?" nor the ring is there.
  - Unchanged: the name and date poster, the jump strip under the answers, and the colours of the three buttons.
- **Watch out:**
  - Correction: the `real` shot used to wait a fixed 22.5 s after the door tap. The trailer starts 0.8 s after the tap and the step wait adds 1.5 s, so the shot landed about 2.7 s after the end, after the 2.4 s ring had gone. The eval now polls until `cinematic` is false, so the shot lands 1.5 s after the trailer ends, while the ring is still up. The eval uses `=== false`, not `!`, so no shell can mangle it.
  - Correction: the brief scrolled `.gstick` into view. That element is `position: sticky`, so its box moves when it sticks. The code scrolls the 1 px `pin` span just above it, which sits in normal flow. `.gcard__rsvp` had no `position`, so `position: relative` is added to its existing rule; do not add a second `.gcard__rsvp` rule. Checked: `.gstick` has 10 px padding and no `overflow: hidden`, so the ring's `inset: -5px` is not clipped.
  - The timer is cleared in the effect's cleanup. If the guest answers while it runs, `asking` can stay `true`, which is why the class reads `asking && !answered`. Keep both parts.
  - Keep every hook above the `return` and unconditional (`react/rules-of-hooks`). `useToy`, `useRef`, `useState` and `useEffect` are already imported in this file. Only `media` is new. The effect's deps are `[cinematic, live, answered]`; `pin` and `wasCinematic` are refs and stay out.
  - With no name (the host's "Anyone" preview), `answered` is false, so the stage 3 phone frame also shows "Are you coming?". That is intended. The ring never shows there because `live` is false.
- **Do not touch:** `src/trailer/*`, `src/ui/Cinematic.tsx`, `src/ui/DoorLayer.tsx`, `GuestCard`'s signature and `gcard__when` block (invite-where's, merged), the `.on` orange of a chosen answer. No orange for the ring, and no looping animation.
- **Stop and set the row to `blocked` if:** the `<div className="gcard__rsvp" role="radiogroup"` snippet or the `IntersectionObserver` effect is not found even after grep, or the change needs a file not listed here.
- **Done when:** right after the guest trailer ends, "Are you coming?" and a gold ring around Going / Maybe / Can't are in view.
- **Report:** row id `trailer-end-ask`; lane `lane/trailer-end-ask`; the commit hash; evidence `docs/local/evidence/trailer-end-ask/`; not verified: reduced motion (the ring should appear without animating and the scroll should jump) and the 1440x900 laptop pane.
