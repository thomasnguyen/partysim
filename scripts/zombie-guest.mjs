#!/usr/bin/env node
// The Zombie walks the live guest page the way a first-time guest would, on a phone, with no brain and no help:
// open the invite, RSVP, claim a dish, vote, post on the wall, read Tonight. If a Zombie can do it, a guest can.
// It records a video and a screenshot per step and writes only facts (what loaded, what it found, how long it took);
// the Zombie Bot (.kiro/agents/zombie.json) reads them and judges. This script costs no credits.
//   node scripts/zombie-guest.mjs                        the live site, test party `zombie-test`
//   node scripts/zombie-guest.mjs --url http://localhost:5173 --party zombie-local
//   node scripts/zombie-guest.mjs --headed               watch it shamble
// Output: docs/local/evidence/zombie/<YYYY-MM-DD-HHMM>/ with zombie.webm, NN-<step>.png, steps.json, run.md.
// It writes to the party record named by --party (Convex prod on the live site), never to a real party: the
// default id is a test party and a party id without "zombie" in it is refused.
import { mkdirSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'

const args = process.argv.slice(2)
const opt = (k, d) => {
  const i = args.indexOf(k)
  return i >= 0 && args[i + 1] ? args[i + 1] : d
}
const base = opt('--url', 'https://hauntplan-kiro.pages.dev').replace(/\/$/, '')
// each test run gets a fresh party id to avoid accumulated seed data from prior runs
const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'America/Los_Angeles' }).slice(0, 16).replace(/[ :]/g, '-').replace(/-(\d\d)-(\d\d)$/, '-$1$2')
const party = opt('--party', `zombie-${stamp}`)
if (!party.includes('zombie')) {
  console.error(`zombie: refusing party "${party}": the Zombie only haunts test parties (their id contains "zombie")`)
  process.exit(2)
}
// invented guests, one per weekday, so the wall shows who visited when
const NAMES = ['Mortimer', 'Ghoulia', 'Rotwell', 'Marrow', 'Shambles', 'Grubb', 'Mildew']
const name = opt('--name', NAMES[new Date().getDay()])
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
const out = opt('--out', join(root, 'docs/local/evidence/zombie', stamp))
mkdirSync(out, { recursive: true })

const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')).href)
const headless = !args.includes('--headed')
const browser = await chromium.launch({ channel: 'chrome', headless }).catch(() => chromium.launch({ headless }))
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  recordVideo: { dir: out, size: { width: 390, height: 844 } },
})
const page = await context.newPage()
const problems = []
page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
page.on('console', (m) => m.type() === 'error' && problems.push(`console error: ${m.text().slice(0, 200)}`))
page.on('requestfailed', (r) => problems.push(`request failed: ${r.url().slice(0, 120)} (${r.failure()?.errorText ?? '?'})`))

const steps = []
const byId = (id) => page.getByTestId(id)
const shown = async (id, ms = 4000) => byId(id).first().waitFor({ state: 'visible', timeout: ms }).then(() => true, () => false)
// one step: run it, time it, screenshot it; a step that throws is recorded and the walk goes on
async function step(label, fn) {
  const t0 = Date.now()
  let result
  try {
    result = (await fn()) ?? { ok: true }
  } catch (e) {
    result = { ok: false, note: String(e?.message ?? e).split('\n')[0].slice(0, 200) }
  }
  const shot = `${String(steps.length + 1).padStart(2, '0')}-${label}.png`
  await page.screenshot({ path: join(out, shot) }).catch(() => undefined)
  steps.push({ step: label, ok: result.ok, ms: Date.now() - t0, note: result.note ?? '', shot })
  // kept current after every step, so a run that dies or is closed half way still leaves its record
  writeFileSync(join(out, 'steps.json'), JSON.stringify({ url, name, party, steps, problems }, null, 2) + '\n')
  console.log(`${result.ok ? 'ok  ' : 'FAIL'} ${label} (${Date.now() - t0} ms)${result.note ? `: ${result.note}` : ''}`)
}
// tap a jump-strip chip if it is there, so each section is reached the way a thumb would reach it
const jump = async (to) => {
  if (await shown(`jump-${to}`, 1500)) await byId(`jump-${to}`).first().tap()
}

const url = `${base}/?invite=1&to=${encodeURIComponent(name)}&p=${encodeURIComponent(party)}`
await step('open-invite', async () => {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 })
  if (!(await shown('guest-page', 20_000))) return { ok: false, note: 'the guest page never appeared in 20 s' }
  // the page mounts under index.html's loader (#boot, src/ui/boot.ts); a guest sees nothing until it leaves
  const clear = await page.locator('#boot').waitFor({ state: 'detached', timeout: 15_000 }).then(() => true, () => false)
  return { ok: clear, note: clear ? '' : 'the loader ("Warming the lamps") still covered the page after 15 s' }
})
if (steps[0].ok) steps[0].note = `guest page clear of the loader ${steps[0].ms} ms after navigation started`

if (steps[0].ok) {
  await step('door', async () => {
    if (!(await shown('guest-door', 3000))) return { ok: false, note: 'no door button found' }
    
    const button = byId('guest-door').first()
    await button.tap()
    
    // door animation: the button disables during the swing (900ms), then the door disappears
    // wait for the button to disappear (phase === 'open' unmounts DoorLayer)
    const doorDone = await button.waitFor({ state: 'hidden', timeout: 2000 }).then(() => true, () => false)
    
    return { ok: doorDone, note: doorDone ? 'door opened' : 'door did not open within 2s' }
  })
  await step('rsvp-going', async () => {
    if (!(await shown('rsvp-going'))) return { ok: false, note: 'no rsvp-going button visible without scrolling' }
    await byId('rsvp-going').first().tap()
    return { ok: true }
  })
  await step('potluck', async () => {
    await jump('potluck')
    if (await shown('potluck-claim-0', 3000)) {
      await byId('potluck-claim-0').first().tap()
      return { ok: true, note: 'claimed the first open dish' }
    }
    if (!(await shown('potluck-input', 3000))) return { ok: false, note: 'no dish to claim and no box to add one' }
    await byId('potluck-input').first().fill('Graveyard dirt pudding')
    await byId('potluck-add').first().tap()
    return { ok: true, note: 'no open dish; added one' }
  })
  await step('vote', async () => {
    await jump('polls')
    if (!(await shown('poll-0-opt-0', 3000))) return { ok: true, note: 'no poll on this party' }
    await byId('poll-0-opt-0').first().tap()
    return { ok: true }
  })
  await step('wall', async () => {
    await jump('wall')
    if (!(await shown('comment-input', 3000))) return { ok: false, note: 'no wall box found' }
    await byId('comment-input').first().fill(`Braaains. Also bringing napkins. (${name}, ${stamp})`)
    await byId('comment-post').first().tap()
    const posted = await page.getByText(`(${name}, ${stamp})`).first().waitFor({ timeout: 8000 }).then(() => true, () => false)
    return { ok: posted, note: posted ? 'the post shows on the wall' : 'posted, but it never showed on the wall' }
  })
  await step('tonight', async () => {
    await jump('tonight')
    return (await shown('tonight-list', 3000)) ? { ok: true } : { ok: false, note: 'no Tonight list' }
  })
}

await context.close() // finishes the video
await browser.close()
const video = readdirSync(out).find((f) => f.endsWith('.webm') && f !== 'zombie.webm')
if (video) renameSync(join(out, video), join(out, 'zombie.webm'))

const failed = steps.filter((s) => !s.ok)
writeFileSync(join(out, 'steps.json'), JSON.stringify({ url, name, party, steps, problems }, null, 2) + '\n')
writeFileSync(
  join(out, 'run.md'),
  [
    `# Zombie run ${stamp}`,
    '',
    `${name} opened ${url} on a 390x844 phone. ${steps.length - failed.length} of ${steps.length} steps worked.`,
    '',
    '| # | Step | Result | Time | Note | Screenshot |',
    '|---|---|---|---|---|---|',
    ...steps.map((s, i) => `| ${i + 1} | ${s.step} | ${s.ok ? 'ok' : 'FAIL'} | ${s.ms} ms | ${s.note} | ${s.shot} |`),
    '',
    `Video: zombie.webm. Console and network problems: ${problems.length ? '' : 'none'}`,
    ...problems.slice(0, 20).map((p) => `- ${p}`),
    '',
  ].join('\n'),
)
console.log(`\n${out}`)
process.exit(steps[0]?.ok ? 0 : 1)
