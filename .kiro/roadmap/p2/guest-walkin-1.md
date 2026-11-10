# guest-walkin-1: the guest sees their own figure walk in (laptop)
- **Why:** when a guest taps Going, their own painted figure with their name on a flag walks up the path of the house behind the invite.
- **Size:** M · **After:** none · **Overlaps lane:** `src/scene/Scene.tsx` (8 lanes: arrival-wave, evidence-pass, music-dj, plan-ink, pumpkin-eyes, rsvp-walks-in, tc-qwen, trailer-beats), `docs/FEATURES.md` (11 lanes; two one-line edits)
- **Read first:**
  - `src/scene/Scene.tsx`: the two lines `/** the guest page draws the house but is no host: RSVP walk-ins play on the host's screen only (as CameraRig.tsx reads it) */` and `const GUEST = typeof location !== 'undefined' && new URLSearchParams(location.search).get('invite') === '1'` (about lines 75-76), and the line `{!GUEST && <RsvpWalkIns layout={layout} />}` (about line 172, 8 spaces of indent). `GUEST` appears only on those two code lines in this file.
  - `src/scene/RsvpWalkIns.tsx`, `function useReplyWatch() {` (about line 58). It takes a baseline of the replies at mount (`if (!known) { known = new Map(rows.map((r) => [r.id, r.answer] as const))`), queues a reply that turns to `going` (`if (r.answer !== 'going' || was === 'going') continue`), and skips a new reply older than `FRESH_MS` (10 minutes). In the frame loop, `const hold = s0.cinematic || !route` holds the queue while the trailer plays. Read only.
  - `src/ui/DoorLayer.tsx`: the guest page opens on a door (`data-testid="guest-door"`). Tapping it starts the trailer after `TRAIL_AFTER_MS = 800`. `GuestPage` in `src/ui/Invite.tsx` calls `setDoorShot(true)`, so the camera holds the front door.
  - `docs/FEATURES.md`, section `## RSVP walk-ins` (about line 242).
  - `.kiro/specs/rsvp-walks-in/requirements.md`, line 20 (`- **Walker:** ...`) and line 48 (`2.6 WHERE the page is a guest's ...`).
- **Before you change code, shoot the before:**
  `node scripts/shots.mjs --url "/?invite=1&to=Basil&p=local" --click guest-door --eval "__toyStore.getState().setCinematic(false)" --click rsvp-going --eval "new Promise((r) => setTimeout(r, 1000))" --only before`
  and the frame before any tap, to judge the path:
  `node scripts/shots.mjs --tag pre --url "/?invite=1&to=Basil&p=local" --click guest-door --eval "__toyStore.getState().setCinematic(false)" --only before`
  Open `docs/local/evidence/guest-walkin-1/before-pre.png`. If the front path (the walk from the street gate to the front door) is not visible right of the invite pane, stop (see Stop).
- **Steps:**
  1. `src/scene/Scene.tsx`. Find these two lines and delete both (nothing replaces them):
     ```tsx
     /** the guest page draws the house but is no host: RSVP walk-ins play on the host's screen only (as CameraRig.tsx reads it) */
     const GUEST = typeof location !== 'undefined' && new URLSearchParams(location.search).get('invite') === '1'
     ```
  2. `src/scene/Scene.tsx`. Find:
     ```tsx
             {!GUEST && <RsvpWalkIns layout={layout} />}
     ```
     Replace with:
     ```tsx
             {/* RSVP walk-ins: on the host's screen, and on the guest page for the guest's own Going tap */}
             <RsvpWalkIns layout={layout} />
     ```
  3. `docs/FEATURES.md`. Find:
     ```
     A guest's Going tap sends one painted pawn, in their look, from the gate up the front path and in at the front door on the host's screen, under a flag with their first name.
     ```
     Replace with:
     ```
     A guest's Going tap sends one painted pawn, in their look, from the gate up the front path and in at the front door on the host's screen and on the guest's own page, under a flag with their first name.
     ```
  4. `docs/FEATURES.md`. Find:
     ```
     - **States:** one walker; three on the path, 1.6 s apart, more waiting; held while the trailer plays; none on the guest page.
     ```
     Replace with:
     ```
     - **States:** one walker; three on the path, 1.6 s apart, more waiting; held while the trailer plays; on the guest page, only the guest's own tap walks (replies there at load never do).
     ```
  5. `.kiro/specs/rsvp-walks-in/requirements.md`. Find:
     ```
     - **Walker:** one presentational pawn on the host's screen; not a sim guest.
     ```
     Replace with:
     ```
     - **Walker:** one presentational pawn on the host's screen and the guest page; not a sim guest.
     ```
  6. `.kiro/specs/rsvp-walks-in/requirements.md`. Find:
     ```
     2.6 WHERE the page is a guest's (`?invite=1`), THE scene SHALL draw no walkers.
     ```
     Replace with:
     ```
     2.6 WHERE the page is a guest's (`?invite=1`), THE scene SHALL draw walkers as on the host's screen, so the guest's own Going tap walks in on the host's screen and the guest page.
     ```
  7. Create `docs/local/evidence/guest-walkin-1/film.mjs` (gitignored, never committed) with exactly this text:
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
  - `node scripts/shots.mjs --tag perf --url "/?invite=1&to=Basil&p=local&perf" --click guest-door --eval "__toyStore.getState().setCinematic(false)" --click rsvp-going --only after`
  - `node docs/local/evidence/guest-walkin-1/film.mjs docs/local/evidence/guest-walkin-1/after.webm 1440x900 "/?invite=1&to=Basil&p=local" click:guest-door wait:1500 "eval:__toyStore.getState().setCinematic(false)" wait:1500 click:rsvp-going wait:2500 shot:docs/local/evidence/guest-walkin-1/mid.png wait:5000 reload wait:9000 click:guest-door wait:1500 "eval:__toyStore.getState().setCinematic(false)" wait:6000 shot:docs/local/evidence/guest-walkin-1/reload.png`

  Open `docs/local/evidence/guest-walkin-1/compare.png` and check:
  - In the after half, right of the invite pane, one figure is on the front path with a flag reading "Basil".
  - The pane shows Going as chosen (the live state on the Going button).
  - Unchanged: the invite pane's layout and the camera framing of the house match the before half.
  Then open `mid.png` (the figure is on the path, flagged "Basil") and `reload.png` (no figure on the path, no flag). Read the frame figure off the `perf` chip in `after-perf.png`.
- **Watch out:**
  - Corrected: the original brief said to change only line 172 and to "update the comment" near line 75. That fails the build: once line 172 no longer reads `GUEST`, `noUnusedLocals` rejects the unused `const GUEST` in `Scene.tsx`. Step 1 deletes both lines. `CameraRig.tsx` has its own `const GUEST` (its line 68) and keeps it.
  - Corrected: the original step 3 let you edit `RsvpWalkIns.tsx`. Do not. `useReplyWatch` already skips replies present at load, and skips seeded ones older than ten minutes. `hold = s0.cinematic || !route` holds walkers during the trailer. Basil's seeded reply is not Going, so his tap is a change to Going and queues one walker. If `mid.png` has no walker or `reload.png` has one, stop and report instead of editing the scene.
  - Corrected: the old Watch out said `scripts/shots.mjs` has no `--press`. It does have one now, but this task does not need it. Use only `--click` and `--eval` as written.
  - Checked: the FEATURES.md lines (steps 3-4) and the requirements.md lines (steps 5-6) above are copied whole, character for character, from the files today.
  - The guest page opens on the door, and tapping it starts the trailer. That is why every shot clicks `guest-door` and then runs `__toyStore.getState().setCinematic(false)` (a dev-only handle). `docs/local/` is gitignored, so `film.mjs` and the clips stay out of the commit.
- **Do not touch:** `src/scene/CameraRig.tsx`, `src/scene/Crowd.tsx`, `src/scene/RsvpWalkIns.tsx`, any other line of `src/scene/Scene.tsx`, the camera framing.
- **Stop and set the row to `blocked` if:** `before-pre.png` shows no front path right of the invite pane (say so, with the picture's path); `mid.png` shows no walker or `reload.png` shows one; a "find" snippet is not in the file even after a grep; the build needs any other file.
- **Done when:** a 1440x900 clip shows `rsvp-going` tapped and, within about a second, a figure flagged "Basil" walking up the front path right of the invite pane, and a reload shows no walkers.
- **Report:** guest-walkin-1 · lane/guest-walkin-1 · <commit sha> · docs/local/evidence/guest-walkin-1/ (compare.png, mid.png, reload.png, after.webm, after-perf.png) · the perf chip's figure · not verified: a hosted party (Convex), only `p=local`.
