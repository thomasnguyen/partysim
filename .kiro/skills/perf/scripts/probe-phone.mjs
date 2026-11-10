// Phone-tier perf probe. Opens the app at 390x844 (phone viewport) with ?perf, sets 20 guests,
// waits for the tally to settle, samples window.__perf and prints the results.
// Headless Chrome is vsync-capped at 60 fps: read the ms columns, not fps.
//
//   node .agents/skills/perf/scripts/probe-phone.mjs <url> [--shot <dir>] [--settle 12] [--sample 4]
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { execSync } from 'node:child_process'

const args = process.argv.slice(2)
const url = args.find((a) => !a.startsWith('--'))
if (!url) {
  console.error('usage: probe-phone.mjs <url> [--shot dir] [--settle s] [--sample s]')
  process.exit(2)
}
const opt = (k, d) => {
  const i = args.indexOf(k)
  return i >= 0 ? args[i + 1] : d
}
const shotDir = opt('--shot', null)
const settleS = Number(opt('--settle', 12))
const sampleS = Number(opt('--sample', 4))
if (shotDir) mkdirSync(shotDir, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}
const withPerf = (u) => (u.includes('?') ? `${u}&perf` : `${u}?perf`)

let load = ''
try { load = execSync('uptime').toString().trim().replace(/.*load averages?:\s*/, '') } catch {}

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'],
})
// Phone viewport: 390x844, DPR 1.5 (capped for phone tier)
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5 })
const page = await ctx.newPage()
page.on('pageerror', (e) => console.error('PAGEERROR', e.message))
await page.goto(withPerf(url))

const waitFor = async (sel, ms = 30000) => {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    if (await page.evaluate((s) => !!document.querySelector(s), sel)) return true
    await sleep(200)
  }
  return false
}
if (!(await waitFor('[data-testid=perf]'))) {
  console.error('no perf chip: is ?perf supported at this url?')
  await browser.close()
  process.exit(1)
}
// the guest count: through the dev store handle when there is one, else open the timeline's guests panel
const hasStore = await page.evaluate(() => !!window.__toyStore)
if (!hasStore) await page.click('[data-testid=timeline-guests]').catch(() => {})
const hasParty = hasStore || (await waitFor('[data-testid=party-count]', 5000))
if (!hasParty) console.error('no store handle or guest slider found; measuring the scene as loaded')

const setGuests = async (n) => {
  await page.evaluate((n) => {
    const store = window.__toyStore
    if (store) return store.getState().setGuestTarget(n)
    const el = document.querySelector('[data-testid=party-count]')
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    setter.call(el, String(n))
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }, n)
  // make sure the party is playing
  const label = await page.getAttribute('[data-testid=party-toggle]', 'aria-label')
  if (label && /play/i.test(label)) await page.click('[data-testid=party-toggle]')
}

const tally = () => page.evaluate(() => document.querySelector('[data-testid=party-tally]')?.textContent ?? '')

console.log(`url ${url}`)
console.log(`viewport 390x844 @1.5x (emulated phone tier), headless chrome (fps vsync-capped), load ${load}`)
console.log('guests | tally | fps | frame ms | render ms | sim ms | calls | tris')
console.log('---|---|---|---|---|---|---|---')

const n = 20 // phone tier guest count
if (hasParty) {
  await setGuests(n)
  await sleep(settleS * 1000)
}
const rows = []
const t0 = Date.now()
let lastSamples = -1
while (Date.now() - t0 < sampleS * 1000) {
  const p = await page.evaluate(() => window.__perf)
  if (p && p.samples !== lastSamples) {
    rows.push(p)
    lastSamples = p.samples
  }
  await sleep(250)
}
const m = (k) => median(rows.map((r) => r[k]))
const t = (await tally()).replace(/\s+/g, ' ').trim()
console.log(
  `${hasParty ? n : 'scene'} | ${t || '-'} | ${m('fps')} | ${m('ms')} | ${m('renderMs')} | ${m('simMs')} | ${m('calls')} | ${Math.round(m('tris') / 1000)}k`,
)
if (shotDir) await page.screenshot({ path: `${shotDir}/perf-phone-${hasParty ? n : 'scene'}.png` })
await browser.close()
