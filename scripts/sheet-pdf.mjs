#!/usr/bin/env node
// The setup sheet as the printer sees it: Vite runs inside this script, the page boots `/?sheet=1`, the steps run,
// then print media is emulated and the sheet is saved as a US Letter PDF. Prints how many pages it took.
//   node scripts/sheet-pdf.mjs --name sheet-one-page --eval "__music.addSpeaker()"
// Writes docs/local/evidence/<name>/sheet.pdf and print.png (the print layout at the page's 7.5 in width).
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2)
const one = (n) => args[args.indexOf(n) + 1]
const root = resolve(import.meta.dirname, '..')
const out = join(root, 'docs/local/evidence', args.includes('--name') ? one('--name') : 'sheet-pdf')
mkdirSync(out, { recursive: true })
const evals = args.flatMap((a, i) => (a === '--eval' && args[i + 1] ? [args[i + 1]] : []))

const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')).href)
const { createServer } = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href)
const server = await createServer({
  root,
  configFile: join(root, 'vite.config.ts'),
  cacheDir: mkdtempSync(join(tmpdir(), 'sheet-pdf-vite-')),
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 5300, strictPort: false, hmr: false, fs: { strict: false } },
})
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => console.log(`page error: ${e.message}`))
  // twice: the first load may reload while Vite optimizes dependencies
  await page.goto(`${base}/?sheet=1`, { waitUntil: 'load', timeout: 120000 })
  await page.waitForTimeout(3000)
  await page.goto(`${base}/?sheet=1`, { waitUntil: 'load', timeout: 120000 })
  await page.waitForTimeout(8000)
  for (const js of evals) await page.evaluate(js)
  await page.waitForTimeout(1500)
  await page.emulateMedia({ media: 'print' })
  const pdf = await page.pdf({ path: join(out, 'sheet.pdf'), format: 'Letter', preferCSSPageSize: true })
  // Letter less the sheet's .5 in margins is 7.5 x 10 in: 720 x 960 css px
  await page.setViewportSize({ width: 720, height: 960 })
  await page.screenshot({ path: join(out, 'print.png'), fullPage: true })
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length
  console.log(`sheet-pdf: ${pages} page${pages === 1 ? '' : 's'} · ${join(out, 'sheet.pdf')} · ${join(out, 'print.png')}`)
} finally {
  await browser.close()
  await server.close()
}
