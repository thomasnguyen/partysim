// A stand-in for the owner's ai-proxy, to prove the Workers AI reader end to end without a token: it answers
// POST /v1/chat/completions the way the proxy does (OpenAI chat completion, content as a string), checks each
// request the way the proxy and Workers AI would (bearer token, no Origin, allowed model, image_url with only a
// url, a max_tokens past Workers AI's 256 default), and replies with a saved Opus reading of the same fixture
// rewritten into the open models' smaller answer (0-1000 grid, doors by room name). It also misbehaves on
// purpose on the first, guided try of some fixtures (code fences, cut-short JSON, an empty answer, a 502), so
// the repair try is exercised. Its scores say the pipeline works, nothing about how good Scout or 11B are.
//   node scripts/plan-reader-mock-proxy.mjs [--port 8799] [--from runs/v3-medium] [--no-faults]
//   AI_PROXY_URL=http://localhost:8799/v1 AI_PROXY_TOKEN=mock node scripts/plan-reader-eval.mjs --provider cloudflare
import { createServer } from 'node:http'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : dflt
}
const port = Number(arg('port', 8799))
const evidence = resolve(arg('evidence', resolve(root, 'docs/local/evidence/plan-reader')))
const from = resolve(evidence, arg('from', 'runs/v3-medium'))
const faults = !process.argv.includes('--no-faults')
// the vision models the real proxy allows (ai-proxy src/models.ts)
const MODELS = new Set(['@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/meta/llama-3.2-11b-vision-instruct'])

/** each fixture picture, by its base64, with the saved reading */
const byImage = new Map()
for (const f of readdirSync(resolve(evidence, 'fixtures')).filter((n) => n.endsWith('.truth.json'))) {
  const t = JSON.parse(readFileSync(resolve(evidence, 'fixtures', f), 'utf8'))
  const saved = resolve(from, `${t.id}.read.json`)
  if (!existsSync(saved)) continue
  const b64 = readFileSync(resolve(evidence, 'fixtures', t.file)).toString('base64')
  byImage.set(b64, { id: t.id, w: t.widthPx, h: t.heightPx, read: JSON.parse(readFileSync(saved, 'utf8')).read })
}
console.log(`mock proxy: ${byImage.size} saved readings from ${from}`)

const WORD = { n: 'top', s: 'bottom', w: 'left', e: 'right' }
/** a deterministic wobble, so the 11B answers differ from Scout's and the snapping has work to do */
const wobble = (seed) => Math.round(Math.sin(seed * 12.9898) * 43758.5453 % 1 * 6)

/** the Opus reading (pixels, ids) rewritten as the open models' answer (0-1000 grid, names) */
function openAnswer({ read, w, h }, jitter) {
  const nameOf = new Map(read.rooms.map((r) => [r.id, r.name]))
  const g = (v, size, k) => Math.max(0, Math.min(1000, Math.round((v / size) * 1000) + (jitter ? wobble(k) : 0)))
  const door = (flag) => {
    const o = read.openings.find((q) => q[flag])
    return o ? { room: nameOf.get(o.room) ?? '', side: WORD[o.side] } : { room: '', side: '' }
  }
  return {
    is_floor_plan: read.is_floor_plan,
    not_a_plan_reason: read.not_a_plan_reason,
    rooms: read.rooms.map((r, i) => ({ name: r.name, box: [g(r.x0, w, i * 4), g(r.y0, h, i * 4 + 1), g(r.x1, w, i * 4 + 2), g(r.y1, h, i * 4 + 3)], label: r.label, floor: r.level })),
    front_door: door('front'),
    back_door: door('back'),
    doors: read.openings.filter((o) => o.to !== 'outside' && o.kind !== 'window').map((o) => [nameOf.get(o.room), nameOf.get(o.to)]),
    area_text: read.area_text,
  }
}

/** the first, guided try of these fixtures goes wrong in the ways a small model or the runtime does */
const FAULTS = {
  'cottage-clean': (json) => ({ content: `Here is the floor plan:\n\`\`\`json\n${json}\n\`\`\`` }),
  'ell-messy': (json) => ({ content: json.slice(0, Math.floor(json.length * 0.6)) }),
  'ranch-clean': () => ({ content: '' }),
  'longhouse-clean': () => ({ status: 502, body: { error: { message: 'AiError: 3040: Capacity temporarily exceeded', type: 'workers_ai_error' } } }),
  'ranch-messy': (json) => ({ content: `${json.slice(0, -1)},}` }),
}

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': typeof body === 'string' ? 'text/plain' : 'application/json' })
  res.end(typeof body === 'string' ? body : JSON.stringify(body))
}

createServer((req, res) => {
  let raw = ''
  req.on('data', (d) => (raw += d))
  req.on('end', () => {
    if (req.method !== 'POST' || req.url !== '/v1/chat/completions') return send(res, 404, 'Not found')
    if (req.headers.origin) return send(res, 403, 'Forbidden')
    const auth = req.headers.authorization ?? ''
    if (!auth.startsWith('Bearer ') || !auth.slice(7).trim()) return send(res, 401, 'Unauthorized')
    let body
    try {
      body = JSON.parse(raw)
    } catch {
      return send(res, 400, { error: { message: 'Invalid JSON', type: 'invalid_request_error' } })
    }
    if (!MODELS.has(body.model)) return send(res, 400, { error: { message: 'Unknown model', type: 'invalid_request_error' } })
    const bad = (why) => {
      console.log(`  REJECTED: ${why}`)
      return send(res, 400, { error: { message: `mock: ${why}`, type: 'invalid_request_error' } })
    }
    if (!(body.max_tokens >= 1024)) return bad('max_tokens missing or under 1024 (Workers AI would stop at 256)')
    if (body.response_format && !body.response_format.json_schema?.schema) return bad('response_format without json_schema.schema')
    const first = body.messages?.[0]
    const parts = Array.isArray(first?.content) ? first.content : []
    const img = parts.find((p) => p.type === 'image_url')
    if (!img) return bad('no image_url part in the first message')
    if (Object.keys(img.image_url).join() !== 'url') return bad(`image_url has keys ${Object.keys(img.image_url).join()} (Workers AI takes url only)`)
    const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(img.image_url.url)
    if (!m) return bad('image_url is not a base64 data URL')
    if (body.messages.some((x) => x.role === 'system')) return bad('a system message (Llama 3.2 vision drops it beside an image)')

    const fx = byImage.get(m[2])
    const guided = Boolean(body.response_format)
    const repair = body.messages.length > 1
    const answer = fx ? openAnswer(fx, body.model.includes('11b')) : { is_floor_plan: false, not_a_plan_reason: 'mock: a picture it has no saved reading for', rooms: [], front_door: { room: '', side: '' }, back_door: { room: '', side: '' }, doors: [], area_text: '' }
    const json = JSON.stringify(answer)
    const fault = faults && guided && fx ? FAULTS[fx.id]?.(json) : undefined
    console.log(`${body.model.replace('@cf/meta/', '')} ${fx?.id ?? 'unknown picture'}: ${guided ? 'guided' : 'unguided'}${repair ? ', repair' : ''}${fault ? `, fault: ${fault.status ?? (fault.content ? 'mangled' : 'empty')}` : ''}`)
    if (fault?.status) return send(res, fault.status, fault.body)
    const content = fault ? fault.content : json
    // the real thing takes seconds; a little delay keeps the timings honest about being fake
    setTimeout(
      () =>
        send(res, 200, {
          id: `chatcmpl-mock-${Date.now()}`,
          object: 'chat.completion',
          created: Math.floor(Date.now() / 1000),
          model: body.model,
          choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
          usage: { prompt_tokens: Math.round(m[2].length / 600) + 900, completion_tokens: Math.round(content.length / 3.5), total_tokens: 0 },
        }),
      250,
    )
  })
}).listen(port, () => console.log(`mock proxy on http://localhost:${port}/v1 (faults ${faults ? 'on' : 'off'})`))
