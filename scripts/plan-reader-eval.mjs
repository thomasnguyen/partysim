// Tune and measure the floor plan reader. Two providers:
//   claude (default): the same prompt, schema and image go through the `claude` CLI on the owner's subscription;
//   cloudflare: Workers AI through the owner's ai-proxy, with AI_PROXY_URL and AI_PROXY_TOKEN from the
//     environment, by the very code the Convex action runs (convex/planReaderProxy.ts), each model --runs times.
// Then the same client code (src/editor/readDraft.ts) runs in headless Chrome against the fixtures' ground truth
// (scripts/plan-fixtures.mjs makes them).
//   node scripts/plan-reader-eval.mjs [--model claude-opus-5-5] [--effort medium] [--tag name] [--only id,id] [--reuse]
//   AI_PROXY_URL=... AI_PROXY_TOKEN=... node scripts/plan-reader-eval.mjs --provider cloudflare
//     [--models @cf/a,@cf/b] [--runs 2] [--only id,id] [--reuse]
// Writes each model answer, a before (raw) and after (draft) overlay and a summary table to
// docs/local/evidence/plan-reader/runs/<tag>/ (claude) or .../cloudflare/<model>/run<n>/ (cloudflare, with
// .../cloudflare/summary.md over all of them). --reuse skips the model and re-scores saved answers.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : dflt
}
const provider = arg('provider', 'claude')
if (provider !== 'claude' && provider !== 'cloudflare') {
  console.error(`--provider is claude or cloudflare, not ${provider}`)
  process.exit(1)
}
const reuse = process.argv.includes('--reuse')
const PROXY_URL = process.env.AI_PROXY_URL
const PROXY_TOKEN = process.env.AI_PROXY_TOKEN
if (provider === 'cloudflare' && !reuse && !(PROXY_URL && PROXY_TOKEN)) {
  console.error(
    [
      'The cloudflare provider reads the proxy from the environment, and it is not set.',
      `Missing: ${[!PROXY_URL && 'AI_PROXY_URL', !PROXY_TOKEN && 'AI_PROXY_TOKEN'].filter(Boolean).join(', ')}`,
      'Run it as:',
      '  AI_PROXY_URL=https://ai-proxy.corgi-quest.workers.dev/v1 AI_PROXY_TOKEN=<the Hauntplan token> node scripts/plan-reader-eval.mjs --provider cloudflare',
    ].join('\n'),
  )
  process.exit(1)
}
const model = arg('model', 'claude-opus-5-5')
const effort = arg('effort', 'medium')
const tag = arg('tag', `${model}-${effort}`)
const evidence = resolve(arg('evidence', resolve(root, 'docs/local/evidence/plan-reader')))
const fixturesDir = resolve(evidence, 'fixtures')
const only = arg('only', '')
  .split(',')
  .filter(Boolean)
/** Workers AI unit prices in USD per million tokens (input, output), from developers.cloudflare.com, 2026-11-09 */
const CF_PRICES = {
  '@cf/meta/llama-4-scout-17b-16e-instruct': [0.27, 0.85],
  '@cf/meta/llama-3.2-11b-vision-instruct': [0.0485, 0.676],
}
const cfModels = arg('models', Object.keys(CF_PRICES).join(','))
  .split(',')
  .filter(Boolean)
const cfRuns = Math.max(1, Number(arg('runs', 2)))
const slug = (m) => m.replace(/^@cf\//, '').replace(/[^\w.-]+/g, '-')

const ids = readdirSync(fixturesDir)
  .filter((f) => f.endsWith('.truth.json'))
  .map((f) => f.replace('.truth.json', ''))
  .filter((id) => !only.length || only.includes(id))

// its own server: from --port (5421) up to the next free port, so another session's dev server is left alone
const vite = await createServer({ root, server: { port: Number(arg('port', 5421)), strictPort: false }, logLevel: 'error' })
await vite.listen()
const PORT = Number(new URL(vite.resolvedUrls.local[0]).port)
const { PLAN_READ_SYSTEM, PLAN_READ_SCHEMA, planReadAsk } = await vite.ssrLoadModule('/convex/planReaderPrompt.ts')
const { readViaProxy } = await vite.ssrLoadModule('/convex/planReaderProxy.ts')

/** one read through the proxy, by the action's own code; a failure is an answer with an error, replies kept */
async function askCloudflare(cfModel, imagePath, width, height) {
  const mediaType = imagePath.endsWith('.png') ? 'image/png' : 'image/jpeg'
  const data = readFileSync(imagePath).toString('base64')
  const t0 = Date.now()
  const r = await readViaProxy({ url: PROXY_URL, token: PROXY_TOKEN, model: cfModel }, { data, mediaType, width, height })
  const seconds = (Date.now() - t0) / 1000
  if (!r.ok) return { error: `${r.status}: ${r.detail}`, seconds, tries: r.tries, replies: r.replies }
  const [pin, pout] = CF_PRICES[cfModel] ?? [NaN, NaN]
  return { read: r.read, seconds, tries: r.tries, usage: r.usage, costUsd: (r.usage.input * pin + r.usage.output * pout) / 1e6, replies: r.replies }
}

/** one read through the CLI: the system prompt replaces Claude Code's, no tools, structured output */
function ask(imagePath, width, height) {
  const mediaType = imagePath.endsWith('.png') ? 'image/png' : 'image/jpeg'
  const data = readFileSync(imagePath).toString('base64')
  const args = ['-p', '--model', model, '--effort', effort, '--system-prompt', PLAN_READ_SYSTEM, '--tools', '', '--json-schema', JSON.stringify(PLAN_READ_SCHEMA)]
  args.push('--output-format', 'stream-json', '--verbose', '--input-format', 'stream-json', '--no-session-persistence', '--strict-mcp-config', '--disable-slash-commands')
  return new Promise((done, fail) => {
    const t0 = Date.now()
    const c = spawn('claude', args, { stdio: ['pipe', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    c.stdout.on('data', (d) => (out += d))
    c.stderr.on('data', (d) => (err += d))
    const msg = { type: 'user', message: { role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: mediaType, data } }, { type: 'text', text: planReadAsk(width, height) }] } }
    c.stdin.end(JSON.stringify(msg) + '\n')
    c.on('close', () => {
      const line = out.split('\n').find((l) => l.includes('"type":"result"'))
      if (!line) return fail(new Error(`no result: ${err.slice(0, 400)}`))
      const r = JSON.parse(line)
      if (!r.structured_output) return fail(new Error(`no structured output: ${String(r.result).slice(0, 400)}`))
      done({ read: r.structured_output, seconds: (Date.now() - t0) / 1000, costUsd: r.total_cost_usd, usage: r.usage })
    })
  })
}

// --probe <picture>: one read of any picture (a real listing plan in docs/local, a photo), printed, not scored
const probe = arg('probe', '')
if (probe) {
  const { execFileSync } = await import('node:child_process')
  const dims = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', probe], { encoding: 'utf8' })
  const w = Number(dims.match(/pixelWidth: (\d+)/)[1])
  const h = Number(dims.match(/pixelHeight: (\d+)/)[1])
  const a = provider === 'cloudflare' ? await askCloudflare(cfModels[0], probe, w, h) : await ask(probe, w, h)
  const name = probe.split('/').pop().replace(/\.\w+$/, '')
  const probeDir = provider === 'cloudflare' ? resolve(evidence, 'cloudflare', slug(cfModels[0])) : resolve(evidence, 'runs', tag)
  mkdirSync(probeDir, { recursive: true })
  writeFileSync(resolve(probeDir, `probe-${name}.read.json`), JSON.stringify(a, null, 1))
  const said = a.read ? { is_floor_plan: a.read.is_floor_plan, why: a.read.not_a_plan_reason, rooms: a.read.rooms.length, doubts: a.read.doubts } : { error: a.error }
  console.log(JSON.stringify({ seconds: a.seconds, ...said }, null, 1))
  await vite.close()
  process.exit(0)
}

const truths = Object.fromEntries(ids.map((id) => [id, JSON.parse(readFileSync(resolve(fixturesDir, `${id}.truth.json`), 'utf8'))]))

// one run = one model over the fixtures; claude is one run, cloudflare is every model --runs times
const runs =
  provider === 'claude'
    ? [{ tag, model, outDir: resolve(evidence, 'runs', tag), ask, parallel: ids.length }]
    : cfModels.flatMap((m) =>
        Array.from({ length: cfRuns }, (_, k) => ({
          tag: `${slug(m)} run ${k + 1}`,
          model: m,
          outDir: resolve(evidence, 'cloudflare', slug(m), `run${k + 1}`),
          ask: (p, w, h) => askCloudflare(m, p, w, h),
          // a few at a time: one proxy, one account's Workers AI limits
          parallel: 4,
        })),
      )

for (const run of runs) {
  mkdirSync(run.outDir, { recursive: true })
  run.answers = {}
  const queue = [...ids]
  const worker = async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      const file = resolve(run.outDir, `${id}.read.json`)
      if (reuse && existsSync(file)) {
        run.answers[id] = JSON.parse(readFileSync(file, 'utf8'))
        continue
      }
      const t = truths[id]
      try {
        run.answers[id] = await run.ask(resolve(fixturesDir, t.file), t.widthPx, t.heightPx)
      } catch (e) {
        run.answers[id] = { error: String(e) }
      }
      writeFileSync(file, JSON.stringify(run.answers[id], null, 1))
      const a = run.answers[id]
      const how = a.error ? `error (${a.error.slice(0, 80)})` : 'read'
      console.log(`${run.tag} ${id}: ${how} in ${a.seconds?.toFixed(1) ?? '-'} s${a.tries ? `, tries ${a.tries}` : ''}${a.costUsd != null ? `, $${a.costUsd.toFixed(4)}` : ''}`)
    }
  }
  await Promise.all(Array.from({ length: Math.min(run.parallel, ids.length) }, worker))
}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage()
await page.route(`http://localhost:${PORT}/__plan-eval`, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body></body></html>' }))
await page.goto(`http://localhost:${PORT}/__plan-eval`)
for (const run of runs) {
  run.rows = []
  for (const id of ids) {
    const a = run.answers[id]
    if (!a?.read) {
      run.rows.push({ id, error: a?.error ?? 'no answer', seconds: a?.seconds, tries: a?.tries })
      continue
    }
    const t = truths[id]
    const img = `data:${t.file.endsWith('.png') ? 'image/png' : 'image/jpeg'};base64,${readFileSync(resolve(fixturesDir, t.file)).toString('base64')}`
    try {
      const r = await page.evaluate(scoreInPage, { raw: a.read, img, truth: t })
      for (const k of ['raw', 'draft']) writeFileSync(resolve(run.outDir, `${id}.${k}.png`), Buffer.from(r.overlays[k].split(',')[1], 'base64'))
      writeFileSync(resolve(run.outDir, `${id}.draft.json`), JSON.stringify({ plan: r.plan, doubts: r.doubts, turns: r.turns, pxPerMeter: r.pxPerMeter }, null, 1))
      run.rows.push({ id, seconds: a.seconds, costUsd: a.costUsd, tries: a.tries, ...r.metrics })
    } catch (e) {
      // draftFromRead threw: in the app the host would trace by hand
      run.rows.push({ id, error: `draft failed: ${String(e).slice(0, 80)}`, seconds: a.seconds, tries: a.tries })
    }
  }
}
await browser.close()
await vite.close()

const fmt = (v, d = 2) => (v === Infinity ? 'room missing' : typeof v === 'number' ? v.toFixed(d) : String(v ?? '-'))
const withTries = provider === 'cloudflare'
const tableOf = (run) => [
  `# ${run.tag}`,
  '',
  `| fixture | rooms (read/true) | rooms within 0.5 m | worst edge raw -> draft (m) | scale error | front door | back door | fatal problems | turns | s |${withTries ? ' tries |' : ''} $ |`,
  `|---|---|---|---|---|---|---|---|---|---|${withTries ? '---|' : ''}---|`,
  ...run.rows.map((r) =>
    r.error
      ? `| ${r.id} | error: ${r.error.slice(0, 60)} |||||||| ${fmt(r.seconds, 0)} |${withTries ? ` ${r.tries ?? '-'} |` : ''} |`
      : `| ${r.id} | ${r.rooms}/${r.truthRooms} | ${r.within}/${r.truthRooms} | ${fmt(r.worstRaw)} -> ${fmt(r.worstDraft)} | ${fmt(r.scaleErr * 100, 1)}% | ${r.front} | ${r.back} | ${r.fatal} | ${r.turns} | ${fmt(r.seconds, 0)} |${withTries ? ` ${r.tries ?? '-'} |` : ''} ${fmt(r.costUsd, 4)} |`,
  ),
]
for (const run of runs) {
  const lines = tableOf(run)
  writeFileSync(resolve(run.outDir, 'summary.md'), lines.join('\n') + '\n')
  writeFileSync(resolve(run.outDir, 'summary.json'), JSON.stringify(run.rows, null, 1))
  console.log(lines.join('\n') + '\n')
}

if (provider === 'cloudflare') {
  // each model over all its runs, then every run's table
  const median = (xs) => {
    const s = xs.filter((x) => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b)
    return s.length ? s[Math.floor(s.length / 2)] : undefined
  }
  const totals = cfModels.map((m) => {
    const rows = runs.filter((r) => r.model === m).flatMap((r) => r.rows)
    const ok = rows.filter((r) => !r.error)
    const within = ok.reduce((s, r) => s + r.within, 0)
    const truthRooms = rows.reduce((s, r) => s + truths[r.id].roomsPx.length, 0)
    const cells = [
      m,
      rows.length,
      rows.length - ok.length,
      `${within}/${truthRooms}`,
      fmt(median(ok.map((r) => r.worstDraft))),
      `${fmt(median(ok.map((r) => Math.abs(r.scaleErr) * 100)), 1)}%`,
      `${ok.filter((r) => r.front === 'yes').length}/${rows.length}`,
      `${ok.filter((r) => r.back === 'yes').length}/${rows.length}`,
      ok.filter((r) => r.fatal).length,
      fmt(median(rows.map((r) => r.seconds)), 0),
      fmt(rows.reduce((s, r) => s + (r.tries ?? 0), 0) / rows.length, 1),
      fmt(ok.reduce((s, r) => s + (r.costUsd ?? 0), 0), 4),
    ]
    return `| ${cells.join(' | ')} |`
  })
  const head = [
    `# Floor plan reader on Workers AI: ${cfRuns} run${cfRuns > 1 ? 's' : ''} per model over ${ids.length} fixtures`,
    '',
    '| model | reads | failed | rooms within 0.5 m | median worst edge (m) | median scale error | front door | back door | reads with fatal problems | median s | mean tries | $ total |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|',
    ...totals,
  ]
  const lines = [...head, '', ...runs.flatMap((r) => [...tableOf(r).map((l) => l.replace(/^# /, '## ')), ''])]
  writeFileSync(resolve(evidence, 'cloudflare', 'summary.md'), lines.join('\n'))
  console.log(head.join('\n'))
}

/** runs in the page: the client's own conversion, scored against the truth, with overlays */
async function scoreInPage({ raw, img, truth }) {
  // served by the dev server; paths in variables so the dead-code checker does not try to resolve them
  const draftUrl = '/src/editor/readDraft.ts'
  const compileUrl = '/src/editor/compile.ts'
  const { draftFromRead } = await import(draftUrl)
  const { compilePlan } = await import(compileUrl)
  const im = new Image()
  im.src = img
  await im.decode()
  const cv = document.createElement('canvas')
  cv.width = im.naturalWidth
  cv.height = im.naturalHeight
  const g = cv.getContext('2d')
  g.drawImage(im, 0, 0)
  const pixels = g.getImageData(0, 0, cv.width, cv.height)
  const d = draftFromRead(raw, pixels)

  // the draft's rooms on the picture: metres -> turned px -> back to the original picture's px
  const turnBack = (rc, w, h, turns) => {
    // undo `turns` clockwise quarter turns = (4 - turns) more clockwise turns of the turned picture
    let r = rc
    let W = turns % 2 ? h : w
    let H = turns % 2 ? w : h
    for (let k = 0; k < (4 - turns) % 4; k++) {
      r = { x0: H - r.y1, x1: H - r.y0, y0: r.x0, y1: r.x1 }
      ;[W, H] = [H, W]
    }
    return r
  }
  const ppm = d.pxPerMeter
  const predPx = d.plan.rooms
    .filter((r) => r.level === 0)
    .map((r) => ({ id: r.id, name: r.name, ...turnBack({ x0: d.originPx.x + r.x * ppm, y0: d.originPx.y + r.y * ppm, x1: d.originPx.x + (r.x + r.w) * ppm, y1: d.originPx.y + (r.y + r.d) * ppm }, cv.width, cv.height, d.turns) }))
  const rawPx = raw.rooms.filter((r) => r.level === 0).map((r) => ({ id: r.id, name: r.name, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 }))
  const iou = (a, b) => {
    const ix = Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0))
    const iy = Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0))
    const i = ix * iy
    return i / ((a.x1 - a.x0) * (a.y1 - a.y0) + (b.x1 - b.x0) * (b.y1 - b.y0) - i)
  }
  const edgeErr = (a, b) => Math.max(Math.abs(a.x0 - b.x0), Math.abs(a.x1 - b.x1), Math.abs(a.y0 - b.y0), Math.abs(a.y1 - b.y1)) / truth.ppm
  const match = (preds) => truth.roomsPx.map((t) => preds.map((p) => ({ p, s: iou(t, p) })).sort((x, y) => y.s - x.s)[0])
  const mDraft = match(predPx)
  const mRaw = match(rawPx)
  const errsDraft = mDraft.map((m, i) => (m && m.s > 0.3 ? edgeErr(truth.roomsPx[i], m.p) : Infinity))
  const errsRaw = mRaw.map((m, i) => (m && m.s > 0.3 ? edgeErr(truth.roomsPx[i], m.p) : Infinity))

  // doors: same room (by the match) and same side, in plan terms (the truth plan is never turned)
  const truthRoomOf = (planId) => {
    const i = truth.roomsPx.findIndex((t) => t.id === planId)
    return i >= 0 ? mDraft[i]?.p.id : null
  }
  const door = (flag) => {
    const t = truth.plan.openings.find((o) => o[flag])
    const p = d.plan.openings.find((o) => o[flag])
    if (!p) return 'missing'
    return truthRoomOf(t.room) === p.room && t.side === p.side ? 'yes' : `wrong (${p.room} ${p.side})`
  }
  const fatal = compilePlan(d.plan).problems.filter((p) => p.fatal).length

  // overlays: truth green, reading magenta, doors marked
  const draw = (rects, colour, doors) => {
    const c = document.createElement('canvas')
    c.width = cv.width
    c.height = cv.height
    const x = c.getContext('2d')
    x.drawImage(im, 0, 0)
    x.fillStyle = 'rgba(255,255,255,0.35)'
    x.fillRect(0, 0, c.width, c.height)
    x.lineWidth = 3
    x.strokeStyle = 'rgba(0,170,80,0.9)'
    for (const t of truth.roomsPx) x.strokeRect(t.x0, t.y0, t.x1 - t.x0, t.y1 - t.y0)
    x.setLineDash([10, 6])
    x.strokeStyle = colour
    x.font = 'bold 13px sans-serif'
    x.fillStyle = colour
    for (const r of rects) {
      x.strokeRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0)
      x.fillText(r.name, r.x0 + 6, r.y0 + 16)
    }
    x.setLineDash([])
    for (const dd of doors) {
      x.beginPath()
      x.arc(dd.x, dd.y, dd.front || dd.back ? 9 : 5, 0, Math.PI * 2)
      x.fillStyle = dd.front ? '#ff7a00' : dd.back ? '#1e6fff' : dd.kind === 'window' ? '#00b5c8' : '#d0006f'
      x.fill()
    }
    x.font = 'bold 15px sans-serif'
    x.fillStyle = '#000'
    x.fillText(`green: truth   dashed: ${colour === '#d0006f' ? 'draft (after snapping)' : 'model (raw)'}   orange: front door   blue: back door`, 12, c.height - 8)
    return c.toDataURL('image/png')
  }
  const rawDoors = raw.openings.map((o) => {
    const r = raw.rooms.find((q) => q.id === o.room)
    if (!r) return null
    const p = o.side === 'n' ? { x: o.at, y: r.y0 } : o.side === 's' ? { x: o.at, y: r.y1 } : o.side === 'w' ? { x: r.x0, y: o.at } : { x: r.x1, y: o.at }
    return { ...p, front: o.front, back: o.back, kind: o.kind }
  }).filter(Boolean)
  const draftDoors = d.plan.openings.map((o) => {
    const r = d.plan.rooms.find((q) => q.id === o.room)
    const horiz = o.side === 'n' || o.side === 's'
    const u = horiz ? r.x + o.t * r.w : r.y + o.t * r.d
    const c = o.side === 'n' ? r.y : o.side === 's' ? r.y + r.d : o.side === 'w' ? r.x : r.x + r.w
    const mx = horiz ? u : c
    const my = horiz ? c : u
    const px = turnBack({ x0: d.originPx.x + mx * ppm, x1: d.originPx.x + mx * ppm, y0: d.originPx.y + my * ppm, y1: d.originPx.y + my * ppm }, cv.width, cv.height, d.turns)
    return { x: px.x0, y: px.y0, front: o.front, back: o.back, kind: o.kind }
  })

  return {
    metrics: {
      rooms: predPx.length,
      truthRooms: truth.roomsPx.length,
      within: errsDraft.filter((e) => e <= 0.5).length,
      worstRaw: Math.max(...errsRaw),
      worstDraft: Math.max(...errsDraft),
      meanDraft: errsDraft.reduce((s, e) => s + e, 0) / errsDraft.length,
      scaleErr: (ppm - truth.ppm) / truth.ppm,
      front: door('front'),
      back: door('back'),
      fatal,
      turns: d.turns,
    },
    overlays: { raw: draw(rawPx, '#0077cc', rawDoors), draft: draw(predPx, '#d0006f', draftDoors) },
    plan: d.plan,
    doubts: d.doubts,
    turns: d.turns,
    pxPerMeter: ppm,
  }
}
