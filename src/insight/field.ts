// The crowd-flow accumulator: where guests have been, over the sim's own walk grid.
// One module-level field, fed O(guests) per frame from Heatmap.tsx; the heatmap texture and the insight sentence
// both read it. Pure TypeScript, no three.js; no allocations per frame (arrays are sized once per world/grid).
// Each lens (lenses.ts) that guests feed gets its own array, filled in the same pass; the insight reads only Flow's.
import { S, STEP_DT, type SimGrid, type World } from '../sim/types'
import { SPEAKER_LOUD } from '../sim/tuning'
import { LENSES, type Lens } from './lenses'

/** the decayed "recent flow" window, sim seconds (= party minutes): what "around 10 pm" means */
export const RECENT_TAU = 20
/** a guest trying to walk who covers less than this (m/s) is held up */
const STUCK_SPEED = 0.3
/** held up this long in one go (sim seconds = party minutes) and a guest counts as stuck where it happens */
const STUCK_MIN = 1
/** guest ids fit three 32-bit words per cell, room for 80 guests and late arrivals (a later id shares a bit) */
const ID_WORDS = 3
const ID_BITS = ID_WORDS * 32
/** log scale knee for the picture, guest-seconds per cell */
export const LOG_K = 0.6
/** the Loud lens encodes the distance to the nearest speaker as 0..1 over this many metres (past it: quiet) */
export const LOUD_RANGE = SPEAKER_LOUD + 2

/** the lenses guests feed, besides Flow (which is `occ`): their index in LENSES, and what a guest must show */
const FED = (LENSES as readonly Lens[]).flatMap((l, li) =>
  l.source.by === 'guest' ? [{ li, field: l.source.field, is: l.source.is, field2: l.source.or?.field ?? l.source.field, is2: l.source.or?.is ?? l.source.is }] : [],
)
const FED_N = FED.length
const FED_IS = new Int16Array(FED.map((f) => f.is))
const FED_IS2 = new Int16Array(FED.map((f) => f.is2))

export interface HeatField {
  world: World | null
  grid: SimGrid | null
  cols: number
  rows: number
  cell: number
  x0: number
  y0: number
  n: number
  /** static obstacles (walls, plinth, furniture, trees, tables, fence); never painted */
  blocked: Uint8Array
  /** guest-seconds per cell, every guest (the picture) */
  occ: Float32Array
  /** guest-seconds of guests on the move or in a line, held-up ones weighted 4x (the insight) */
  flow: Float32Array
  /** guest-seconds spent held up while trying to walk */
  jam: Float32Array
  /** which guests (by stable id, ID_WORDS words per cell) got stuck in the cell: held up for STUCK_MIN or more */
  stuck: Uint32Array
  /** how long each guest id has been held up in one go */
  heldFor: Float32Array
  /** flow decayed with RECENT_TAU, updated lazily on deposit */
  recent: Float32Array
  recentT: Float32Array
  /** the largest `recent` a cell ever reached, and the party minute it happened */
  peak: Float32Array
  peakMin: Float32Array
  /** sim time last seen, to catch backward seeks */
  lastTime: number
  /** sim seconds accumulated since the last reset */
  elapsed: number
  /** bumps on every deposit and reset, so the texture knows when to re-upload */
  version: number
  /** bumps on reset */
  epoch: number
  /** one field per lens, indexed like LENSES: Flow's is `occ`; a guest-fed lens's is its guest-seconds per cell;
   *  the speakers' lens has none (it is drawn from the yard props) */
  lens: Float32Array[]
  /** display scratch */
  tmp: Float32Array
  norm: Float32Array
  hist: Uint32Array
}

const EMPTY = new Float32Array(0)
/** the guest-fed lenses' fields and the guest buffer each reads, parallel to FED (sized on a new grid, rebound per world) */
const fed: Float32Array[] = FED.map(() => EMPTY)
const src: Uint8Array[] = FED.map(() => new Uint8Array(0))
const src2: Uint8Array[] = FED.map(() => new Uint8Array(0))

export const heat: HeatField = {
  world: null,
  grid: null,
  cols: 0,
  rows: 0,
  cell: 0.25,
  x0: 0,
  y0: 0,
  n: 0,
  blocked: new Uint8Array(0),
  occ: EMPTY,
  flow: EMPTY,
  jam: EMPTY,
  stuck: new Uint32Array(0),
  heldFor: new Float32Array(ID_BITS),
  recent: EMPTY,
  recentT: EMPTY,
  peak: EMPTY,
  peakMin: EMPTY,
  lastTime: 0,
  elapsed: 0,
  version: 0,
  epoch: 0,
  lens: LENSES.map(() => EMPTY),
  tmp: EMPTY,
  norm: EMPTY,
  hist: new Uint32Array(256),
}

function reset(world: World) {
  const g = world.grid
  const n = g.cols * g.rows
  if (heat.n !== n) {
    heat.occ = new Float32Array(n)
    heat.flow = new Float32Array(n)
    heat.jam = new Float32Array(n)
    heat.stuck = new Uint32Array(n * ID_WORDS)
    heat.recent = new Float32Array(n)
    heat.recentT = new Float32Array(n)
    heat.peak = new Float32Array(n)
    heat.peakMin = new Float32Array(n)
    heat.tmp = new Float32Array(n)
    heat.norm = new Float32Array(n)
    for (let j = 0; j < FED_N; j++) fed[j] = new Float32Array(n)
  } else {
    for (let j = 0; j < FED_N; j++) fed[j].fill(0)
    heat.occ.fill(0)
    heat.flow.fill(0)
    heat.jam.fill(0)
    heat.stuck.fill(0)
    heat.recent.fill(0)
    heat.recentT.fill(0)
    heat.peak.fill(0)
    heat.peakMin.fill(0)
    heat.norm.fill(0)
  }
  heat.world = world
  heat.grid = g
  heat.cols = g.cols
  heat.rows = g.rows
  heat.cell = g.cell
  heat.x0 = g.x0
  heat.y0 = g.y0
  heat.n = n
  heat.blocked = g.blockedStatic
  heat.lens.fill(EMPTY)
  heat.lens[0] = heat.occ
  for (let j = 0; j < FED_N; j++) {
    heat.lens[FED[j].li] = fed[j]
    src[j] = world.guests[FED[j].field]
    src2[j] = world.guests[FED[j].field2]
  }
  heat.heldFor.fill(0)
  heat.lastTime = world.time
  heat.elapsed = 0
  heat.epoch++
  heat.version++
}

/**
 * Add the live guests into the field. Weighted by the sim time that passed since the last call, so a paused party
 * adds nothing and a fast-forward seek (a big jump) is skipped rather than smeared. Resets on a new world, a rebuilt
 * grid, or the clock going backwards.
 */
export function accumulate(world: World | null) {
  if (!world) return
  if (world !== heat.world || world.grid !== heat.grid || world.time < heat.lastTime - 1e-6) reset(world)
  const dt = world.time - heat.lastTime
  heat.lastTime = world.time
  if (dt <= 0 || dt > 0.25) return
  const g = world.guests
  const { cols, rows, cell, x0, y0, blocked, occ, flow, jam, stuck, heldFor, recent, recentT, peak, peakMin } = heat
  const t = world.time
  const minute = world.minute
  const inv = 1 / cell
  for (let i = 0; i < g.count; i++) {
    const x = g.x[i]
    const y = g.y[i]
    const c = Math.floor((x - x0) * inv)
    const r = Math.floor((y - y0) * inv)
    if (c < 0 || r < 0 || c >= cols || r >= rows) continue
    const k = r * cols + c
    if (blocked[k]) continue
    occ[k] += dt
    for (let j = 0; j < FED_N; j++) if (src[j][i] === FED_IS[j] || src2[j][i] === FED_IS2[j]) fed[j][k] += dt
    const st = g.state[i]
    const id = g.id[i] % ID_BITS
    if (st !== S.arriving && st !== S.walking && st !== S.queuing) {
      heldFor[id] = 0
      continue
    }
    const v = Math.hypot(x - g.px[i], y - g.py[i]) / STEP_DT
    const held = v < STUCK_SPEED ? 1 : 0
    const w = dt * (1 + 3 * held)
    flow[k] += w
    if (held) {
      jam[k] += dt
      heldFor[id] += dt
      if (heldFor[id] >= STUCK_MIN) stuck[k * ID_WORDS + (id >> 5)] |= 1 << (id & 31)
    } else heldFor[id] = 0
    const rv = recent[k] * Math.exp(-(t - recentT[k]) / RECENT_TAU) + w
    recent[k] = rv
    recentT[k] = t
    if (rv > peak[k]) {
      peak[k] = rv
      peakMin[k] = minute
    }
  }
  heat.elapsed += dt
  heat.version++
}

/**
 * A private heat field for a second, throwaway world (insight/predict.ts), run in slices. Each `run` swaps the private
 * field in, calls `fn`, and puts the live one back exactly as it was, so the live Flow heatmap keeps its history
 * between slices and the private one keeps its own.
 */
export function scratchHeat() {
  let mineHeat: HeatField = { ...heat, n: -1, world: null, heldFor: new Float32Array(ID_BITS), lens: LENSES.map(() => EMPTY) }
  // a size no grid has, so reset() allocates fresh arrays instead of clearing the live ones
  let mineFed: typeof fed = FED.map(() => EMPTY)
  let mineSrc: typeof src = FED.map(() => new Uint8Array(0))
  let mineSrc2: typeof src2 = FED.map(() => new Uint8Array(0))
  return {
    run<T>(fn: () => T): T {
      const live = { ...heat }
      const liveFed = fed.slice()
      const liveSrc = src.slice()
      const liveSrc2 = src2.slice()
      Object.assign(heat, mineHeat)
      for (let j = 0; j < FED_N; j++) {
        fed[j] = mineFed[j]
        src[j] = mineSrc[j]
        src2[j] = mineSrc2[j]
      }
      try {
        return fn()
      } finally {
        mineHeat = { ...heat }
        mineFed = fed.slice()
        mineSrc = src.slice()
        mineSrc2 = src2.slice()
        Object.assign(heat, live)
        for (let j = 0; j < FED_N; j++) {
          fed[j] = liveFed[j]
          src[j] = liveSrc[j]
          src2[j] = liveSrc2[j]
        }
        heat.version++
      }
    },
  }
}

/**
 * Masked separable blur of `src` into `dst` (5-tap binomial, walkable cells only, renormalised so walls neither
 * darken nor bleed). Uses heat.tmp as scratch.
 */
export function blurMasked(src: Float32Array, dst: Float32Array) {
  const { cols, rows, blocked, tmp } = heat
  for (let r = 0; r < rows; r++) {
    const row = r * cols
    for (let c = 0; c < cols; c++) {
      const k = row + c
      if (blocked[k]) {
        tmp[k] = 0
        continue
      }
      let s = 0
      let w = 0
      for (let d = -2; d <= 2; d++) {
        const cc = c + d
        if (cc < 0 || cc >= cols || blocked[row + cc]) continue
        const wt = d === 0 ? 6 : d === 1 || d === -1 ? 4 : 1
        s += src[row + cc] * wt
        w += wt
      }
      tmp[k] = s / w
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = r * cols + c
      if (blocked[k]) {
        dst[k] = 0
        continue
      }
      let s = 0
      let w = 0
      for (let d = -2; d <= 2; d++) {
        const rr = r + d
        if (rr < 0 || rr >= rows) continue
        const kk = rr * cols + c
        if (blocked[kk]) continue
        const wt = d === 0 ? 6 : d === 1 || d === -1 ? 4 : 1
        s += tmp[kk] * wt
        w += wt
      }
      dst[k] = s / w
    }
  }
}

/** the q-quantile of the positive walkable values in `a`, via a 256-bin histogram (no sort, no allocation) */
export function quantile(a: Float32Array, q: number): number {
  const { n, blocked, hist } = heat
  let max = 0
  for (let k = 0; k < n; k++) if (!blocked[k] && a[k] > max) max = a[k]
  if (max <= 0) return 0
  hist.fill(0)
  let count = 0
  const s = 255.999 / max
  for (let k = 0; k < n; k++) {
    const v = a[k]
    if (blocked[k] || v <= 1e-6) continue
    hist[Math.floor(v * s)]++
    count++
  }
  const want = q * count
  let acc = 0
  for (let b = 0; b < 256; b++) {
    acc += hist[b]
    if (acc >= want) return ((b + 1) / 256) * max
  }
  return max
}

/**
 * Fill heat.norm with lens `li`'s picture (0 = Flow): log-scaled guest-seconds, softened, normalised by the 98th
 * percentile, 0..1. Then write it into an RGBA8 buffer: R = heat, G = walkable mask. O(cells); run at most a few times
 * a second. The speakers' lens writes the distance to the nearest speaker instead (paintLoud).
 */
export function paint(out: Uint8Array, li = 0) {
  const { n, blocked, norm } = heat
  if (n === 0) return
  if (LENSES[li].source.by === 'speakers') return paintLoud(out)
  const occ = heat.lens[li]
  const passes = LENSES[li].soften
  for (let k = 0; k < n; k++) norm[k] = blocked[k] ? 0 : Math.log1p(occ[k] / LOG_K)
  for (let b = 0; b < passes; b++) blurMasked(norm, norm)
  const p98 = quantile(norm, passes > 1 ? 0.9 : 0.98)
  const inv = p98 > 0 ? 1 / p98 : 0
  for (let k = 0; k < n; k++) {
    const v = Math.min(1, norm[k] * inv)
    norm[k] = v
    const o = k * 4
    out[o] = Math.round(v * 255)
    out[o + 1] = blocked[k] ? 0 : 255
    out[o + 2] = 0
    out[o + 3] = 255
  }
  // blocked texels borrow their brightest walkable neighbour's heat, so bilinear filtering does not dim the
  // walkable edge next to a wall (the G mask still keeps the blocked texel itself transparent)
  const { cols, rows } = heat
  for (let k = 0; k < n; k++) {
    if (!blocked[k]) continue
    const c = k % cols
    const r = (k - c) / cols
    let m = 0
    if (c > 0 && !blocked[k - 1]) m = Math.max(m, out[(k - 1) * 4])
    if (c < cols - 1 && !blocked[k + 1]) m = Math.max(m, out[(k + 1) * 4])
    if (r > 0 && !blocked[k - cols]) m = Math.max(m, out[(k - cols) * 4])
    if (r < rows - 1 && !blocked[k + cols]) m = Math.max(m, out[(k + cols) * 4])
    out[k * 4] = m
  }
}

/**
 * The Loud lens: R = distance from the cell centre to the nearest speaker, over LOUD_RANGE (255 = quiet or no speaker),
 * G = walkable. A picture of the sim's own rule (dance floor inside SPEAKER_REACH, no talk out to SPEAKER_LOUD), not a level.
 */
function paintLoud(out: Uint8Array) {
  const { n, cols, cell, x0, y0, blocked, world } = heat
  const props = world ? world.yardProps : []
  for (let k = 0; k < n; k++) {
    const c = k % cols
    const px = x0 + (c + 0.5) * cell
    const py = y0 + ((k - c) / cols + 0.5) * cell
    let d = LOUD_RANGE
    for (let p = 0; p < props.length; p++) {
      const sp = props[p]
      if (sp.kind !== 'speaker') continue
      const dd = Math.hypot(px - sp.x, py - sp.y)
      if (dd < d) d = dd
    }
    const o = k * 4
    out[o] = Math.round((d / LOUD_RANGE) * 255)
    out[o + 1] = blocked[k] ? 0 : 255
    out[o + 2] = 0
    out[o + 3] = 255
  }
}

const popcount = (v: number) => {
  v -= (v >>> 1) & 0x55555555
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333)
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24
}

/**
 * How many different guests got stuck (held up for a party minute or more in one go) within `r` metres of (x, y),
 * from the start of the night to now. The decision beat's count: the same spot, read before and after a fix.
 */
/** stuckNear's scratch: the union of the cells' words, reused so the read allocates nothing */
const nearWords = new Uint32Array(ID_WORDS)

export function stuckNear(x: number, y: number, r: number): number {
  const { cols, rows, cell, x0, y0, stuck, n } = heat
  if (n === 0) return 0
  nearWords.fill(0)
  const c0 = Math.max(0, Math.floor((x - r - x0) / cell))
  const c1 = Math.min(cols - 1, Math.floor((x + r - x0) / cell))
  const r0 = Math.max(0, Math.floor((y - r - y0) / cell))
  const r1 = Math.min(rows - 1, Math.floor((y + r - y0) / cell))
  for (let rr = r0; rr <= r1; rr++) {
    for (let c = c0; c <= c1; c++) {
      if (Math.hypot(x0 + (c + 0.5) * cell - x, y0 + (rr + 0.5) * cell - y) > r) continue
      const k = rr * cols + c
      for (let w = 0; w < ID_WORDS; w++) nearWords[w] |= stuck[k * ID_WORDS + w]
    }
  }
  let count = 0
  for (let w = 0; w < ID_WORDS; w++) count += popcount(nearWords[w])
  return count
}
