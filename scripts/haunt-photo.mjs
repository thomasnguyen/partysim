#!/usr/bin/env node
/**
 * haunt-photo: turn one of your own house photos into a haunted preview with the codex CLI's
 * built-in image generation tool (edit mode: the photo is the edit target, not a reference).
 *
 *   node scripts/haunt-photo.mjs --in <photo.jpg> --out <preview.png> --look <id> --room <kind>
 *        [--manifest <manifest.json>] [--before <name>] [--dry]
 *
 * --look      pumpkin-patch | graveyard | full-haunt
 * --room      front | back | living | dining | any room kind (front, back or indoor rules; see RECIPES)
 * --manifest  upsert { rooms: { [room]: { before, after: { [look]: file }, meta: { [look]: {...} } } } }
 *             meta[look].items lists the catalog products the prompt asked for: { id, name, retailer, url, price, qty }
 *             File names are stored relative to the manifest's folder. The input photo is copied
 *             beside it as the "before" (default name <room>-before.<ext>) if it is not there yet.
 * --dry       print the prompt and the codex invocation, generate nothing.
 *
 * The prompt is built from src/shop/catalog.ts (the checked products) and the per-room recipes below, which
 * mirror what src/shop/looks.ts places: only real products, in real quantities, where a careful homeowner
 * would put them. --dry prints it with the item list.
 *
 * Needs `codex` on PATH, signed in. Spends one image generation per run. No paths are hardcoded:
 * keep private photos and previews in a gitignored folder (for Partysim: docs/local/previews).
 */
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'

/* ---------------- the catalog: the real products, read from src/shop/catalog.ts ---------------- */

const HERE = dirname(fileURLToPath(import.meta.url))
const CATALOG_TS = resolve(HERE, '../src/shop/catalog.ts')

/**
 * The checked product list, parsed from catalog.ts so prices and links have one home. The CATALOG array is
 * plain object literals (plus the CHECKED constant), so it evaluates as JavaScript once the type is dropped.
 */
export function loadCatalog(file = CATALOG_TS) {
  const src = readFileSync(file, 'utf8')
  // every `const CHECKED… = '<date>'` the rows may name (CHECKED, CHECKED_GAMES, …)
  const dates = [...src.matchAll(/^const (CHECKED\w*) = '([^']+)'/gm)]
  const at = src.indexOf('export const CATALOG')
  const open = src.indexOf('[', src.indexOf('=', at))
  const close = src.indexOf('\n]', open)
  if (at < 0 || open < 0 || close < 0) throw new Error(`could not find CATALOG in ${file}`)
  // oxlint-disable-next-line typescript/no-implied-eval -- evaluates our own catalog.ts array literal on the owner's machine, never user input
  const list = new Function(...dates.map((d) => d[1]), `return ${src.slice(open, close + 2)}`)(...dates.map((d) => d[2]))
  return new Map(list.map((p) => [p.id, p]))
}

/* ---------------- what each look puts where (mirrors src/shop/looks.ts) ---------------- */

/**
 * What each look places, by the catalog's `mapsTo` (looks.ts: pumpkinPatch, graveyard, fullHaunt, and the yard
 * decor catalog.ts's LOOK_DECOR counts for each look). The reaper is the full haunt's set piece. Fog fluid rides
 * with any fog machine. A recipe below that names something outside its look's set fails loudly.
 */
const LOOK_PLACES = {
  'pumpkin-patch': ['prop:candle', 'prop:pumpkin', 'decor:hay', 'decor:stringlights'],
  graveyard: ['prop:ghost', 'yard:fogmachine', 'supply:fogfluid', 'decor:tombstones', 'decor:cobwebs'],
  'full-haunt': [
    'prop:ghost', 'prop:candle', 'prop:pumpkin', 'yard:pathlights', 'yard:fogmachine', 'supply:fogfluid', 'reaper',
    'decor:tombstones', 'decor:stringlights', 'decor:cobwebs', 'decor:hay', 'decor:lanterns', 'decor:firepit',
  ],
}

/**
 * How each product looks in a photo, so the model draws that object and not a generic one. Kept to what the
 * retailer's listing shows; sizes are the listing's.
 */
const LOOKS_LIKE = {
  'jack-o-lanterns': "three orange plastic jack-o'-lanterns with carved faces, lit from inside by a warm LED, small, medium and large (about 8 to 12 in)",
  'led-tapers': 'four cream flameless LED taper candles with a warm flicker, standing in simple candlesticks',
  'flying-ghost': 'one small white fabric ghost, about 2 ft long, hanging from a thin clear line',
  'path-lights': 'eight short black solar stake lights, about 15 in tall, each with a small warm-white glow',
  'string-lights': 'one 48 ft strand of Edison-bulb string lights, 24 warm-white bulbs, in a gentle swag',
  'solar-lanterns': 'four matte-black lanterns, about 10 in tall, each with a warm LED inside',
  tombstones: 'six grey foam tombstones, about 17 in tall, mixed shapes (rounded, cross, rectangular), lightly weathered',
  webbing: 'thin white stretch spider webbing, pulled into a few loose webs, not thick sheets',
  'straw-bale': 'one small rectangular decorative straw bale, about 18 in long',
  'fire-pit': 'one round black steel fire pit bowl, about 32 in across, on short legs, a small wood fire burning',
  reaper: 'one 7 ft animated grim reaper figure in a tattered black hooded robe holding a scythe, with faint glowing eyes',
  'fog-1200': 'one black fog machine about the size of a shoebox, tucked out of sight; what shows is its fog',
  'fog-fluid': '',
}

/** room kinds the photo can be */
const OUTDOOR = new Set(['front', 'back', 'yard', 'garden', 'patio', 'deck', 'porch', 'outside'])
const kindOf = (room) => (room === 'front' || room === 'porch' ? 'front' : OUTDOOR.has(room) ? 'back' : 'indoor')

/**
 * The recipes: per room kind and look, [catalog id, purchases, where it goes]. Quantities are purchases (a
 * set of 3 is one). Placement is what a careful homeowner would do; nothing here names a particular house.
 */
const RECIPES = {
  front: {
    'pumpkin-patch': [
      ['jack-o-lanterns', 1, 'on the front steps or stoop beside the front door, one per step or grouped at the top, never in the walking line'],
      ['straw-bale', 2, 'one on each side of the front door or stoop, against the wall or railing'],
      ['string-lights', 1, 'along the porch or stoop railing, or the edge of the porch roof right above the door, in a neat line'],
    ],
    graveyard: [
      ['tombstones', 1, 'all six on the front lawn or planting strip only, in a loose staggered group; never on the driveway, walkway, steps or porch'],
      ['webbing', 1, 'stretched across the outside corners of the porch or entry and along the porch railing; a few webs, not a blanket, never strung across a walkway or opening'],
      ['flying-ghost', 1, 'hanging inside the porch or entry opening, above head height'],
      ['fog-1200', 1, 'hidden behind a shrub or the steps; only a thin layer of low fog, knee height at most, drifting over the lawn by the tombstones'],
      ['fog-fluid', 1, null],
    ],
    'full-haunt': [
      ['jack-o-lanterns', 1, 'on the front steps or stoop beside the front door, never in the walking line'],
      ['tombstones', 1, 'all six on the front lawn or planting strip only, in a loose staggered group; never on the driveway, walkway, steps or porch'],
      ['webbing', 1, 'stretched across the outside corners of the porch or entry and along the porch railing; a few webs, not a blanket, never strung across a walkway or opening'],
      ['flying-ghost', 1, 'hanging inside the porch or entry opening, above head height'],
      ['path-lights', 1, 'all eight in an evenly spaced line along one edge of the driveway or the walkway to the door, staked in the ground beside the concrete'],
      ['solar-lanterns', 1, 'two on the stoop or steps and two on the low wall or railing, standing on flat surfaces'],
      ['reaper', 1, 'standing on the lawn or a planting bed beside a gate or the side fence, outdoors, facing the street; never on the driveway, walkway, steps or porch, and never in front of a door or gate opening'],
      ['fog-1200', 1, 'hidden behind a shrub or the steps; only a thin layer of low fog, knee height at most, drifting over the lawn by the tombstones'],
      ['fog-fluid', 1, null],
    ],
  },
  back: {
    'pumpkin-patch': [
      ['string-lights', 1, 'swagged along the front edge of the patio cover or pergola, clipped under it; if there is none, along the top of the fence'],
      ['jack-o-lanterns', 1, 'grouped on the edge of the deck or patio near the back door, not on a walking line'],
      ['straw-bale', 2, 'against the house wall or fence by the patio, out of the way'],
    ],
    graveyard: [
      ['webbing', 1, 'stretched on the fence and gate and in the corners of the patio cover posts; a few webs, not a blanket, never strung across a walkway or opening'],
      ['flying-ghost', 1, 'hanging from the patio cover beam, above head height'],
      ['fog-1200', 1, 'hidden by the fence or a planter; only a thin layer of low fog, knee height at most, over the deck or lawn'],
      ['fog-fluid', 1, null],
    ],
    'full-haunt': [
      ['string-lights', 1, 'swagged along the front edge of the patio cover or pergola, clipped under it; if there is none, along the top of the fence'],
      ['webbing', 1, 'stretched on the fence and gate and in the corners of the patio cover posts; a few webs, not a blanket, never strung across a walkway or opening'],
      ['flying-ghost', 1, 'hanging from the patio cover beam, above head height'],
      ['jack-o-lanterns', 1, 'grouped on the edge of the deck or patio near the back door, not on a walking line'],
      ['solar-lanterns', 1, 'spaced along the outer edge of the deck or patio slab'],
      ['path-lights', 1, 'all eight in an evenly spaced line along the side of the walk from the side gate, staked in the ground or a planter'],
      ['reaper', 1, 'standing on the lawn or ground beside the side gate, against the fence, outdoors; never on the deck, patio or walkway, and never in front of a door or gate opening'],
      ['fire-pit', 1, 'on open concrete or paving well away from the patio cover, the house and the fence'],
      ['fog-1200', 1, 'hidden by the fence or a planter; only a thin layer of low fog, knee height at most, over the deck or lawn'],
      ['fog-fluid', 1, null],
    ],
  },
  indoor: {
    'pumpkin-patch': [
      ['led-tapers', 1, 'on the mantel, sideboard or dining table, in their candlesticks'],
      ['jack-o-lanterns', 1, 'on the hearth, a side table or a counter, grouped together'],
    ],
    graveyard: [
      ['webbing', 1, 'in one upper corner of the room only, small'],
      ['flying-ghost', 1, 'hanging inside a doorway opening, from the top of the frame, above head height'],
    ],
    'full-haunt': [
      ['led-tapers', 1, 'on the mantel, sideboard or dining table, in their candlesticks'],
      ['jack-o-lanterns', 1, 'on the hearth, a side table or a counter, grouped together, not on the floor in a walking path'],
      ['webbing', 1, 'in one upper corner of the room only, small'],
      ['flying-ghost', 1, 'hanging inside a doorway opening, from the top of the frame, above head height'],
    ],
  },
}

/** room-specific overrides for the indoor kinds we know */
const ROOM_RECIPES = {
  living: {
    'full-haunt': [
      ['led-tapers', 2, 'four on the fireplace mantel and four on the coffee table, in their candlesticks'],
      ['jack-o-lanterns', 1, 'grouped on the fireplace hearth, beside the firebox, not in front of it'],
      ['webbing', 1, 'in one upper corner of the room only, small'],
      ['flying-ghost', 1, 'hanging just inside the front doorway, from the top of the door frame, above head height'],
    ],
  },
  dining: {
    'full-haunt': [
      ['led-tapers', 1, 'all four down the middle of the dining table, in their candlesticks, around the existing centrepiece'],
      ['jack-o-lanterns', 1, 'grouped on the kitchen counter or the end of the table, not on the floor'],
      ['webbing', 1, 'in one upper corner of the room only, small'],
      ['flying-ghost', 1, 'hanging inside the doorway to the kitchen, from the top of the opening, above head height'],
    ],
  },
}

const RULES = {
  indoor:
    'Indoor rules: candles, a few small pumpkins, webbing in one corner, a hanging ghost only in a doorway. Nothing on the floor that blocks walking. No tombstones, no reaper, no skeletons, no fog or haze, no extra candles or lanterns beyond the list.',
  front:
    'Front rules: decor goes on the front steps or stoop, the porch railing, the lawn or planting strip, and along the walkway or driveway edge. The front door, walkway and driveway stay clear. Nothing on the roof. Tombstones only on the lawn.',
  back:
    'Back rules: decor goes on the patio cover, the fence and gate, and the deck or patio edges. Furniture stays where it is; doors and walkways stay clear. No tombstones in the back.',
}

const MAPS_OK = (look, p) => LOOK_PLACES[look]?.includes(p.mapsTo)

/** the decor list for a photo: real products, how many, where. Throws on an unknown look or product. */
export function itemsFor(look, room, catalog = loadCatalog()) {
  const recipe = ROOM_RECIPES[room]?.[look] ?? RECIPES[kindOf(room)]?.[look]
  if (!recipe) throw new Error(`unknown look "${look}" (${Object.keys(LOOK_PLACES).join(', ')})`)
  return recipe.map(([id, qty, where]) => {
    const p = catalog.get(id)
    if (!p) throw new Error(`recipe names "${id}", which is not in catalog.ts`)
    if (!MAPS_OK(look, p)) throw new Error(`"${id}" (${p.mapsTo}) is not something the ${look} look places`)
    return { id, name: p.name, retailer: p.retailer, url: p.url, price: p.price, qty, where, checked: p.checked }
  })
}

const LIGHT = {
  'full-haunt': 'This is the full-haunt look: dusk at the latest (sky still deep blue, never black night, no moon) so the listed lights glow.',
  other: 'This look keeps the light exactly as photographed.',
}

export function buildPrompt(look, room, items = itemsFor(look, room)) {
  const kind = kindOf(room)
  const lines = items
    .filter((i) => i.where)
    .map((i) => `- ${i.qty} × ${i.name}, ${i.retailer}: ${LOOKS_LIKE[i.id] ?? i.name}${i.qty > 1 ? ` (${i.qty} of them)` : ''}. Where: ${i.where}.`)
  const refs = items.filter((i) => i.where).map((i) => `- ${i.name}, ${i.retailer}: ${i.url}`)
  const what = kind === 'indoor' ? `an interior photo (${room} room)` : `an exterior photo (the ${room} of the house)`
  return [
    'Edit the attached photo with your image generation tool in edit mode. The attached photo is the edit target, not a style reference: the output must be the same photograph with a few store-bought Halloween decorations added.',
    `This is ${what}. Add exactly these products:`,
    ...lines,
    'Only these items, in these quantities, placed where a careful homeowner would put them. Everything else in the photo stays exactly as it is: same furniture, same walls, same windows and doors, same camera.',
    'Count matters: exactly the number of each product listed, no more, no extras. Every railing, balustrade, step, wall, fence, plant and sign stays exactly where and as it is: nothing removed, nothing moved.',
    RULES[kind],
    "Keep the photo's time of day, at most dusk for the full-haunt look.",
    look === 'full-haunt' ? LIGHT['full-haunt'] : LIGHT.other,
    'Photoreal, no people, no text. Every product true to its real size.',
    'Product pages for reference (you may read them if it helps you draw the real object):',
    ...refs,
    'Generate exactly one image. Do not run shell commands or write files.',
    'After the image is generated, reply with exactly one line: MODEL=<the exact name of the image model your image tool used, or unknown if it is not exposed to you>.',
  ].join('\n')
}

function args(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) continue
    const k = a.slice(2)
    const v = argv[i + 1]
    if (v === undefined || v.startsWith('--')) out[k] = true
    else {
      out[k] = v
      i++
    }
  }
  return out
}

function listPngs(root) {
  const found = []
  if (!existsSync(root)) return found
  for (const d of readdirSync(root)) {
    const dir = join(root, d)
    try {
      if (!statSync(dir).isDirectory()) continue
      for (const f of readdirSync(dir)) if (f.endsWith('.png')) found.push(join(dir, f))
    } catch {
      /* skip unreadable entries */
    }
  }
  return found
}

function runCodex(input, prompt, work) {
  const last = join(work, 'last.txt')
  const argv = ['exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', '--json', '-C', work, '-i', input, '-o', last, prompt]
  return new Promise((ok, fail) => {
    const child = spawn('codex', argv, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (b) => (stdout += b))
    child.stderr.on('data', (b) => (stderr += b))
    child.on('error', fail)
    child.on('close', (code) => {
      const lastMsg = existsSync(last) ? readFileSync(last, 'utf8') : ''
      ok({ code, stdout, stderr, lastMsg })
    })
  })
}

/** Find the generated image in codex's JSONL events: an image_gen item with an id and a thread id. */
function fromEvents(jsonl) {
  let thread = null
  let item = null
  let revised = null
  let model = null
  for (const line of jsonl.split('\n')) {
    if (!line.trim().startsWith('{')) continue
    let o
    try {
      o = JSON.parse(line)
    } catch {
      continue
    }
    const s = JSON.stringify(o)
    thread ??= o.thread_id ?? o.payload?.thread_id ?? null
    const m = s.match(/"model"\s*:\s*"(gpt-image[^"]*)"/)
    if (m) model = m[1]
    const it = o.item ?? o.payload?.item ?? o.msg?.item
    if (it && /image_gen/i.test(`${it.type ?? ''} ${it.kind ?? ''}`)) {
      item = it.id ?? item
      revised = it.revisedPrompt ?? it.revised_prompt ?? revised
      if (it.path) item = { path: it.path }
    }
  }
  return { thread, item, revised, model }
}

/**
 * Read the C2PA provenance OpenAI embeds in every generated PNG: the claim generator's softwareAgent
 * carries a CBOR map { name: "ChatGPT", version: "gpt-image..." }. That version is the most exact
 * model name the built-in tool exposes, so it is what we record.
 */
export function c2paAgent(file) {
  const b = readFileSync(file)
  const text = (at) => {
    const h = b[at]
    if (h >= 0x60 && h <= 0x77) return [b.toString('latin1', at + 1, at + 1 + (h - 0x60)), at + 1 + (h - 0x60)]
    if (h === 0x78) return [b.toString('latin1', at + 2, at + 2 + b[at + 1]), at + 2 + b[at + 1]]
    return [null, at]
  }
  const key = Buffer.from('dname', 'latin1')
  for (let i = b.indexOf(key); i >= 0; i = b.indexOf(key, i + 1)) {
    const [name, next] = text(i + key.length)
    if (!name || b.toString('latin1', next, next + 8) !== 'gversion') continue
    const [version] = text(next + 8)
    if (version && /image|gpt|dall/i.test(version)) return { name, version }
  }
  return null
}

async function main() {
  const a = args(process.argv.slice(2))
  if (!a.in || !a.out || !a.look || !a.room) {
    console.error('usage: haunt-photo --in <photo> --out <png> --look <pumpkin-patch|graveyard|full-haunt> --room <kind> [--manifest <json>] [--dry]')
    process.exit(2)
  }
  const input = resolve(a.in)
  const out = resolve(a.out)
  if (!existsSync(input)) throw new Error(`no such photo: ${input}`)
  const items = itemsFor(a.look, a.room)
  const prompt = buildPrompt(a.look, a.room, items)
  const listed = items.map(({ id, name, retailer, url, price, qty }) => ({ id, name, retailer, url, price, qty }))
  if (a.dry) {
    console.log(prompt)
    console.log(`\n${listed.length} items, about $${Math.round(listed.reduce((t, i) => t + i.price * i.qty, 0))}`)
    return
  }

  const genRoot = join(process.env.CODEX_HOME ?? join(homedir(), '.codex'), 'generated_images')
  const before = new Set(listPngs(genRoot))
  const work = mkdtempSync(join(tmpdir(), 'haunt-photo-'))
  const started = Date.now()
  const res = await runCodex(input, prompt, work)
  writeFileSync(join(work, 'events.jsonl'), res.stdout)

  const ev = fromEvents(res.stdout)
  let src = null
  if (ev.item && typeof ev.item === 'object' && ev.item.path) src = ev.item.path
  else if (ev.item && ev.thread) src = join(genRoot, ev.thread, `${ev.item}.png`)
  if (!src || !existsSync(src)) {
    const fresh = listPngs(genRoot)
      .filter((p) => !before.has(p) && statSync(p).mtimeMs >= started - 1000)
      .sort((x, y) => statSync(y).mtimeMs - statSync(x).mtimeMs)
    src = fresh[0] ?? null
  }
  if (!src) {
    console.error(`codex produced no image (exit ${res.code}). Events kept in ${work}`)
    console.error(res.lastMsg || res.stderr.slice(-2000))
    process.exit(1)
  }

  const reported = res.lastMsg.match(/MODEL=\s*([^\s]+)/)?.[1] ?? 'unknown'
  const agent = c2paAgent(src)
  const model = ev.model ?? agent?.version ?? `unknown (self-reported: ${reported})`
  mkdirSync(dirname(out), { recursive: true })
  copyFileSync(src, out)
  const generatedAt = new Date().toISOString()
  const record = { out, source: src, look: a.look, room: a.room, model, via: `codex exec built-in image_gen${agent ? `; C2PA softwareAgent ${agent.name} / ${agent.version}` : ''}; model self-report: ${reported}`, mode: 'edit of attached photo', generatedAt, revisedPrompt: ev.revised, events: join(work, 'events.jsonl'), items: listed }

  if (a.manifest) {
    const mf = resolve(a.manifest)
    const base = dirname(mf)
    const m = existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8')) : { rooms: {} }
    m.rooms ??= {}
    const r = (m.rooms[a.room] ??= { before: null, after: {}, meta: {} })
    r.after ??= {}
    r.meta ??= {}
    const beforeName = typeof a.before === 'string' ? a.before : `${a.room}-before${extname(input).toLowerCase()}`
    if (!existsSync(join(base, beforeName))) copyFileSync(input, join(base, beforeName))
    r.before = beforeName
    r.after[a.look] = relative(base, out)
    r.meta[a.look] = { model, via: record.via, mode: record.mode, generatedAt, from: basename(input), items: listed }
    m.updatedAt = generatedAt
    writeFileSync(mf, JSON.stringify(m, null, 2) + '\n')
  }
  console.log(JSON.stringify(record, null, 2))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e.message ?? e)
    process.exit(1)
  })
}
