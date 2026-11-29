#!/usr/bin/env node
// The link preview picture (public/og.jpg, 1200x630): the house at night with the wordmark, for iMessage, WhatsApp and Slack.
// JPEG, not PNG: about 110 KB instead of about 770 KB, because some chat apps skip a large preview image.
// Vite runs inside this script, like shots.mjs, on the house every first load boots (Juniper House, src/layout/homePlan.ts);
// a private plan or photo previews the dev server could be pointed at are switched off before it starts.
//   node scripts/og-image.mjs            writes public/og.jpg
//   node scripts/og-image.mjs --minute 150 --out /tmp/og.jpg
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2)
const one = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const root = resolve(import.meta.dirname, '..')
const out = resolve(one('--out') ?? join(root, 'public/og.jpg'))
// 10:30 pm: the yard is full and the house is fully haunted
const minute = Number(one('--minute') ?? 150)
const [W, H] = [1200, 630]

// an empty folder for the dev server's photo previews (vite.config.ts reads LOCAL_PREVIEWS), so no private photo can load
process.env.LOCAL_PREVIEWS = mkdtempSync(join(tmpdir(), 'og-no-previews-'))
// never a private plan (vite.config.ts serves LOCAL_HOUSE_PLAN when it is set)
delete process.env.LOCAL_HOUSE_PLAN

const { createServer } = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href)
const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')).href)
const server = await createServer({
  root,
  configFile: join(root, 'vite.config.ts'),
  cacheDir: mkdtempSync(join(tmpdir(), 'og-vite-')),
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 5300, strictPort: false, hmr: false, fs: { strict: false } },
})
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  .catch(() => chromium.launch({ args: ['--ignore-gpu-blocklist'] }))

try {
  // 1. the house at night, rendered at 2x so the scaled-down picture is crisp
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })
  page.on('pageerror', (e) => console.log(`og: page error: ${e.message}`))
  // the first load may reload while Vite optimizes dependencies, so load twice (as shots.mjs does)
  await page.goto(`${base}/?stage=plan`, { waitUntil: 'load', timeout: 120000 })
  await page.waitForTimeout(3000)
  await page.goto(`${base}/?stage=plan`, { waitUntil: 'load', timeout: 120000 })
  await page.waitForFunction(() => window.__sceneReady && window.__toyStore?.getState().phase === 'live', null, { timeout: 60000 })
  // the starter house, Juniper House, as a fresh browser boots it
  const id = await page.evaluate(() => window.__toyStore?.getState().plan?.id)
  if (id !== 'juniper') throw new Error(`og: expected Juniper House to boot, got ${id ?? 'no plan'}; not writing a picture`)
  await page.evaluate((m) => window.__toyStore?.getState().seekParty(m), minute)
  // the seek replays the night and the house eases into the dark
  await page.waitForTimeout(8000)
  // the WebGL canvas alone (it keeps its drawing buffer): no HUD, no tags, no pins
  const scene = await page.evaluate(() => document.querySelector('[data-canvas-root] canvas')?.toDataURL('image/png'))
  await page.close()
  if (!scene) throw new Error('og: no canvas found')

  // 2. the picture with the wordmark and the one line, drawn by the same browser so no image library is needed
  const file = (p) => readFileSync(join(root, p)).toString('base64')
  const fredoka = file('node_modules/@fontsource/fredoka/files/fredoka-latin-600-normal.woff2')
  const nunito = file('node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2')
  const mark = file('src/assets/brand/mark.png')
  const card = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  await card.setContent(`<!doctype html><html><head><style>
    @font-face { font-family: 'Fredoka'; font-weight: 600; src: url(data:font/woff2;base64,${fredoka}) format('woff2'); }
    @font-face { font-family: 'Nunito Variable'; font-weight: 200 1000; src: url(data:font/woff2;base64,${nunito}) format('woff2-variations'); }
    html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #1c0f1a; }
    .scene { position: absolute; inset: 0; width: ${W}px; height: ${H}px; object-fit: cover; }
    /* a plum shade under the words so they read over any part of the house */
    .shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(28, 15, 26, .92) 0%, rgba(28, 15, 26, .72) 34%, rgba(28, 15, 26, 0) 62%); }
    .words { position: absolute; left: 64px; bottom: 64px; width: 540px; color: #ffe3cf; }
    .brand { display: flex; align-items: center; gap: 14px; }
    .brand img { width: 88px; height: 88px; }
    .name { font-family: 'Fredoka', sans-serif; font-weight: 600; font-size: 76px; line-height: 1; letter-spacing: -.01em; }
    .sim { color: #cfbaff; }
    .line { margin: 22px 0 0; font-family: 'Nunito Variable', sans-serif; font-weight: 800; font-size: 32px; line-height: 1.2; }
  </style></head><body>
    <img class="scene" src="${scene}" alt="">
    <div class="shade"></div>
    <div class="words">
      <div class="brand"><img src="data:image/png;base64,${mark}" alt=""><span class="name">Party<span class="sim">Sim</span></span></div>
      <p class="line">Your party invite is a horror movie trailer set in your real house.</p>
    </div>
  </body></html>`)
  await card.evaluate(() => document.fonts.ready)
  await card.screenshot({ path: out, type: 'jpeg', quality: 85, clip: { x: 0, y: 0, width: W, height: H } })
  await card.close()
  console.log(out)
} finally {
  await browser.close()
  await server.close()
}
