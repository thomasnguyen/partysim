// Run the real client reader (src/state/readPlan.ts) in headless Chrome against a running dev server, on
// pictures from disk, and save what the host would see: the underlay with the read plan drawn over it.
//   node scripts/plan-reader-check.mjs --url http://localhost:5421 --out <dir> [--mock read.json] file...
// Without --mock the call goes to the Convex deployment in .env.local (answers 'unavailable' until the owner sets
// ANTHROPIC_API_KEY there). --mock answers the action with a saved model reading (scripts/plan-reader-eval.mjs
// writes them), to check the drawing and alignment path with no key.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { chromium } from 'playwright-core'

const args = process.argv.slice(2)
const opt = (name) => {
  const i = args.indexOf(`--${name}`)
  if (i < 0) return undefined
  const v = args[i + 1]
  args.splice(i, 2)
  return v
}
const url = opt('url') ?? 'http://localhost:5421'
const out = resolve(opt('out') ?? 'docs/local/evidence/plan-reader/check')
const mock = opt('mock')
mkdirSync(out, { recursive: true })
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf', txt: 'text/plain' }

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
if (mock) {
  const read = JSON.parse(readFileSync(mock, 'utf8')).read
  await page.route('**/api/action', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: 'success', value: { status: 'ok', read, usage: { input: 0, output: 0 } }, logLines: [] }) }))
}
await page.route(`${url}/__plan-check`, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body style="margin:0;background:#222"></body></html>' }))
await page.goto(`${url}/__plan-check`)

for (const file of args) {
  const ext = file.split('.').pop().toLowerCase()
  const t0 = Date.now()
  const r = await page.evaluate(
    async ({ b64, name, type }) => {
      const modUrl = '/src/state/readPlan.ts'
      const { readPlan } = await import(modUrl)
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const phases = []
      const res = await readPlan(new File([bytes], name, { type }), (p) => phases.push(p))
      const u = res.underlay
      let shot = null
      if (u) {
        // what the editor will do: the picture under the plan, plan metres -> picture pixels
        const im = new Image()
        im.src = u.src
        await im.decode()
        const k = Math.min(1, 1400 / u.widthPx, 860 / u.heightPx)
        const c = document.createElement('canvas')
        c.width = Math.round(u.widthPx * k)
        c.height = Math.round(u.heightPx * k)
        const g = c.getContext('2d')
        g.drawImage(im, 0, 0, c.width, c.height)
        const P = (x, y) => [(u.originPx.x + x * u.pxPerMeter) * k, (u.originPx.y + y * u.pxPerMeter) * k]
        g.lineWidth = 3
        if (res.ok) {
          for (const room of res.plan.rooms.filter((q) => q.level === 0)) {
            const [x0, y0] = P(room.x, room.y)
            const [x1, y1] = P(room.x + room.w, room.y + room.d)
            g.fillStyle = 'rgba(255,122,0,0.10)'
            g.fillRect(x0, y0, x1 - x0, y1 - y0)
            g.strokeStyle = '#ff7a00'
            g.strokeRect(x0, y0, x1 - x0, y1 - y0)
            g.fillStyle = '#b34700'
            g.font = 'bold 14px sans-serif'
            g.fillText(room.name, x0 + 6, y0 + 18)
          }
        } else {
          // the guessed placement: a 1 m grid from the origin
          g.strokeStyle = 'rgba(255,122,0,0.6)'
          g.lineWidth = 1
          for (let m = 0; m < 30; m++) {
            const [x] = P(m, 0)
            const [, y] = P(0, m)
            g.beginPath()
            g.moveTo(x, 0)
            g.lineTo(x, c.height)
            g.moveTo(0, y)
            g.lineTo(c.width, y)
            g.stroke()
          }
        }
        shot = c.toDataURL('image/png')
      }
      return { phases, ok: res.ok, reason: res.reason, message: res.message, doubts: res.doubts, underlay: u && { ...u, src: u.src.slice(0, 30) }, rooms: res.ok ? res.plan.rooms.length : 0, openings: res.ok ? res.plan.openings.length : 0, shot }
    },
    { b64: readFileSync(file).toString('base64'), name: basename(file), type: TYPES[ext] ?? 'application/octet-stream' },
  )
  const name = basename(file).replace(/\.\w+$/, '') + (mock ? '.mock' : '')
  if (r.shot) writeFileSync(resolve(out, `${name}.png`), Buffer.from(r.shot.split(',')[1], 'base64'))
  delete r.shot
  r.seconds = (Date.now() - t0) / 1000
  writeFileSync(resolve(out, `${name}.json`), JSON.stringify(r, null, 1))
  console.log(basename(file), JSON.stringify(r))
}
console.log('page errors:', errors.length ? errors : 'none')
await browser.close()
