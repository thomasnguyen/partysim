# guest-walkin-2: the phone card dips to show the walk-in
- **Why:** on a phone the card covers the path. After Going, it slides down so the guest sees their own figure arrive, then comes back.
- **Size:** M · **After:** guest-walkin-1 · **Overlaps lane:** `src/ui/Invite.tsx` (3 lanes: evidence-pass, plan-ink, rsvp-walks-in)
- **Read first:**
  - `src/scene/Scene.tsx`: confirm that `grep -n '!GUEST && <RsvpWalkIns' src/scene/Scene.tsx` prints nothing (guest-walkin-1 is on main).
  - `src/ui/inviteLink.ts`: `interface InviteState {` and `export const useInvite = create<InviteState>((set) => ({` (lines 9-34, it now also holds `failed`, `where`, `setWhere`).
  - `src/ui/Invite.tsx`: `type Answer = ReplyDoc['answer']` (line 31); `const ANSWERS: { id: Answer; label: string }[] = [` (line 53); `function GuestCard({ to, date, startMin, events, cover, live, where }` with `const w = useWho(to)`, `const reply = useReply(w)`, `const card = useRef<HTMLElement>(null)`, the pin `useEffect` ending with `io.observe(el)`, `return () => io.disconnect()`, `}, [])` (lines 74-80); the RSVP button `onClick={() => reply.setAnswer(a.id)}` (line 152); and `export function GuestPage()` with `const doorPhase = useDoor((s) => s.phase)` (line 288) and the `<div className={`guest${cinematic || doorPhase !== 'open' ? ' is-hidden' : ''}`} ...>` root (lines 322-324, its `GuestCard` now has `where={link.where}`).
  - `src/ui/media.ts`: `export const PHONE = '(max-width: 720px)'`, `export const REDUCED = '(prefers-reduced-motion: reduce)'`, `export const matches = (query: string) => ...`.
  - `src/ui/invite.css`: `.guest:not(.is-hidden) .gcard__play, .guest:not(.is-hidden) .gcard__body { pointer-events: auto; }` (line 229). `.guest` is `position: fixed; inset: 0; z-index: 6; overflow-y: auto`, so it is the scroller, not the window. In the reduced-motion block, line 318 is `  .gcard--live .gcard__title, .gcard--live .gcard__body, .gcard__playdot, .gcard__playdot svg { animation: none; transition: none; }`.
- **Before you change code, shoot the before:**
  `node scripts/shots.mjs --phone --url "/?invite=1&to=Basil&p=local" --click guest-door --eval "__toyStore.getState().setCinematic(false)" --click rsvp-going --only before`
  `node scripts/shots.mjs --phone --tag back --url "/?invite=1&to=Basil&p=local" --click guest-door --eval "__toyStore.getState().setCinematic(false)" --click rsvp-going --click guest-peek-back --only before`
- **Steps:**
  1. Run `grep -n '!GUEST && <RsvpWalkIns' src/scene/Scene.tsx`. If it prints a line, stop (see Stop).
  2. `src/ui/inviteLink.ts`. Find:
     ```ts
     interface InviteState {
       /** whose invite the preview shows: undefined = the first guest on the list, '' = anyone */
       to: string | undefined
       copied: boolean
       /** the last copy did not reach the clipboard (no permission, an insecure origin): the button says so instead of "copied" */
       failed: boolean
       /** the house at night, grabbed from the canvas when stage 3 opens */
       poster: string | null
       setTo: (to: string) => void
       /** the host's Where line: saved on this device, sent in the link as `wh`, shown only on the guest page */
       where: string
       setWhere: (where: string) => void
     }
     export const useInvite = create<InviteState>((set) => ({
       where: partyDb.pref('where') ?? '',
       setWhere: (s) => {
         const where = s.trim().slice(0, 80)
         partyDb.setPref('where', where)
         set({ where })
       },
       to: undefined,
       copied: false,
       failed: false,
       poster: null,
       setTo: (to) => set({ to, copied: false, failed: false }),
     }))
     ```
     Replace with:
     ```ts
     interface InviteState {
       /** whose invite the preview shows: undefined = the first guest on the list, '' = anyone */
       to: string | undefined
       copied: boolean
       /** the last copy did not reach the clipboard (no permission, an insecure origin): the button says so instead of "copied" */
       failed: boolean
       /** the house at night, grabbed from the canvas when stage 3 opens */
       poster: string | null
       /** a guest's phone after Going: the card has dipped so the guest sees their own figure walk up the path */
       peek: boolean
       setTo: (to: string) => void
       /** the host's Where line: saved on this device, sent in the link as `wh`, shown only on the guest page */
       where: string
       setWhere: (where: string) => void
       /** true dips the card for PEEK_MS, then it comes back by itself; false brings it back now */
       setPeek: (on: boolean) => void
     }
     /** how long the card stays down for the walk-in, ms */
     const PEEK_MS = 4500
     let peekTimer = 0
     export const useInvite = create<InviteState>((set) => ({
       where: partyDb.pref('where') ?? '',
       setWhere: (s) => {
         const where = s.trim().slice(0, 80)
         partyDb.setPref('where', where)
         set({ where })
       },
       to: undefined,
       copied: false,
       failed: false,
       poster: null,
       peek: false,
       setTo: (to) => set({ to, copied: false, failed: false }),
       setPeek: (on) => {
         window.clearTimeout(peekTimer)
         if (on) peekTimer = window.setTimeout(() => set({ peek: false }), PEEK_MS)
         set({ peek: on })
       },
     }))
     ```
  3. `src/ui/Invite.tsx`, imports. Find:
     ```tsx
     import { useDoor } from '../state/door'
     ```
     Replace with:
     ```tsx
     import { useDoor } from '../state/door'
     import { PHONE, REDUCED, matches } from './media'
     ```
  4. `src/ui/Invite.tsx`, inside `GuestCard`. Find:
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
       // leaving the page mid-dip brings the card back
       useEffect(() => () => useInvite.getState().setPeek(false), [])
       // a guest's own phone: Going dips the card for a moment so they see their figure walk up the path (RsvpWalkIns)
       const choose = (a: Answer) => {
         if (a === 'going' && reply.answer !== 'going' && live && w.who && matches(PHONE)) {
           card.current?.closest('.guest')?.scrollTo({ top: 0, behavior: matches(REDUCED) ? 'auto' : 'smooth' })
           useInvite.getState().setPeek(true)
         }
         reply.setAnswer(a)
       }
     ```
  5. `src/ui/Invite.tsx`, the RSVP button in `GuestCard`. Find:
     ```tsx
     onClick={() => reply.setAnswer(a.id)}
     ```
     Replace with:
     ```tsx
     onClick={() => choose(a.id)}
     ```
  6. `src/ui/Invite.tsx`, in `GuestPage`. Find:
     ```tsx
       const doorPhase = useDoor((s) => s.phase)
     ```
     Replace with:
     ```tsx
       const doorPhase = useDoor((s) => s.phase)
       const peek = useInvite((s) => s.peek)
     ```
  7. `src/ui/Invite.tsx`, in `GuestPage`'s return. Find:
     ```tsx
           <div className={`guest${cinematic || doorPhase !== 'open' ? ' is-hidden' : ''}`} data-testid="guest-page" aria-hidden={cinematic || doorPhase !== 'open'}>
             <GuestCard to={link.to} date={date} startMin={startMin} events={events} where={link.where} live />
           </div>
     ```
     Replace with:
     ```tsx
           <div className={`guest${cinematic || doorPhase !== 'open' ? ' is-hidden' : ''}${peek ? ' is-peek' : ''}`} data-testid="guest-page" aria-hidden={cinematic || doorPhase !== 'open'}>
             <GuestCard to={link.to} date={date} startMin={startMin} events={events} where={link.where} live />
           </div>
           {peek && (
             <button type="button" className="guest__back" onClick={() => useInvite.getState().setPeek(false)} data-testid="guest-peek-back">
               Back to the invite
             </button>
           )}
     ```
  8. `src/ui/invite.css`. Find:
     ```css
     .guest:not(.is-hidden) .gcard__play, .guest:not(.is-hidden) .gcard__body { pointer-events: auto; }
     ```
     Replace with:
     ```css
     .guest:not(.is-hidden) .gcard__play, .guest:not(.is-hidden) .gcard__body { pointer-events: auto; }
     /* Going on a guest's phone: the sheet dips for PEEK_MS (inviteLink.ts) so the guest sees their own figure walk up the path */
     .guest .gcard__body { transition: transform var(--dur-stage) var(--ease-glide); }
     .guest.is-peek .gcard__body { transform: translateY(300px); }
     .guest__back {
       position: fixed; left: 50%; bottom: 24px; z-index: 7; transform: translateX(-50%); pointer-events: auto;
       background: var(--glass); box-shadow: var(--glass-edge); backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur);
       color: var(--peach); border: 0; border-radius: 999px; padding: 9px 16px; font: inherit; font-weight: 800; font-size: 13px;
     }
     ```
  9. Create `docs/local/evidence/guest-walkin-2/film.mjs` (gitignored, never committed) with exactly this text:
     ```js
     // Films one clip of this checkout with no dev server to start: Vite runs inside, as in scripts/shots.mjs.
     //   node docs/local/evidence/<id>/film.mjs <out.webm> <WxH> "<url>" [click:<testid>] [eval:<js>] [wait:<ms>] [shot:<file.png>] [reload]
     // Run it from the lane's root; paths are relative to that root.
     import { mkdtempSync } from 'node:fs'
     import { tmpdir } from 'node:os'
     import { join, resolve } from 'node:path'
     import { pathToFileURL } from 'node:url'

     const root = process.cwd()
     const [out, size, url, ...steps] = process.argv.slice(2)
     const [w, h] = size.split('x').map(Number)
     const phone = w < 500
     const { createServer } = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href)
     const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')).href)
     const server = await createServer({
       root,
       configFile: join(root, 'vite.config.ts'),
       cacheDir: mkdtempSync(join(tmpdir(), 'film-vite-')),
       logLevel: 'error',
       server: { host: '127.0.0.1', port: 5400, strictPort: false, hmr: false, fs: { strict: false } },
     })
     await server.listen()
     const base = server.resolvedUrls.local[0].replace(/\/$/, '')
     const browser = await chromium
       .launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
       .catch(() => chromium.launch({ args: ['--ignore-gpu-blocklist'] }))
     try {
       // the first load lets Vite optimise its dependencies (it may reload the page); it is not filmed
       const warm = await browser.newPage({ viewport: { width: w, height: h } })
       await warm.goto(base + url, { waitUntil: 'load', timeout: 120000 })
       await warm.waitForTimeout(5000)
       await warm.close()
       const ctx = await browser.newContext({
         viewport: { width: w, height: h },
         recordVideo: { dir: mkdtempSync(join(tmpdir(), 'film-video-')), size: { width: w, height: h } },
         ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}),
       })
       const page = await ctx.newPage()
       page.on('pageerror', (e) => console.log(`page error: ${e.message}`))
       await page.goto(base + url, { waitUntil: 'load', timeout: 120000 })
       await page.waitForTimeout(8000)
       for (const step of steps) {
         const at = step.indexOf(':')
         const verb = at < 0 ? step : step.slice(0, at)
         const value = at < 0 ? '' : step.slice(at + 1)
         if (verb === 'wait') await page.waitForTimeout(Number(value))
         else if (verb === 'eval') await page.evaluate(value)
         else if (verb === 'shot') await page.screenshot({ path: resolve(root, value) })
         else if (verb === 'reload') await page.reload({ waitUntil: 'load', timeout: 120000 })
         else if (verb === 'click') await page.locator(`[data-testid="${value}"]`).first().click({ timeout: 5000 })
         else throw new Error(`film: unknown step ${step}`)
       }
       const video = page.video()
       await page.close()
       await video.saveAs(resolve(root, out))
       await ctx.close()
       console.log(resolve(root, out))
     } finally {
       await browser.close()
       await server.close()
     }
     ```
- **Check:** `npm run check` passes. Then run:
  - `node scripts/shots.mjs`
  - `node scripts/shots.mjs --tag back`
  - `node scripts/shots.mjs --phone --tag host --url "/?stage=invite&p=local" --click rsvp-going --only after` (the host's own stage-3 preview at phone size: its card is not `live`, so it must not dip)
  - `node docs/local/evidence/guest-walkin-2/film.mjs docs/local/evidence/guest-walkin-2/after.webm 390x844 "/?invite=1&to=Basil&p=local" click:guest-door wait:1500 "eval:__toyStore.getState().setCinematic(false)" wait:1500 click:rsvp-going wait:1500 shot:docs/local/evidence/guest-walkin-2/dipped.png wait:5000 shot:docs/local/evidence/guest-walkin-2/returned.png`
  - `node docs/local/evidence/guest-walkin-2/film.mjs docs/local/evidence/guest-walkin-2/back.webm 390x844 "/?invite=1&to=Basil&p=local" click:guest-door wait:1500 "eval:__toyStore.getState().setCinematic(false)" wait:1500 click:rsvp-going wait:1200 click:guest-peek-back wait:2000`

  Open `docs/local/evidence/guest-walkin-2/compare.png` and check:
  - In the after half, the glass sheet ("Coming to your house.", the date, Going / Maybe / Can't) sits about 300 px lower than in the before half, and the house shows above it.
  - A figure with a flag reading "Basil" is on the front path.
  - A glass pill "Back to the invite" sits at the bottom centre, peach text on glass, with no orange fill.
  - Unchanged: the name "BASIL." and the date headline at the top.
  Then open `compare-back.png`: in the after half the sheet is back in place and the pill is gone. In `returned.png` the sheet is back with no pill. In `after-host.png` there is no "Back to the invite" pill and the sheet is not dipped.
- **Watch out:**
  - This row needs guest-walkin-1 merged to main, and that row's status is `idea` today. On a main without walkin-1, step 1 prints `src/scene/Scene.tsx:176` and you must stop. That is expected, not a brief error.
  - Checked (dry run compile question): `a.id` is typed `Answer`, because `ANSWERS` is declared `const ANSWERS: { id: Answer; label: string }[]` (Invite.tsx line 51). So `choose(a.id)` compiles. `Answer` is already declared in this file. Do not import it.
  - Corrected: the original brief put the 4500 ms timer in `GuestCard` and also had the Back button clear it from `GuestPage`, two components apart. The timer now lives in `setPeek` in `src/ui/inviteLink.ts`, so `setPeek(false)` from either place cancels it. "Scroll the page to the top" means the `.guest` element. It is `position: fixed; overflow-y: auto`, so `window.scrollTo` does nothing. Use `card.current?.closest('.guest')?.scrollTo(...)` as given.
  - The dip fires only when the tap is a change to Going, on the live guest page (`live`), with a known name (`w.who`), on a phone (`matches(PHONE)`). The stage-3 preview is not `live`, so it never dips. Do not add a reduced-motion rule. Line 318 of `invite.css` (`.gcard--live .gcard__body { ... transition: none; }`) has the same specificity as `.guest .gcard__body` and comes later in the file, so it already turns the transition off.
  - The hook rule applies: the new `useEffect` goes right after the existing pin `useEffect` in `GuestCard`, before the `return`, as step 4 places it. `useEffect` and `useInvite` are already imported in `Invite.tsx` (lines 7 and 19).
- **Do not touch:** `src/scene/*`, `src/ui/guestKit.tsx`, `src/ui/GuestSheet.tsx`, the desktop guest pane (the `@media (min-width: 721px)` block), and no orange on the pill.
- **Stop and set the row to `blocked` if:** `grep -n '!GUEST && <RsvpWalkIns' src/scene/Scene.tsx` prints a line (guest-walkin-1 is not on main); a "find" snippet is not in the file even after a grep; `dipped.png` shows no figure on the path (report it with the picture, as the 300 px distance is untested); the build needs another file.
- **Done when:** a 390x844 clip shows `rsvp-going` tapped, the card sliding down, the figure flagged "Basil" on the path, and the card back after about 4.5 s, and a second clip shows `guest-peek-back` bringing it back early.
- **Report:** guest-walkin-2 · lane/guest-walkin-2 · <commit sha> · docs/local/evidence/guest-walkin-2/ (compare.png, compare-back.png, after-host.png, dipped.png, returned.png, after.webm, back.webm) · not verified: a real phone, a hosted party, and whether 300 px is the best dip.
