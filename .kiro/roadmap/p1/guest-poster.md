# guest-poster: the guest can keep the poster
- **Why:** stage 3's "Save poster" makes a 1080x1920 one-sheet with the guest's name as top billing, but only the host can save it. The guest who got the link has no way to keep it. A quiet "Save the poster" pill at the foot of the guest page gives them the same poster: the share sheet on a phone (Save Image, or send it to a chat), a PNG download on a laptop.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Where it goes, and why:** at the foot of the guest card, after the Wall and just above "No account. …". The RSVP row (`guest-rsvp`) is the page's one ask and sits high and sticky; a keepsake belongs after the guest has answered and read the page, not beside Going / Maybe / Can't. It wears the calendar pill's quiet chip (`--chip`, peach text), never a fill, so `rsvp-going`'s orange stays the only orange there.
- **Read first:**
  - `src/ui/PosterButton.tsx` (59 lines), the whole file. What matters:
    - line 9: `import { Download } from '../editor/glyphs'`
    - lines 20-25: the comment `/** the night still at its full drawing-buffer size, composed and downloaded; resolves with what happened */`, then `const savePoster = async (): Promise<Exclude<Saved, 'idle' | 'saving'>> => {`, which grabs `document.querySelector<HTMLCanvasElement>('[data-canvas-root] canvas')` and reads the name from stage 3's addressee: `const name = addresseeOf(useInvite.getState().to, party.guestNames)` (line 25).
    - lines 32-39: `if (!blob) return 'failed'`, then the download through a temporary `<a download>`.
    - line 49: `void savePoster().then((r) => {` inside `PosterButton`.
    - lines 55-58: the stage 3 button (`data-testid="save-poster"`) and the end of the file.
  - `src/trailer/poster.ts` (read only): `composePoster` (line 193) draws a 1080x1920 canvas from `{ still, name, dateText, credits }`; `posterFonts` (line 60); `posterFileName` (line 67) gives `coming-to-your-house-poster-mabel.png` for "Mabel". This brief reuses them through `savePoster`; it copies nothing.
  - `src/App.tsx` line 67 (read only): `gl={{ antialias: true, preserveDrawingBuffer: true }}`. The guest page mounts the same canvas (`data-canvas-root`, line 61), so the night still exists on the guest page too.
  - `src/ui/Invite.tsx`: line 25 `import { DoorLayer } from './DoorLayer'`; lines 163-164, inside `GuestCard`:
    ```tsx
            <GuestSections w={w} startMin={startMin} />
            <p className="gcard__fine">{HOSTED ? 'No account. The host sees your replies as you tap.' : 'No account. Your replies stay on this device for now.'}</p>
    ```
    `GuestCard`'s `to` prop is the guest's first name from the link (`GuestPage`, line 323: `<GuestCard to={link.to} ...`). `GuestPage` puts the link's date and start into the store (`setPartyDate`, `setStartMin`, around line 303), which is where `savePoster` reads the date.
  - `src/ui/invite.css`: lines 181-187, the calendar pill `.gcard__cal { ... background: var(--chip); color: var(--peach); ... }` (the look this brief copies into a new class); line 218, `.gcard__fine { margin: 10px 0 0; ... }`.
  - `src/ui/media.ts` (read only): `export const PHONE = '(max-width: 720px)'` and `export const matches = (query: string) => ...`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --phone --url "/?invite=1&to=Mabel" --click guest-door --eval "new Promise((r) => setTimeout(r, 2500))" --press Escape --eval "new Promise((r) => setTimeout(r, 2500))" --eval "document.querySelector('.gcard__fine').scrollIntoView({ block: 'center' })" --note "A quiet Save the poster pill at the foot of the guest page" --only before`
  (`guest-door` opens the door and starts the trailer; Escape skips the trailer; the last step scrolls the card to its foot.)
- **Steps:**
1. `src/ui/PosterButton.tsx`. Find:
```ts
import { Download } from '../editor/glyphs'
```
Replace with:
```ts
import { Download } from '../editor/glyphs'
import { PHONE, matches } from './media'
```
2. `src/ui/PosterButton.tsx`. Find:
```ts
/** the night still at its full drawing-buffer size, composed and downloaded; resolves with what happened */
const savePoster = async (): Promise<Exclude<Saved, 'idle' | 'saving'>> => {
  const still = document.querySelector<HTMLCanvasElement>('[data-canvas-root] canvas')
  if (!still || !still.width) return 'no-scene'
  const { party } = useToy.getState()
  const name = addresseeOf(useInvite.getState().to, party.guestNames)
```
Replace with:
```ts
/**
 * The night still at its full drawing-buffer size, composed for `name` and handed over; resolves with what happened.
 * `share`: a phone's share sheet when it takes files (save to Photos, send to a chat), else the download.
 */
const savePoster = async (name: string, share = false): Promise<Exclude<Saved, 'saving'>> => {
  const still = document.querySelector<HTMLCanvasElement>('[data-canvas-root] canvas')
  if (!still || !still.width) return 'no-scene'
  const { party } = useToy.getState()
```
3. `src/ui/PosterButton.tsx`. Find:
```ts
  if (!blob) return 'failed'
  const url = URL.createObjectURL(blob)
```
Replace with:
```ts
  if (!blob) return 'failed'
  if (share) {
    const file = new File([blob], posterFileName(name), { type: 'image/png' })
    if ('canShare' in navigator && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return 'saved'
      } catch (e) {
        // the guest closed the sheet: nothing to say. Any other refusal (the tap's permission ran out while the
        // poster was drawn) falls through to the download below
        if (e instanceof DOMException && e.name === 'AbortError') return 'idle'
      }
    }
  }
  const url = URL.createObjectURL(blob)
```
4. `src/ui/PosterButton.tsx`. Find:
```ts
    void savePoster().then((r) => {
```
Replace with:
```ts
    const { party } = useToy.getState()
    void savePoster(addresseeOf(useInvite.getState().to, party.guestNames)).then((r) => {
```
5. `src/ui/PosterButton.tsx`. Find:
```tsx
    <button className="trailer-export poster-save" onClick={press} disabled={state === 'saving'} data-testid="save-poster">
      <Download /> {LABEL[state]}
    </button>
  )
}
```
Replace with:
```tsx
    <button className="trailer-export poster-save" onClick={press} disabled={state === 'saving'} data-testid="save-poster">
      <Download /> {LABEL[state]}
    </button>
  )
}

/** the guest page's keepsake: the same poster for this guest, a quiet chip at the foot of the page */
export function GuestPoster({ name }: { name: string }) {
  const [state, setState] = useState<Saved>('idle')
  const press = () => {
    setState('saving')
    void savePoster(name, matches(PHONE)).then((r) => {
      setState(r)
      if (r !== 'idle') window.setTimeout(() => setState('idle'), 2600)
    })
  }
  return (
    <button type="button" className="gcard__poster" onClick={press} disabled={state === 'saving'} data-testid="guest-poster">
      <Download /> {state === 'idle' ? 'Save the poster' : LABEL[state]}
    </button>
  )
}
```
6. `src/ui/Invite.tsx`. Find:
```ts
import { DoorLayer } from './DoorLayer'
```
Replace with:
```ts
import { DoorLayer } from './DoorLayer'
import { GuestPoster } from './PosterButton'
```
7. `src/ui/Invite.tsx`. Find:
```tsx
        <GuestSections w={w} startMin={startMin} />
```
Replace with:
```tsx
        <GuestSections w={w} startMin={startMin} />
        <GuestPoster name={to} />
```
8. `src/ui/invite.css`. Find:
```css
.gcard__fine { margin: 10px 0 0; font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--peach-faint); }
```
Replace with:
```css
/* the guest's keepsake at the foot of the page: the calendar pill's quiet chip, never a fill, so the RSVP stays the ask */
.gcard__poster {
  display: inline-flex; align-items: center; gap: 6px; align-self: flex-start; margin-top: 8px;
  padding: 6px 12px; border: 0; border-radius: var(--r-pill); background: var(--chip); color: var(--peach);
  font: inherit; font-size: 13px; font-weight: 800; cursor: pointer; transition: transform var(--dur-quick) var(--ease-glide);
}
.gcard__poster:active { transform: scale(.97); }
.gcard__poster:disabled { cursor: progress; }
.gcard__poster svg { width: 16px; height: 16px; }
.gcard__fine { margin: 10px 0 0; font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--peach-faint); }
```
- **Check:** `npm run check` passes and `npm run unused` reports nothing new.
  1. The pill: `node scripts/shots.mjs` (re-shoots the saved before and after). Open `docs/local/evidence/guest-poster/compare.png` and check:
     - after: a "Save the poster" pill with a download arrow sits between the Wall's "Say something…" row and "No account. Your replies stay on this device for now.", left-aligned, the same dark chip as "Add to calendar", peach text, no orange.
     - unchanged: the Going / Maybe / Can't row, the jump strip, the Wall, the "No account" line and "Made with PartySim" look as before (the after page is one pill taller, so everything above the pill sits about 40 px higher in the frame).
  2. The file. Save this script as `/tmp/poster-check.mjs` (outside the repo; do not commit it):
```js
// node /tmp/poster-check.mjs <checkout> [--phone]
// Desktop (1440x900): tap the door, skip the trailer, click guest-poster, save the download as
// <checkout>/docs/local/evidence/guest-poster/poster-mabel.png and print its name and pixel size.
// --phone (390x844, touch): the share sheet is stubbed (headless Chrome has none), so it prints the file the pill
// handed to navigator.share and its pixel size instead.
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const root = resolve(process.argv[2] ?? '.')
const phone = process.argv.includes('--phone')
const out = join(root, 'docs/local/evidence/guest-poster')
mkdirSync(out, { recursive: true })
const { createServer } = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href)
const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')).href)
const server = await createServer({ root, configFile: join(root, 'vite.config.ts'), cacheDir: mkdtempSync(join(tmpdir(), 'poster-vite-')), logLevel: 'error', server: { host: '127.0.0.1', port: 5350, strictPort: false, hmr: false, fs: { strict: false } } })
await server.listen()
const url = server.resolvedUrls.local[0].replace(/\/$/, '') + '/?invite=1&to=Mabel'
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }).catch(() => chromium.launch())
try {
  const page = await browser.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}),
    acceptDownloads: true,
  })
  if (phone) {
    await page.addInitScript(() => {
      navigator.canShare = (d) => Boolean(d && d.files && d.files.length)
      navigator.share = async (d) => {
        const f = d.files[0]
        const bmp = await createImageBitmap(f)
        window.__shared = `${f.name} · ${f.type} · ${bmp.width}x${bmp.height}`
      }
    })
  }
  await page.goto(url, { waitUntil: 'load', timeout: 120000 })
  await page.waitForTimeout(3000)
  await page.goto(url, { waitUntil: 'load', timeout: 120000 })
  await page.waitForTimeout(8000)
  await page.click('[data-testid="guest-door"]')
  await page.waitForTimeout(2500)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(4000)
  if (phone) {
    await page.click('[data-testid="guest-poster"]')
    await page.waitForFunction(() => window.__shared, null, { timeout: 20000 })
    console.log(`shared ${await page.evaluate(() => window.__shared)} · pill reads "${await page.textContent('[data-testid="guest-poster"]')}"`)
    await page.screenshot({ path: join(out, 'after-phone-shared.png') })
  } else {
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('[data-testid="guest-poster"]')])
    const file = join(out, 'poster-mabel.png')
    await download.saveAs(file)
    const png = readFileSync(file)
    console.log(`downloaded ${download.suggestedFilename()} · ${png.readUInt32BE(16)}x${png.readUInt32BE(20)} · ${file}`)
  }
} finally {
  await browser.close()
  await server.close()
}
```
     Run it from the lane's root, twice: `node /tmp/poster-check.mjs .` must print `downloaded coming-to-your-house-poster-mabel.png · 1080x1920 · ...`, and `node /tmp/poster-check.mjs . --phone` must print `shared coming-to-your-house-poster-mabel.png · image/png · 1080x1920 · pill reads " Saved"`. Lines that say "is outside of Vite serving allow list" are noise.
  3. Open `docs/local/evidence/guest-poster/poster-mabel.png` with the Read tool and check: "MABEL" in big orange letters at the top, a pale lavender moon, "Coming to your house.", the house at night in the lower half, "SATURDAY, NOVEMBER 14 · 8 PM" and the events with their times at the foot.
  4. Stage 3 still saves: `/?stage=invite`, `save-poster` still downloads a 1080x1920 PNG (the same script with the URL changed to `/?stage=invite` and both `guest-poster` test ids changed to `save-poster`, without the `guest-door` click; it prints `downloaded coming-to-your-house-poster.png · 1080x1920` when stage 3's addressee is "Anyone").
- **Watch out:**
  - Reuse, do not copy: the guest pill and stage 3's button share `savePoster`, which already reuses `composePoster`, `posterFonts` and `posterFileName` from `src/trailer/poster.ts`. Do not move or duplicate any drawing code.
  - Headless Chrome on a phone viewport reports `navigator.canShare` and its `navigator.share` never settles, so a real click there sticks on "Saving…". That is why the phone check stubs the share sheet. Do not "fix" it by dropping the share path.
  - The `'canShare' in navigator` test is needed: Firefox on a laptop has no `canShare`, and calling it would throw. The share sheet is only tried on the phone layout (`matches(PHONE)`), so a laptop always downloads.
  - Safari on a phone may refuse `navigator.share` after the poster takes time to draw (the tap's permission runs out). It throws `NotAllowedError`, which falls through to the download. Only `AbortError` (the guest closed the sheet) returns quietly to "Save the poster".
  - `GuestCard` also renders inside stage 3's phone-frame preview, so the pill appears at the foot of that preview too. This is intended: the preview shows what the guest gets.
  - No orange: the pill uses `--chip` and `--peach`, like `.gcard__cal`. Motion is the `:active` scale only (transform, `--dur-quick`, `--ease-glide`).
- **Do not touch:** `src/trailer/poster.ts`, `src/App.tsx`, the stage 3 `PosterButton` markup and its `save-poster` test id, `.gcard__cal`, the RSVP row, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find above matches zero times or more than once (`grep -cF` on its first line); `savePoster` in `src/ui/PosterButton.tsx` no longer reads the canvas with `document.querySelector<HTMLCanvasElement>('[data-canvas-root] canvas')`; or the desktop check prints a size other than 1080x1920.
- **Done when:** at 390x844 on `/?invite=1&to=Mabel` the `guest-poster` pill shows above the "No account" line, a desktop click downloads `coming-to-your-house-poster-mabel.png` at 1080x1920 with "MABEL" on it, and the phone click hands that file to the share sheet.
- **Report:** row id `guest-poster`; lane `lane/guest-poster`; commit hash; evidence `docs/local/evidence/guest-poster/` (compare.png, poster-mabel.png, after-phone-shared.png) and the two lines `/tmp/poster-check.mjs` printed. Not verified: a real phone's share sheet (iOS Safari, Android Chrome). Known: on the laptop guest view the house is framed right of the invite pane, and the poster's centre crop cuts the house at its right edge. The renderer is shared with stage 3, so that framing is left for its own row.
