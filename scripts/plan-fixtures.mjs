// Listing-style floor plan pictures of fictional houses, with their ground truth, for the plan reader.
//   node scripts/plan-fixtures.mjs [outDir]
// Draws the two bundled samples (src/layout/samples.ts) plus one invented eight-room ranch, each as a clean
// listing plan (black walls, door swings, room names, feet-inch sizes) and a messy one (furniture, rotated and
// metric labels, JPEG, one drawn upside down so the front door is at the top). Writes <id>.png|jpg and
// <id>.truth.json (the HousePlan in metres, and every room in image pixels) to outDir, default
// docs/local/evidence/plan-reader/fixtures. The clean longhouse is also src/assets/plans/sample-floorplan.png.
// Everything here is invented; never point this at a real house.
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = resolve(process.argv[2] ?? resolve(root, 'docs/local/evidence/plan-reader/fixtures'))
mkdirSync(outDir, { recursive: true })

const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { layouts } = await vite.ssrLoadModule('/src/layout/samples.ts')
const { planFromLayout, compilePlan } = await vite.ssrLoadModule('/src/editor/compile.ts')
const { HALF } = await vite.ssrLoadModule('/src/editor/geom.ts')

/** an invented ranch: uneven grid, T-junctions, a garage and a hall (wall centre lines, metres) */
const R = (id, name, kind, x, y, w, d) => ({ id, name, kind, level: 0, x, y, w, d, confidence: 'confirmed' })
const ranch = {
  version: 1,
  id: 'ranch',
  name: 'Fictional ranch',
  levels: [{ level: 0, name: 'Ground floor' }],
  rooms: [
    R('bed1', 'Bedroom', 'bedroom', 0, 0, 4, 4),
    R('bath', 'Bath', 'bath', 4, 0, 2.5, 4),
    R('bed2', 'Bedroom 2', 'bedroom', 6.5, 0, 3.5, 4),
    R('kitchen', 'Kitchen / Dining', 'kitchen', 10, 0, 6, 5.6),
    R('hall', 'Hall', 'hall', 0, 4, 10, 1.6),
    R('garage', 'Garage', 'garage', 0, 5.6, 5, 4.4),
    R('entry', 'Entry', 'entry', 5, 5.6, 2.5, 4.4),
    R('living', 'Living room', 'living', 7.5, 5.6, 8.5, 4.4),
  ],
  openings: [
    { id: 'o1', kind: 'door', room: 'entry', side: 's', to: 'outside', t: 0.5, width: 1, front: true },
    { id: 'o2', kind: 'door', room: 'kitchen', side: 'n', to: 'outside', t: 0.7, width: 0.9, back: true },
    { id: 'o3', kind: 'door', room: 'bed1', side: 's', to: 'hall', t: 0.75, width: 0.8 },
    { id: 'o4', kind: 'door', room: 'bath', side: 's', to: 'hall', t: 0.5, width: 0.8 },
    { id: 'o5', kind: 'door', room: 'bed2', side: 's', to: 'hall', t: 0.4, width: 0.8 },
    { id: 'o6', kind: 'door', room: 'hall', side: 'e', to: 'kitchen', t: 0.5, width: 0.9 },
    { id: 'o7', kind: 'door', room: 'hall', side: 's', to: 'entry', t: 0.62, width: 0.9 },
    { id: 'o8', kind: 'arch', room: 'entry', side: 'e', to: 'living', t: 0.45, width: 1.4 },
    { id: 'o9', kind: 'door', room: 'garage', side: 'n', to: 'hall', t: 0.7, width: 0.9 },
    { id: 'o10', kind: 'arch', room: 'living', side: 'n', to: 'kitchen', t: 0.62, width: 2.4 },
    { id: 'w1', kind: 'window', room: 'bed1', side: 'n', to: 'outside', t: 0.5, width: 1.2 },
    { id: 'w2', kind: 'window', room: 'bed2', side: 'n', to: 'outside', t: 0.5, width: 1.2 },
    { id: 'w3', kind: 'window', room: 'living', side: 's', to: 'outside', t: 0.6, width: 2 },
    { id: 'w4', kind: 'window', room: 'kitchen', side: 'e', to: 'outside', t: 0.4, width: 1.2 },
    { id: 'w5', kind: 'window', room: 'bed1', side: 'w', to: 'outside', t: 0.5, width: 1.2 },
  ],
  features: [],
  site: { west: 3.5, east: 3.5, back: 6.5, front: 5.5, confidence: 'confirmed' },
  scale: { basis: 'Fictional, drawn to scale', confidence: 'confirmed' },
  assumptions: [],
  corrections: [],
}

/** the ranch without its garage: an L-shaped footprint, the hall's south wall half outside */
const ell = {
  ...ranch,
  id: 'ell',
  name: 'Fictional L-shaped house',
  rooms: ranch.rooms.filter((r) => r.id !== 'garage'),
  openings: [...ranch.openings.filter((o) => o.room !== 'garage'), { id: 'w6', kind: 'window', room: 'hall', side: 's', to: 'outside', t: 0.2, width: 1.2 }],
}

const plans = [planFromLayout(layouts.find((l) => l.id === 'cottage')), planFromLayout(layouts.find((l) => l.id === 'longhouse')), ranch, ell]
for (const p of plans) {
  const fatal = compilePlan(p).problems.filter((q) => q.fatal)
  if (fatal.length) throw new Error(`${p.id} does not compile: ${fatal.map((q) => q.message).join('; ')}`)
}

/* ---------- drawing ---------- */

const ftIn = (m) => {
  let inches = Math.round(m / 0.0254)
  const ft = Math.floor(inches / 12)
  inches -= ft * 12
  return `${ft}' ${inches}"`
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** furniture symbols, thin lines, inside a room's interior rectangle (px) */
function furniture(kind, x, y, w, h, s) {
  const L = []
  const line = 'fill="none" stroke="#333" stroke-width="1.4"'
  const cx = x + w / 2
  const cy = y + h / 2
  switch (kind) {
    case 'bedroom': {
      const bw = Math.min(1.6 * s, w * 0.6)
      const bh = Math.min(2.0 * s, h * 0.7)
      L.push(`<rect x="${cx - bw / 2}" y="${y + 0.15 * s}" width="${bw}" height="${bh}" ${line}/>`)
      L.push(`<rect x="${cx - bw / 2 + 4}" y="${y + 0.25 * s}" width="${bw / 2 - 8}" height="${0.35 * s}" rx="4" ${line}/>`)
      L.push(`<rect x="${cx + 4}" y="${y + 0.25 * s}" width="${bw / 2 - 8}" height="${0.35 * s}" rx="4" ${line}/>`)
      L.push(`<line x1="${cx - bw / 2}" y1="${y + 0.8 * s}" x2="${cx + bw / 2}" y2="${y + 0.8 * s}" stroke="#333" stroke-width="1"/>`)
      break
    }
    case 'living':
    case 'family': {
      const sw = Math.min(2.4 * s, w * 0.6)
      L.push(`<path d="M${cx - sw / 2} ${y + h - 0.2 * s} v${-0.9 * s} h${0.25 * s} v${0.6 * s} h${sw - 0.5 * s} v${-0.6 * s} h${0.25 * s} v${0.9 * s} z" ${line}/>`)
      L.push(`<rect x="${cx - 0.5 * s}" y="${y + h - 2.0 * s}" width="${1.0 * s}" height="${0.55 * s}" ${line}/>`)
      L.push(`<rect x="${x + 0.15 * s}" y="${y + 0.2 * s}" width="${0.5 * s}" height="${0.5 * s}" ${line}/>`)
      break
    }
    case 'kitchen': {
      L.push(`<path d="M${x} ${y + 0.6 * s} h${w * 0.7} M${x + 0.6 * s} ${y} v${h * 0.6}" stroke="#333" stroke-width="1.4"/>`)
      L.push(`<rect x="${x + w * 0.35}" y="${y + 0.1 * s}" width="${0.6 * s}" height="${0.4 * s}" rx="6" ${line}/>`)
      L.push(`<circle cx="${x + w * 0.6}" cy="${y + h * 0.62}" r="${0.55 * s}" ${line}/>`)
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2
        L.push(`<rect x="${x + w * 0.6 + Math.cos(a) * 0.8 * s - 0.18 * s}" y="${y + h * 0.62 + Math.sin(a) * 0.8 * s - 0.18 * s}" width="${0.36 * s}" height="${0.36 * s}" ${line}/>`)
      }
      L.push(`<text x="${x + 0.12 * s}" y="${y + h * 0.55}" font-size="10" fill="#333">REF</text>`)
      break
    }
    case 'dining': {
      L.push(`<rect x="${cx - 0.9 * s}" y="${cy - 0.5 * s}" width="${1.8 * s}" height="${1.0 * s}" ${line}/>`)
      for (const dx of [-0.5, 0.5]) for (const dy of [-0.75, 0.75]) L.push(`<rect x="${cx + dx * s - 0.2 * s}" y="${cy + dy * s - 0.2 * s}" width="${0.4 * s}" height="${0.4 * s}" ${line}/>`)
      break
    }
    case 'bath': {
      L.push(`<rect x="${x + 0.1 * s}" y="${y + 0.1 * s}" width="${Math.min(1.7 * s, w - 0.2 * s)}" height="${0.75 * s}" rx="10" ${line}/>`)
      L.push(`<ellipse cx="${x + w - 0.45 * s}" cy="${y + h - 0.45 * s}" rx="${0.2 * s}" ry="${0.28 * s}" ${line}/>`)
      L.push(`<rect x="${x + w - 0.95 * s}" y="${y + h * 0.45}" width="${0.8 * s}" height="${0.45 * s}" ${line}/>`)
      break
    }
    case 'study': {
      L.push(`<rect x="${x + 0.1 * s}" y="${y + 0.1 * s}" width="${1.4 * s}" height="${0.65 * s}" ${line}/>`)
      L.push(`<circle cx="${x + 0.8 * s}" cy="${y + 1.1 * s}" r="${0.25 * s}" ${line}/>`)
      break
    }
    case 'garage': {
      L.push(`<rect x="${cx - 0.9 * s}" y="${cy - 2.0 * s}" width="${1.8 * s}" height="${4.0 * s}" rx="18" stroke="#888" stroke-dasharray="6 4" fill="none" stroke-width="1.2"/>`)
      L.push(`<text x="${x + 0.15 * s}" y="${y + 0.4 * s}" font-size="10" fill="#333">W/D</text>`)
      break
    }
    default:
      break
  }
  return L.join('')
}

/**
 * One fixture: the plan's compiled walls drawn listing-style. `flip` draws the house turned 180 degrees with
 * upright text (the front door ends up at the top, as on plans drawn from the back garden).
 */
function draw(plan, { scale, style, flip, labels = true }) {
  const { layout } = compilePlan(plan)
  const margin = 110
  const W = Math.round(layout.width * scale + margin * 2)
  const H = Math.round(layout.depth * scale + margin * 2 + 60)
  const fx = (x) => (flip ? layout.width - x : x)
  const fy = (y) => (flip ? layout.depth - y : y)
  const px = (x) => margin + fx(x) * scale
  const py = (y) => margin + 40 + fy(y) * scale
  const messy = style === 'messy'
  const out = []
  out.push(`<rect width="${W}" height="${H}" fill="${messy ? '#fbfaf6' : '#fff'}"/>`)
  const ground = layout.rooms.filter((r) => (r.level ?? 0) === 0)
  if (messy) for (const r of ground) out.push(`<rect x="${Math.min(px(r.x), px(r.x + r.w))}" y="${Math.min(py(r.y), py(r.y + r.d))}" width="${r.w * scale}" height="${r.d * scale}" fill="${r.kind === 'garage' ? '#eeeeee' : r.kind === 'bath' || r.kind === 'kitchen' ? '#f1f1ee' : 'none'}"/>`)
  if (messy) for (const r of ground) out.push(furniture(r.kind, Math.min(px(r.x), px(r.x + r.w)), Math.min(py(r.y), py(r.y + r.d)), r.w * scale, r.d * scale, scale))

  // walls with their openings cut out; door leaves and swings into the room
  const walls = layout.walls.filter((w) => (w.level ?? 0) === 0)
  for (const w of walls) {
    const t = (w.exterior ? 0.28 : 0.13) * scale
    const len = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1])
    const ux = (w.to[0] - w.from[0]) / len
    const uy = (w.to[1] - w.from[1]) / len
    const at = (u) => [px(w.from[0] + ux * u), py(w.from[1] + uy * u)]
    const cuts = (w.openings ?? []).map((o) => [o.at - o.width / 2, o.at + o.width / 2, o]).sort((a, b) => a[0] - b[0])
    let u = 0
    const pieces = []
    for (const [a, b] of cuts) {
      pieces.push([u, a])
      u = b
    }
    pieces.push([u, len])
    for (const [a, b] of pieces) {
      if (b - a < 1e-3) continue
      const [x1, y1] = at(a)
      const [x2, y2] = at(b)
      out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#111" stroke-width="${t}" stroke-linecap="butt"/>`)
    }
    for (const [a, b, o] of cuts) {
      const [x1, y1] = at(a)
      const [x2, y2] = at(b)
      if (o.kind === 'window') {
        // three thin lines across the gap, the listing window symbol
        const nx = -(y2 - y1) / Math.hypot(x2 - x1, y2 - y1)
        const ny = (x2 - x1) / Math.hypot(x2 - x1, y2 - y1)
        for (const k of [-0.5, 0, 0.5]) out.push(`<line x1="${x1 + nx * t * k}" y1="${y1 + ny * t * k}" x2="${x2 + nx * t * k}" y2="${y2 + ny * t * k}" stroke="#111" stroke-width="1.2"/>`)
        continue
      }
      if (o.kind === 'arch') continue
      // door: hinge at the a end, leaf perpendicular toward the house centre for exterior doors
      const cx = px(layout.width / 2)
      const cy = py(layout.depth / 2)
      const len2 = Math.hypot(x2 - x1, y2 - y1)
      let nx = -(y2 - y1) / len2
      let ny = (x2 - x1) / len2
      const mx = (x1 + x2) / 2
      const my = (y1 + y2) / 2
      if ((cx - mx) * nx + (cy - my) * ny < 0 && w.exterior) {
        nx = -nx
        ny = -ny
      }
      const lx = x1 + nx * len2
      const ly = y1 + ny * len2
      const sweep = (x2 - x1) * ny - (y2 - y1) * nx > 0 ? 0 : 1
      out.push(`<line x1="${x1}" y1="${y1}" x2="${lx}" y2="${ly}" stroke="#111" stroke-width="2"/>`)
      out.push(`<path d="M${lx} ${ly} A${len2} ${len2} 0 0 ${sweep} ${x2} ${y2}" fill="none" stroke="#111" stroke-width="1" ${messy ? 'stroke-dasharray="4 3"' : ''}/>`)
    }
  }

  // labels: name and interior size
  for (const r of ground) {
    // a long hall's label sits off-centre, clear of the wall stubs that meet it
    const cx = px(r.x) + (px(r.x + r.w) - px(r.x)) * (r.kind === 'hall' && r.w > r.d * 3 ? 0.3 : 0.5)
    const cy = (py(r.y) + py(r.y + r.d)) / 2
    const narrow = r.w < 2.6 && r.d > r.w
    const metric = messy && (r.kind === 'bath' || r.kind === 'study' || r.kind === 'hall')
    // a listing's size is wall face to wall face of the walls as drawn (thick outside, thin inside)
    const cw = r.w + 0.28 // wall centre to centre
    const cd = r.d + 0.28
    const half = (onEdge) => (onEdge ? 0.28 : 0.13) / 2
    const lw = cw - half(r.x < 0.3) - half(r.x + r.w > layout.width - 0.3)
    const ld = cd - half(r.y < 0.3) - half(r.y + r.d > layout.depth - 0.3)
    const dims = metric ? `${lw.toFixed(2)} x ${ld.toFixed(2)} m` : messy && r.kind === 'bedroom' ? `${ftIn(ld)} x ${ftIn(lw)}` : `${ftIn(lw)} x ${ftIn(ld)}`
    const rot = messy && narrow ? ` transform="rotate(-90 ${cx} ${cy})"` : ''
    const big = messy ? 15 : 17
    const anchorY = messy && (r.kind === 'living' || r.kind === 'kitchen' || r.kind === 'bedroom') ? cy - r.d * scale * 0.12 : cy
    out.push(`<g${rot} font-family="Helvetica, Arial, sans-serif" text-anchor="middle" fill="#111">`)
    out.push(`<text x="${cx}" y="${anchorY - 4}" font-size="${big}" font-weight="700" letter-spacing="0.5">${esc(r.name.toUpperCase())}</text>`)
    if (labels) out.push(`<text x="${cx}" y="${anchorY + 15}" font-size="${messy ? 12 : 14}">${esc(dims)}</text>`)
    out.push(`</g>`)
  }

  // title block, the way listing plans carry one
  const area = ground.reduce((s, r) => s + r.w * r.d, 0)
  out.push(`<text x="${margin}" y="${margin - 30}" font-family="Helvetica, Arial, sans-serif" font-size="20" font-weight="700" fill="#111">GROUND FLOOR</text>`)
  out.push(`<text x="${margin}" y="${margin - 8}" font-family="Helvetica, Arial, sans-serif" font-size="13" fill="#444">Approx. ${Math.round(area)} sq. metres (${Math.round(area / 0.0929)} sq. feet)</text>`)
  out.push(`<text x="${W / 2}" y="${H - 22}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11" fill="#666">For illustration only. Measurements are approximate. Fictional house.</text>`)
  if (messy) {
    const nx = W - margin + 40
    const ny = margin - 40
    const up = flip ? 180 : 0
    out.push(`<g transform="rotate(${up} ${nx} ${ny + 20})"><path d="M${nx} ${ny} l10 30 l-10 -8 l-10 8 z" fill="#111"/><text x="${nx}" y="${ny - 4}" text-anchor="middle" font-size="13" font-family="Helvetica" transform="rotate(${-up} ${nx} ${ny - 8})">N</text></g>`)
  }

  // ground truth in image pixels: each plan room's wall-centre rectangle
  const { ox, oy } = planOffsetOf(plan)
  const roomsPx = plan.rooms
    .filter((r) => r.level === 0)
    .map((r) => {
      const xs = [px(r.x + ox), px(r.x + r.w + ox)]
      const ys = [py(r.y + oy), py(r.y + r.d + oy)]
      return { id: r.id, name: r.name, kind: r.kind, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
    })
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out.join('')}</svg>`
  return { svg, W, H, roomsPx, ppm: scale }
}

function planOffsetOf(plan) {
  const g = plan.rooms.filter((r) => r.level === 0)
  return { ox: HALF - Math.min(...g.map((r) => r.x)), oy: HALF - Math.min(...g.map((r) => r.y)) }
}

const fixtures = [
  { plan: plans[0], id: 'cottage-clean', scale: 90, style: 'clean' },
  { plan: plans[1], id: 'longhouse-clean', scale: 72, style: 'clean' },
  { plan: plans[2], id: 'ranch-clean', scale: 66, style: 'clean' },
  { plan: plans[0], id: 'cottage-messy', scale: 84, style: 'messy' },
  { plan: plans[1], id: 'longhouse-messy-flipped', scale: 70, style: 'messy', flip: true },
  { plan: plans[2], id: 'ranch-messy', scale: 64, style: 'messy' },
  // harder: a small picture with no room sizes (only the total area), and an L-shaped footprint
  { plan: plans[2], id: 'ranch-small-nolabels', scale: 36, style: 'messy', labels: false },
  { plan: plans[3], id: 'ell-messy', scale: 60, style: 'messy' },
]

const browser = await chromium.launch({ channel: 'chrome', headless: true })
for (const f of fixtures) {
  const d = draw(f.plan, f)
  const page = await browser.newPage({ viewport: { width: d.W, height: d.H }, deviceScaleFactor: 1 })
  await page.setContent(`<html><body style="margin:0">${d.svg}</body></html>`)
  const ext = f.style === 'messy' ? 'jpg' : 'png'
  const file = resolve(outDir, `${f.id}.${ext}`)
  await page.screenshot({ path: file, type: ext === 'jpg' ? 'jpeg' : 'png', ...(ext === 'jpg' ? { quality: 72 } : {}), clip: { x: 0, y: 0, width: d.W, height: d.H } })
  await page.close()
  writeFileSync(
    resolve(outDir, `${f.id}.truth.json`),
    JSON.stringify({ id: f.id, file: `${f.id}.${ext}`, widthPx: d.W, heightPx: d.H, ppm: d.ppm, flipped: !!f.flip, roomsPx: d.roomsPx, plan: f.plan }, null, 1),
  )
  console.log(`${f.id}: ${d.W}x${d.H}, ${d.roomsPx.length} rooms`)
}
await browser.close()
await vite.close()

const sample = resolve(root, 'src/assets/plans/sample-floorplan.png')
mkdirSync(dirname(sample), { recursive: true })
copyFileSync(resolve(outDir, 'longhouse-clean.png'), sample)
console.log('sample ->', sample)
