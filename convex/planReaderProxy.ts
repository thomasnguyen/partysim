// The floor plan reader on Cloudflare Workers AI, through the owner's shared ai-proxy (OpenAI-compatible
// chat completions). Open vision models (Llama 4 Scout, Llama 3.2 11B) cannot be trusted with the Opus schema,
// so they get a smaller job: name each room and box it on a 0-1000 grid, say which room the front and back
// doors open from and which rooms a door joins. This module turns that into the same RawPlanRead the Opus
// path returns; the client's draftFromRead (src/editor/readDraft.ts) then snaps the boxes onto the ink, takes
// the scale from the labels and fits the doors. Used by planReader.ts and by scripts/plan-reader-eval.mjs
// (--provider cloudflare), so the eval runs exactly this code. No Convex functions live here.
import { ROOM_KINDS, type RawOpening, type RawPlanRead, type RawRoom } from './planReaderPrompt'

/** Scout reads pictures better than 11B and follows long instructions; 11B is the fallback to measure */
export const PROXY_DEFAULT_MODEL = '@cf/meta/llama-4-scout-17b-16e-instruct'
/** two tries inside the client's 180 s */
const TRY_TIMEOUT_MS = 70_000
/** Workers AI stops at 256 output tokens unless told otherwise; a 20-room answer is about 1,500 */
const MAX_TOKENS = 4096

type Kind = (typeof ROOM_KINDS)[number]
type Side = RawOpening['side']

/* ---------- what the open models are asked ---------- */

const PROMPT = `This picture should be a house floor plan, probably from a real-estate listing. Read it into one JSON object. An app snaps your boxes onto the drawn walls afterwards, so be roughly right about every room rather than exact about a few.

COORDINATES: a 0 to 1000 grid stretched over the whole picture. x: 0 is the left edge, 1000 the right edge. y: 0 is the top edge, 1000 the bottom edge.

ROOMS: one entry for every enclosed indoor room: living, kitchen, dining, bedrooms, bathrooms, halls, entry, laundry, study, stairs, garage.
- name: the room's name as printed, like "Bedroom 2". A space with no name gets a plain one, like "Hall". Two rooms never share a name.
- box: [left, top, right, bottom] on the grid, along the middle of the room's walls.
- Rooms that share a wall use the same number for it. Boxes do not overlap.
- label: the size printed inside the room, copied exactly (like 12'4" x 10'0" or 3.76 x 3.05 m), or "" when there is none.
- floor: 0 for the main floor; 1 only for an upstairs drawn beside it.
- Leave out decks, patios, porches, balconies, gardens, driveways and small closets.

DOORS:
- front_door: the room the main entrance opens into, and the side of that room's box the door is on: "top", "bottom", "left" or "right". Use {"room": "", "side": ""} if you cannot see one.
- back_door: the same for a second outside door, to the garden, patio or deck. A garage's vehicle door is neither.
- doors: pairs of room names joined by a door or an open doorway, like ["Hall", "Bedroom 1"].

area_text: the total area if it is printed, like "1,250 sq ft", else "".
is_floor_plan: false if the picture is not a floor plan; then say why in not_a_plan_reason and leave rooms empty.

Reply with only the JSON object and no other text, in this shape:
{"is_floor_plan": true, "not_a_plan_reason": "", "rooms": [{"name": "Kitchen", "box": [120, 80, 430, 390], "label": "12'4\\" x 10'0\\"", "floor": 0}], "front_door": {"room": "Entry", "side": "bottom"}, "back_door": {"room": "Kitchen", "side": "top"}, "doors": [["Entry", "Hall"]], "area_text": ""}`

const str = { type: 'string' }
const doorSchema = { type: 'object', properties: { room: str, side: str }, required: ['room', 'side'] }
/** for guided_json: flat, no anyOf, no null, no length limits (Workers AI's JSON mode is best-effort) */
const SCHEMA = {
  type: 'object',
  properties: {
    is_floor_plan: { type: 'boolean' },
    not_a_plan_reason: str,
    rooms: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: str, box: { type: 'array', items: { type: 'integer' } }, label: str, floor: { type: 'integer' } },
        required: ['name', 'box', 'label', 'floor'],
      },
    },
    front_door: doorSchema,
    back_door: doorSchema,
    doors: { type: 'array', items: { type: 'array', items: str } },
    area_text: str,
  },
  required: ['is_floor_plan', 'not_a_plan_reason', 'rooms', 'front_door', 'back_door', 'doors', 'area_text'],
}

const repairAsk = (why: string) =>
  `That reply could not be used: ${why}. Send the whole answer again as one JSON object in the shape described, with every room, and nothing else: no words before or after it, no code fences.`

/* ---------- reading the reply ---------- */

interface OpenRoom {
  name: string
  box: [number, number, number, number]
  label: string
  floor: number
  kind?: string
}
interface OpenDoor {
  room: string
  side: Side
}
interface OpenRead {
  is_floor_plan: boolean
  not_a_plan_reason: string
  rooms: OpenRoom[]
  front: OpenDoor | null
  back: OpenDoor | null
  doors: [string, string][]
  area_text: string
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '')
const numberOf = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN)

/** the JSON object in a reply: code fences, words around it and trailing commas are forgiven */
export function jsonIn(reply: string): unknown {
  const unfenced = reply.replace(/```(?:json)?/gi, '').trim()
  const a = unfenced.indexOf('{')
  const b = unfenced.lastIndexOf('}')
  if (a < 0 || b <= a) throw new Error('there was no JSON object in it')
  const body = unfenced.slice(a, b + 1)
  try {
    return JSON.parse(body)
  } catch {
    try {
      return JSON.parse(body.replace(/,\s*([}\]])/g, '$1'))
    } catch {
      throw new Error('the JSON did not parse (cut short, or a stray character)')
    }
  }
}

const SIDE_WORDS: Record<string, Side> = { top: 'n', north: 'n', n: 'n', up: 'n', bottom: 's', south: 's', s: 's', down: 's', left: 'w', west: 'w', w: 'w', right: 'e', east: 'e', e: 'e' }

function doorOf(v: unknown): OpenDoor | null {
  if (!isRecord(v)) return null
  const room = text(v.room)
  const side = SIDE_WORDS[text(v.side).toLowerCase()]
  return room && side ? { room, side } : null
}

function boxOf(v: Record<string, unknown>): [number, number, number, number] | null {
  const src = Array.isArray(v.box) ? v.box : Array.isArray(v.bbox) ? v.bbox : [v.x0, v.y0, v.x1, v.y1]
  if (src.length !== 4) return null
  const n = src.map(numberOf)
  if (!n.every(Number.isFinite)) return null
  const [a, b, c, d] = n
  return [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]
}

/** the reply checked and coerced into OpenRead, or a short reason the model can act on */
function openReadOf(reply: string): { ok: true; read: OpenRead } | { ok: false; why: string } {
  if (!reply.trim()) return { ok: false, why: 'it was empty' }
  let v: unknown
  try {
    v = jsonIn(reply)
  } catch (e) {
    return { ok: false, why: e instanceof Error ? e.message : 'it did not parse' }
  }
  // some runtimes wrap the answer once more
  if (isRecord(v) && !Array.isArray(v.rooms)) v = Object.values(v).find((x) => isRecord(x) && Array.isArray(x.rooms)) ?? v
  if (!isRecord(v)) return { ok: false, why: 'it was not a JSON object' }
  if (!Array.isArray(v.rooms)) return { ok: false, why: 'it had no "rooms" list' }
  const rooms: OpenRoom[] = []
  for (const r of v.rooms) {
    if (!isRecord(r)) continue
    const box = boxOf(r)
    if (!box) continue
    rooms.push({ name: text(r.name) || `Room ${rooms.length + 1}`, box, label: text(r.label), floor: Number.isInteger(numberOf(r.floor)) ? numberOf(r.floor) : 0, kind: text(r.kind) })
  }
  const isPlan = typeof v.is_floor_plan === 'boolean' ? v.is_floor_plan : rooms.length > 0
  if (isPlan && !rooms.length) return { ok: false, why: v.rooms.length ? 'no room had a "box" of four numbers' : 'it said this is a floor plan but listed no rooms' }
  const doors: [string, string][] = []
  if (Array.isArray(v.doors))
    for (const d of v.doors) {
      const pair = Array.isArray(d) ? d.map(text) : isRecord(d) ? [text(d.from ?? d.a), text(d.to ?? d.b)] : []
      if (pair.length >= 2 && pair[0] && pair[1] && pair[0] !== pair[1]) doors.push([pair[0], pair[1]])
    }
  return {
    ok: true,
    read: { is_floor_plan: isPlan, not_a_plan_reason: text(v.not_a_plan_reason), rooms, front: doorOf(v.front_door), back: doorOf(v.back_door), doors, area_text: text(v.area_text) },
  }
}

/* ---------- into the Opus shape, in image pixels ---------- */

const OUTDOOR = /\b(deck|patio|porch|balcon(y|ies)|terrace|garden|yard|driveway|verandah?|lanai|courtyard)\b/i
/** a kind named here wins wherever it appears in the name ("Master Bath" is a bath) */
const FIRST: [Kind, RegExp][] = [
  ['bath', /\b(bath|ensuite|en-suite|wc|toilet|shower|powder|lavatory)/i],
  ['garage', /\b(garage|carport)/i],
  ['laundry', /\b(laundry|utility|mud ?room)/i],
  ['stairs', /\bstair/i],
]
/** otherwise the earliest match in the name ("Kitchen / Dining" is a kitchen, "Living / Dining" a living room) */
const REST: [Kind, RegExp][] = [
  ['kitchen', /\bkitchen/i],
  ['dining', /\b(dining|dinette|breakfast|nook)/i],
  ['family', /\b(family|great room|rec(reation)? room|media|games|rumpus)/i],
  ['living', /\b(living|lounge|sitting|parlou?r|front room)/i],
  ['bedroom', /\b(bed|br\d*\b|master|primary|guest room|nursery|suite)/i],
  ['study', /\b(study|office|den\b|library)/i],
  ['entry', /\b(entry|entrance|foyer|vestibule|lobby)/i],
  ['hall', /\b(hall|corridor|landing|passage|gallery)/i],
]
function kindOf(name: string, said: string | undefined): Kind {
  for (const [k, re] of FIRST) if (re.test(name)) return k
  let best: Kind | null = null
  let at = Infinity
  for (const [k, re] of REST) {
    const m = re.exec(name)
    if (m && m.index < at) {
      best = k
      at = m.index
    }
  }
  if (best) return best
  const s = (said ?? '').toLowerCase()
  return (ROOM_KINDS as readonly string[]).includes(s) ? (s as Kind) : 'other'
}

interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}
const inside = (b: Box, x: number, y: number, tol = 0) => x > b.x0 - tol && x < b.x1 + tol && y > b.y0 - tol && y < b.y1 + tol

/**
 * The open reading as RawPlanRead in image pixels. The grid is 0-1000 per axis as asked; a reply in 0-1
 * fractions, or in pixels (any number past 1000), is read as what it is.
 */
function rawOf(open: OpenRead, width: number, height: number): RawPlanRead {
  const vals = open.rooms.flatMap((r) => r.box)
  const most = Math.max(...vals)
  const kx = most <= 1.001 ? width : most > 1005 ? 1 : width / 1000
  const ky = most <= 1.001 ? height : most > 1005 ? 1 : height / 1000
  const big = Math.max(width, height)

  let kept = open.rooms
    .filter((r) => !OUTDOOR.test(r.name))
    .map((r) => ({ ...r, x0: r.box[0] * kx, y0: r.box[1] * ky, x1: r.box[2] * kx, y1: r.box[3] * ky }))
    .filter((r) => r.x1 - r.x0 > 0.01 * width && r.y1 - r.y0 > 0.01 * height)
  // the same room twice (small models repeat themselves), then any box that holds two other rooms (the house)
  kept = kept.filter((r, i) => !kept.slice(0, i).some((q) => q.name === r.name && Math.abs(q.x0 - r.x0) + Math.abs(q.y0 - r.y0) + Math.abs(q.x1 - r.x1) + Math.abs(q.y1 - r.y1) < 0.02 * big))
  kept = kept.filter((r) => kept.filter((q) => q !== r && q.floor === r.floor && inside(r, (q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2)).length < 2).slice(0, 40)

  const rooms: RawRoom[] = kept.map((r, i) => ({
    id: `r${i + 1}`,
    name: r.name,
    kind: kindOf(r.name, r.kind),
    level: r.floor === 1 ? 1 : 0,
    x0: r.x0,
    y0: r.y0,
    x1: r.x1,
    y1: r.y1,
    label: r.label,
    // readDraft reads the printed label itself and works out which number runs which way
    label_w_m: null,
    label_d_m: null,
  }))
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  const find = (name: string) => {
    const n = norm(name)
    if (!n) return undefined
    return rooms.find((r) => norm(r.name) === n) ?? rooms.find((r) => norm(r.name).startsWith(n) || n.startsWith(norm(r.name))) ?? rooms.find((r) => norm(r.name).includes(n))
  }
  // houses are about 14 m on their long side: a door's width in pixels before readDraft knows the scale
  const xs = rooms.flatMap((r) => [r.x0, r.x1])
  const ys = rooms.flatMap((r) => [r.y0, r.y1])
  const doorPx = rooms.length ? (0.9 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))) / 14 : 0.05 * big

  /** points just outside one side of a room, and which of them no other room covers */
  const reach = 0.015 * big
  const outsideAlong = (r: RawRoom, side: Side) => {
    const horiz = side === 'n' || side === 's'
    const out: number[] = []
    for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const u = horiz ? r.x0 + t * (r.x1 - r.x0) : r.y0 + t * (r.y1 - r.y0)
      const x = horiz ? u : side === 'w' ? r.x0 - reach : r.x1 + reach
      const y = horiz ? (side === 'n' ? r.y0 - reach : r.y1 + reach) : u
      if (!rooms.some((q) => q !== r && q.level === r.level && inside(q, x, y))) out.push(u)
    }
    return out
  }
  const SIDES: Side[] = ['s', 'n', 'w', 'e']
  /** an outside door: the side the model named if it faces outside, else the room's most outside side */
  const outsideDoor = (d: OpenDoor | null, flag: 'front' | 'back', avoid?: RawOpening): RawOpening | null => {
    const r = d && find(d.room)
    if (!r) return null
    const sides = [d.side, ...SIDES.filter((s) => s !== d.side)]
      .filter((s) => !(avoid && avoid.room === r.id && avoid.side === s))
      .map((s) => ({ s, free: outsideAlong(r, s) }))
    if (!sides.length) return null
    const pick = sides[0].s === d.side && sides[0].free.length >= 2 ? sides[0] : sides.reduce((best, x) => (x.free.length > best.free.length ? x : best))
    if (!pick.free.length) return null
    const at = pick.free.reduce((s, u) => s + u, 0) / pick.free.length
    return { room: r.id, side: pick.s, to: 'outside', kind: 'door', at, width: doorPx, front: flag === 'front', back: flag === 'back' }
  }
  const openings: RawOpening[] = []
  const front = outsideDoor(open.front, 'front')
  if (front) openings.push(front)
  const back = outsideDoor(open.back, 'back', front ?? undefined)
  if (back) openings.push(back)

  // a door between two named rooms sits on the wall they share: the closest facing sides that overlap
  const seen = new Set<string>()
  for (const [an, bn] of open.doors) {
    const a = find(an)
    const b = find(bn)
    if (!a || !b || a === b || a.level !== b.level) continue
    const key = [a.id, b.id].sort().join('|')
    if (seen.has(key)) continue
    seen.add(key)
    const facing: { side: Side; gap: number; lo: number; hi: number }[] = [
      { side: 'n', gap: Math.abs(a.y0 - b.y1), lo: Math.max(a.x0, b.x0), hi: Math.min(a.x1, b.x1) },
      { side: 's', gap: Math.abs(a.y1 - b.y0), lo: Math.max(a.x0, b.x0), hi: Math.min(a.x1, b.x1) },
      { side: 'w', gap: Math.abs(a.x0 - b.x1), lo: Math.max(a.y0, b.y0), hi: Math.min(a.y1, b.y1) },
      { side: 'e', gap: Math.abs(a.x1 - b.x0), lo: Math.max(a.y0, b.y0), hi: Math.min(a.y1, b.y1) },
    ]
    const wall = facing.filter((f) => f.hi - f.lo > 0.01 * big && f.gap < 0.04 * big).sort((p, q) => p.gap - q.gap)[0]
    if (!wall) continue
    openings.push({ room: a.id, side: wall.side, to: b.id, kind: 'door', at: (wall.lo + wall.hi) / 2, width: Math.min(doorPx, wall.hi - wall.lo), front: false, back: false })
  }

  const levels = [...new Set(rooms.map((r) => r.level))].sort((a, b) => a - b).map((level) => ({ level, name: level ? 'Upstairs' : 'Main floor' }))
  return {
    is_floor_plan: open.is_floor_plan,
    not_a_plan_reason: open.not_a_plan_reason,
    levels,
    rooms,
    openings,
    // readDraft takes the scale from the labels, then the printed area, then its own guess from the drawing
    scale: { px_per_meter: null, source: 'estimated', basis: '' },
    area_text: open.area_text,
    doubts: [],
  }
}

/* ---------- the call ---------- */

export interface ProxyConfig {
  /** the proxy's OpenAI base URL, ending in /v1 */
  url: string
  token: string
  model: string
}

export type ProxyReadResult =
  | { ok: true; read: RawPlanRead; usage: { input: number; output: number }; tries: number; replies: string[] }
  | { ok: false; status: 'unavailable' | 'unreadable' | 'failed'; message: string; tries: number; replies: string[]; detail: string }

type Message = { role: 'user' | 'assistant'; content: string | ({ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } })[] }

interface Reply {
  status: number
  text: string
  usage: { input: number; output: number }
  error: string
}

async function post(cfg: ProxyConfig, messages: Message[], guided: boolean): Promise<Reply> {
  const body: Record<string, unknown> = { model: cfg.model, messages, max_tokens: MAX_TOKENS, temperature: 0 }
  // the proxy hands this schema to Workers AI as guided_json for the Llama models
  if (guided) body.response_format = { type: 'json_schema', json_schema: { name: 'floor_plan', schema: SCHEMA } }
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), TRY_TIMEOUT_MS)
  try {
    const res = await fetch(`${cfg.url.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.token}` },
      body: JSON.stringify(body),
      signal: ctl.signal,
    })
    const raw = await res.text()
    let json: unknown = null
    try {
      json = JSON.parse(raw)
    } catch {
      // a plain-text error body ("Unauthorized")
    }
    if (!res.ok) {
      const msg = isRecord(json) && isRecord(json.error) ? text(json.error.message) : raw.slice(0, 200)
      return { status: res.status, text: '', usage: { input: 0, output: 0 }, error: msg || `HTTP ${res.status}` }
    }
    const choice = isRecord(json) && Array.isArray(json.choices) ? json.choices[0] : null
    const content = isRecord(choice) && isRecord(choice.message) ? choice.message.content : null
    // a runtime that returns JSON mode's answer as an object rather than a string
    const out = typeof content === 'string' ? content : isRecord(content) ? JSON.stringify(content) : ''
    const u = isRecord(json) && isRecord(json.usage) ? json.usage : {}
    return { status: res.status, text: out, usage: { input: numberOf(u.prompt_tokens) || 0, output: numberOf(u.completion_tokens) || 0 }, error: '' }
  } catch (e) {
    const timedOut = e instanceof Error && e.name === 'AbortError'
    return { status: 0, text: '', usage: { input: 0, output: 0 }, error: timedOut ? 'timeout' : 'network' }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * One picture through the proxy: a guided-JSON try, then one repair try without guided JSON (the model sees
 * its own reply and what was wrong with it). Never logs or returns the token.
 */
export async function readViaProxy(cfg: ProxyConfig, image: { data: string; mediaType: string; width: number; height: number }): Promise<ProxyReadResult> {
  const ask: Message = { role: 'user', content: [{ type: 'image_url', image_url: { url: `data:${image.mediaType};base64,${image.data}` } }, { type: 'text', text: PROMPT }] }
  const replies: string[] = []
  const usage = { input: 0, output: 0 }
  let why = ''
  for (let tries = 1; tries <= 2; tries++) {
    const last = replies.at(-1)
    const messages: Message[] = tries === 1 || !last ? [ask] : [ask, { role: 'assistant', content: last.slice(0, 8000) }, { role: 'user', content: repairAsk(why) }]
    const r = await post(cfg, messages, tries === 1)
    usage.input += r.usage.input
    usage.output += r.usage.output
    if (r.status === 401 || r.status === 403) return { ok: false, status: 'unavailable', message: 'The floor plan reader is switched off right now.', tries, replies, detail: `proxy refused the token (${r.status})` }
    if (r.status === 400 && /unknown model/i.test(r.error)) return { ok: false, status: 'unavailable', message: 'The floor plan reader is switched off right now.', tries, replies, detail: `the proxy does not allow ${cfg.model}` }
    if (r.status === 429) return { ok: false, status: 'failed', message: 'The reader is busy; try again in a minute.', tries, replies, detail: 'rate limited' }
    if (r.status !== 200) {
      why = r.error === 'timeout' ? 'timeout' : `HTTP ${r.status}: ${r.error}`
      continue
    }
    replies.push(r.text)
    const parsed = openReadOf(r.text)
    if (!parsed.ok) {
      why = parsed.why
      continue
    }
    if (!parsed.read.is_floor_plan) return { ok: false, status: 'unreadable', message: parsed.read.not_a_plan_reason || 'That does not look like a floor plan.', tries, replies, detail: 'not a floor plan' }
    const read = rawOf(parsed.read, image.width, image.height)
    if (!read.rooms.length) {
      why = 'every room box was outside the picture, outdoors, or too small'
      continue
    }
    return { ok: true, read, usage, tries, replies }
  }
  if (why === 'timeout') return { ok: false, status: 'failed', message: 'Reading took too long; try again, or a clearer picture.', tries: 2, replies, detail: why }
  return { ok: false, status: 'failed', message: 'The reader could not read this picture.', tries: 2, replies, detail: why }
}
