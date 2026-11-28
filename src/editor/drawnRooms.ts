// What a floor plan picture's ink says about the house, for the plan reader (readDraft.ts). A listing plan draws
// walls as thick dark bands: the wall lines found in them make a grid, each cell side is a wall or open (a door's
// gap in a wall still counts as wall, and becomes a door), and the reader's rooms are laid onto the enclosed cells.
// So the house follows the drawing and the reader only names it. Pure: pixels in, rectangles in pixels out.
import type { RawOpening, RawRoom } from '../../convex/planReaderPrompt'

/** 1 where the picture is dark enough to be a wall */
export interface Mask {
  w: number
  h: number
  dark: Uint8Array
}

export interface Rect {
  x0: number
  y0: number
  x1: number
  y1: number
}

/* ---------- measuring ink ---------- */

/** the box round the rows and columns that carry real ink: the drawn house, give or take its labels */
export function inkBox(m: Mask): Rect {
  const cols = new Uint32Array(m.w)
  const rows = new Uint32Array(m.h)
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++)
      if (m.dark[y * m.w + x]) {
        cols[x]++
        rows[y]++
      }
  // a wall run, not a stray letter: a column needs ink over a tenth of the picture's height
  const span = (a: Uint32Array, need: number) => {
    let lo = -1
    let hi = -1
    for (let i = 0; i < a.length; i++) {
      if (a[i] < need) continue
      if (lo < 0) lo = i
      hi = i
    }
    return lo < 0 ? [0, a.length] : [lo, hi]
  }
  const [x0, x1] = span(cols, m.h * 0.1)
  const [y0, y1] = span(rows, m.w * 0.1)
  return { x0, x1, y0, y1 }
}

/** how much of a line's span is inked, 0 to 1; `slack` px either side of the line count */
export function inkAlong(m: Mask, vertical: boolean, c: number, a: number, b: number, slack = 2): number {
  const lim = vertical ? m.h : m.w
  const ci = Math.round(c)
  if (ci < slack || ci > (vertical ? m.w : m.h) - 1 - slack) return 0
  // skip the ends, where the crossing walls are dark anyway
  const pad = (b - a) * 0.1
  const lo = Math.max(0, a + pad)
  const hi = Math.min(lim - 1, b - pad)
  if (hi <= lo) return 0
  const steps = 32
  let ink = 0
  for (let k = 0; k <= steps; k++) {
    const t = Math.round(lo + ((hi - lo) * k) / steps)
    for (let d = -slack; d <= slack; d++) {
      if (vertical ? m.dark[t * m.w + ci + d] : m.dark[(ci + d) * m.w + t]) {
        ink++
        break
      }
    }
  }
  return ink / (steps + 1)
}

/** the dark band's width going in from an outer edge of the drawing (the exterior wall's thickness), in px */
export function wallIn(m: Mask, vertical: boolean, from: number, dir: 1 | -1, a: number, b: number): number {
  let w = 0
  while (w < 80 && inkAlong(m, vertical, from + dir * w, a, b, 0) > 0.5) w++
  return w
}

/* ---------- the rooms as drawn ---------- */

interface Line {
  c: number
  /** the band's drawn width, px */
  width: number
}

/** box erosion: 1 only where a (2r+1)-square of dark surrounds the pixel; thin strokes (text, door arcs, furniture) vanish */
function erode(m: Mask, r: number): Uint8Array {
  const { w, h, dark } = m
  const k = 2 * r + 1
  const tmp = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    let run = 0
    for (let x = 0; x < w; x++) {
      run = dark[y * w + x] ? run + 1 : 0
      if (run >= k) tmp[y * w + x - r] = 1
    }
  }
  const out = new Uint8Array(w * h)
  for (let x = 0; x < w; x++) {
    let run = 0
    for (let y = 0; y < h; y++) {
      run = tmp[y * w + x] ? run + 1 : 0
      if (run >= k) out[(y - r) * w + x] = 1
    }
  }
  return out
}

/** for each dark pixel, the length of the dark run through it along one axis */
function runLengths(m: Mask, vertical: boolean): Uint16Array {
  const { w, h, dark } = m
  const out = new Uint16Array(w * h)
  const [outer, inner] = vertical ? [w, h] : [h, w]
  const at = (o: number, i: number) => (vertical ? i * w + o : o * w + i)
  for (let o = 0; o < outer; o++) {
    let i = 0
    while (i < inner) {
      if (!dark[at(o, i)]) {
        i++
        continue
      }
      let j = i
      while (j < inner && dark[at(o, j)]) j++
      const len = Math.min(65535, j - i)
      for (let t = i; t < j; t++) out[at(o, t)] = len
      i = j
    }
  }
  return out
}

/** wall lines along one axis: bands of columns (or rows) whose thick ink runs long, each at its centre */
function linesOf(thick: Uint8Array, m: Mask, vertical: boolean, box: Rect, minRun: number, grow: number, merge: number): Line[] {
  const [lo, hi] = vertical ? [box.x0, box.x1] : [box.y0, box.y1]
  const [a0, a1] = vertical ? [box.y0, box.y1] : [box.x0, box.x1]
  const score = new Float32Array(hi - lo + 1)
  for (let i = lo; i <= hi; i++) {
    let run = 0
    let total = 0
    for (let t = a0; t <= a1 + 1; t++) {
      const on = t <= a1 && (vertical ? thick[t * m.w + i] : thick[i * m.w + t])
      if (on) run++
      else {
        if (run >= minRun) total += run
        run = 0
      }
    }
    score[i - lo] = total
  }
  const lines: (Line & { mass: number })[] = []
  for (let i = 0; i < score.length; i++) {
    if (!score[i]) continue
    let j = i
    let mass = 0
    let moment = 0
    while (j < score.length && score[j]) {
      mass += score[j]
      moment += score[j] * (j + lo)
      j++
    }
    const line = { c: moment / mass, width: j - i + grow, mass }
    const last = lines[lines.length - 1]
    // a band split by a stray pixel column is one wall
    if (last && line.c - last.c < merge) {
      const total = last.mass + line.mass
      last.c = (last.c * last.mass + line.c * line.mass) / total
      last.width = Math.max(last.width, line.width, line.c - last.c + line.width)
      last.mass = total
    } else lines.push(line)
    i = j
  }
  return lines.map(({ c, width }) => ({ c, width }))
}

/**
 * Where one line is wall: dark along the line (not a crossing wall), within its band. Gaps up to a door's width are
 * closed (a door in a wall is still a wall) and kept as doors; wider ones between two runs of wall are archways.
 */
function wallAlong(m: Mask, thick: Uint8Array, thickRuns: Uint16Array, runs: Uint16Array, vertical: boolean, line: Line, from: number, to: number, minRun: number, size: { door: [number, number]; arch: number }) {
  const n = Math.max(0, Math.round(to) - Math.round(from) + 1)
  const ink = new Uint8Array(n)
  const half = Math.ceil(line.width / 2) + 1
  const c = Math.round(line.c)
  for (let k = 0; k < n; k++) {
    const t = Math.round(from) + k
    // a wall: thick ink running along the line. A window: two or more thin lines running along it side by side
    // (its frame). One thin line is furniture or a sill, and a door's gap stays a gap
    let frame = 0
    let inFrame = false
    for (let d = -half; d <= half; d++) {
      const x = vertical ? c + d : t
      const y = vertical ? t : c + d
      if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue
      const i = y * m.w + x
      // the thick ink's own run: a crossing wall with a door leaf drawn on from it is not a wall along this line
      if (thick[i] && thickRuns[i] >= minRun) {
        ink[k] = 1
        break
      }
      const along = m.dark[i] === 1 && runs[i] >= minRun
      if (along && !inFrame) frame++
      inFrame = along
    }
    if (frame >= 2) ink[k] = 1
  }
  const gaps: [number, number][] = []
  const arches: [number, number][] = []
  let last = -1
  for (let k = 0; k < n; k++) {
    if (!ink[k]) continue
    const gap = k - last - 1
    if (last >= 0 && gap > 0 && gap <= size.door[1]) {
      for (let g = last + 1; g < k; g++) ink[g] = 1
      // a chink narrower than a door is a drawing gap, not a way through
      if (gap >= size.door[0]) gaps.push([Math.round(from) + last + 1, Math.round(from) + k - 1])
    } else if (last >= 0 && gap > 0 && gap <= size.arch) arches.push([Math.round(from) + last + 1, Math.round(from) + k - 1])
    last = k
  }
  const start = Math.round(from)
  /** the inked share of [a, b], ends trimmed by the band (the crossing walls) */
  const share = (a: number, b: number) => {
    // a side shorter than two bands is judged at its middle
    const trim = b - a > 2 * half + 2 ? half : (b - a) / 2
    const p = Math.max(0, Math.round(a + trim) - start)
    const q = Math.min(n - 1, Math.round(b - trim) - start)
    if (q < p) return 0
    let s = 0
    for (let k = p; k <= q; k++) s += ink[k]
    return s / (q - p + 1)
  }
  return { share, gaps, arches }
}

export interface Drawn {
  rooms: (RawRoom & Rect)[]
  openings: RawOpening[]
  /** `${room index}:x0` etc.: the drawn width of the wall under each room side, px */
  widths: Map<string, number>
  notes: string[]
}

/**
 * The reader's rooms laid onto the rooms the drawing encloses. Null when the picture does not draw its walls as
 * thick bands (double-line or faint walls, a photo) or the enclosed cells do not agree with the reading: the caller
 * then keeps the reader's own rectangles.
 */
export function roomsFromDrawing(m: Mask, read: (RawRoom & Rect)[], readOpenings: RawOpening[], ppm: number): Drawn | null {
  if (!read.length || !(ppm > 0)) return null
  const box = inkBox(m)
  if (box.x1 - box.x0 < 20 || box.y1 - box.y0 < 20) return null
  const outer = [
    wallIn(m, true, box.x0, 1, box.y0, box.y1),
    wallIn(m, true, box.x1, -1, box.y0, box.y1),
    wallIn(m, false, box.y0, 1, box.x0, box.x1),
    wallIn(m, false, box.y1, -1, box.x0, box.x1),
  ].sort((a, b) => a - b)
  const wall = (outer[1] + outer[2]) / 2
  // a wall drawn thinner than this is a line drawing's stroke, not a band
  if (wall < 3) return null
  // interior walls are drawn about 0.4 of the outer wall: keep them, lose the hairlines
  const r = Math.max(1, Math.min(3, Math.floor(wall * 0.12)))
  const thick = erode(m, r)
  const grid: Rect = { x0: Math.max(0, box.x0 - wall), y0: Math.max(0, box.y0 - wall), x1: Math.min(m.w - 1, box.x1 + wall), y1: Math.min(m.h - 1, box.y1 + wall) }
  const minRun = Math.max(3 * wall, 0.4 * ppm)
  const xs = linesOf(thick, m, true, grid, minRun, 2 * r, wall)
  const ys = linesOf(thick, m, false, grid, minRun, 2 * r, wall)
  if (xs.length < 2 || ys.length < 2 || xs.length > 60 || ys.length > 60) return null

  const nx = xs.length - 1
  const ny = ys.length - 1
  const X = (i: number) => xs[i].c
  const Y = (j: number) => ys[j].c
  // dark along the line for longer than a crossing wall is thick: a wall, or a window's frame drawn in it
  const along = wall + 3
  const size = { door: [0.55 * ppm, 1.5 * ppm] as [number, number], arch: 3.5 * ppm }
  const vRuns = runLengths(m, true)
  const hRuns = runLengths(m, false)
  const thickMask = { w: m.w, h: m.h, dark: thick }
  const vThick = runLengths(thickMask, true)
  const hThick = runLengths(thickMask, false)
  const vLines = xs.map((l) => wallAlong(m, thick, vThick, vRuns, true, l, Y(0), Y(ny), along, size))
  const hLines = ys.map((l) => wallAlong(m, thick, hThick, hRuns, false, l, X(0), X(nx), along, size))
  // walls between cells: v[j][i] is line x_i over row j, h[j][i] is line y_j over column i
  const vWall = (i: number, j: number) => vLines[i].share(Y(j), Y(j + 1)) >= 0.5
  const hWall = (i: number, j: number) => hLines[j].share(X(i), X(i + 1)) >= 0.5

  // outside: every cell reached from the grid's edge without crossing a wall
  const cell = (i: number, j: number) => j * nx + i
  const outside = new Uint8Array(nx * ny)
  const queue: number[] = []
  const reach = (i: number, j: number) => {
    if (outside[cell(i, j)]) return
    outside[cell(i, j)] = 1
    queue.push(cell(i, j))
  }
  for (let i = 0; i < nx; i++) {
    if (!hWall(i, 0)) reach(i, 0)
    if (!hWall(i, ny)) reach(i, ny - 1)
  }
  for (let j = 0; j < ny; j++) {
    if (!vWall(0, j)) reach(0, j)
    if (!vWall(nx, j)) reach(nx - 1, j)
  }
  const neighbours = (k: number): number[] => {
    const i = k % nx
    const j = (k - i) / nx
    const out: number[] = []
    if (i > 0 && !vWall(i, j)) out.push(cell(i - 1, j))
    if (i < nx - 1 && !vWall(i + 1, j)) out.push(cell(i + 1, j))
    if (j > 0 && !hWall(i, j)) out.push(cell(i, j - 1))
    if (j < ny - 1 && !hWall(i, j + 1)) out.push(cell(i, j + 1))
    return out
  }
  while (queue.length) for (const k of neighbours(queue.shift()!)) if (!outside[k]) reach(k % nx, (k - (k % nx)) / nx)

  // rooms as drawn: inside cells joined across open sides
  const region = new Int32Array(nx * ny).fill(-1)
  let regions = 0
  for (let k = 0; k < nx * ny; k++) {
    if (outside[k] || region[k] >= 0) continue
    const stack = [k]
    region[k] = regions
    while (stack.length) for (const q of neighbours(stack.pop()!)) if (region[q] < 0 && !outside[q]) {
          region[q] = regions
          stack.push(q)
        }
    regions++
  }
  if (!regions) return null
  const cellRect = (k: number): Rect => {
    const i = k % nx
    const j = (k - i) / nx
    return { x0: X(i), y0: Y(j), x1: X(i + 1), y1: Y(j + 1) }
  }
  const area = (q: Rect) => Math.max(0, q.x1 - q.x0) * Math.max(0, q.y1 - q.y0)
  const overlap = (p: Rect, q: Rect) => Math.max(0, Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0)) * Math.max(0, Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0))
  const insideCells = [...region.keys()].filter((k) => region[k] >= 0)
  const insideArea = insideCells.reduce((s, k) => s + area(cellRect(k)), 0)
  const readArea = read.reduce((s, q) => s + area(q), 0)
  if (insideArea < 0.4 * readArea || regions > 3 * read.length + 6) return null

  // which reader room each cell belongs to: the one covering most of it
  const best = new Int32Array(nx * ny).fill(-1)
  for (const k of insideCells) {
    const c = cellRect(k)
    let top = 0.2 * area(c)
    read.forEach((q, n) => {
      const o = overlap(c, q)
      if (o > top) {
        top = o
        best[k] = n
      }
    })
  }
  const notes: string[] = []
  const centre = (q: Rect) => [(q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2]
  const dist = (p: Rect, q: Rect) => Math.hypot(centre(p)[0] - centre(q)[0], centre(p)[1] - centre(q)[1])
  const regionCells = (g: number) => insideCells.filter((k) => region[k] === g)
  const regionBox = (g: number): Rect => {
    const cs = regionCells(g).map(cellRect)
    return { x0: Math.min(...cs.map((c) => c.x0)), y0: Math.min(...cs.map((c) => c.y0)), x1: Math.max(...cs.map((c) => c.x1)), y1: Math.max(...cs.map((c) => c.y1)) }
  }
  const regionArea = (g: number) => regionCells(g).reduce((s, k) => s + area(cellRect(k)), 0)
  const roomy = (g: number) => {
    const b = regionBox(g)
    return regionArea(g) >= 2.5 * ppm * ppm && Math.min(b.x1 - b.x0, b.y1 - b.y0) >= 1.0 * ppm
  }

  // one reader room to each drawn room, the closest fits first (overlap over union)
  const covered = (n: number, g: number) => regionCells(g).reduce((s, k) => s + overlap(cellRect(k), read[n]), 0)
  const pairs: { n: number; g: number; fit: number; share: number }[] = []
  read.forEach((q, n) => {
    for (let g = 0; g < regions; g++) {
      const o = covered(n, g)
      if (o > 0) pairs.push({ n, g, fit: o / (area(q) + regionArea(g) - o), share: o / Math.max(1, area(q)) })
    }
  })
  pairs.sort((p, q) => q.fit - p.fit)
  const home = read.map(() => -1)
  const taken = new Set<number>()
  for (const { n, g } of pairs) {
    if (home[n] >= 0 || taken.has(g)) continue
    home[n] = g
    taken.add(g)
  }
  if (home.filter((g) => g >= 0).length < 0.5 * read.length) return null
  // one room the reader saw twice, or put on top of another: an unnamed drawn room nearby takes it; else, when most
  // of it lies in an open-plan room already named, it shares that room; else it is left out
  const sharing = new Map<number, number[]>()
  for (const n of read.keys()) {
    if (home[n] >= 0) continue
    const free = Array.from({ length: regions }, (_, g) => g).filter((g) => !taken.has(g) && roomy(g))
    const near = free.sort((a, b) => dist(regionBox(a), read[n]) - dist(regionBox(b), read[n]))[0]
    if (near !== undefined) {
      home[n] = near
      taken.add(near)
      notes.push(`The reader put the ${read[n].name} on top of another room; it is drawn in the unnamed room nearest it. Check the names.`)
      continue
    }
    const most = pairs.filter((p) => p.n === n).sort((p, q) => q.share - p.share)[0]
    if (most && most.share >= 0.5) sharing.set(most.g, [...(sharing.get(most.g) ?? []), n])
    else notes.push(`The reader saw a ${read[n].name} the drawing has no room for, so it is left out.`)
  }

  // owner of every inside cell: a reader room index, or a new room past the reader's
  const owner = new Int32Array(nx * ny).fill(-1)
  const extra: { name: string; level: number }[] = []
  for (let g = 0; g < regions; g++) {
    const members = read.map((_, n) => n).filter((n) => home[n] === g)
    if (!members.length) continue
    members.push(...(sharing.get(g) ?? []))
    for (const k of regionCells(g)) {
      const b = best[k]
      owner[k] = members.includes(b) ? b : [...members].sort((p, q) => dist(cellRect(k), read[p]) - dist(cellRect(k), read[q]))[0]
    }
  }
  for (let g = 0; g < regions; g++) {
    const cells = regionCells(g)
    if (owner[cells[0]] >= 0) continue
    if (roomy(g)) {
      // a room on the drawing the reader left out: it stays, unnamed, so the house keeps its shape
      const nearest = insideCells.filter((k) => owner[k] >= 0).sort((p, q) => dist(cellRect(p), regionBox(g)) - dist(cellRect(q), regionBox(g)))[0]
      // the nearest owned cell may belong to a room added by this loop, whose index is past the reader's
      const at = nearest !== undefined ? owner[nearest] : -1
      extra.push({ name: 'Room', level: at < 0 ? 0 : at < read.length ? read[at].level : extra[at - read.length].level })
      for (const k of cells) owner[k] = read.length + extra.length - 1
      notes.push('One room on the drawing had no name the reader could see; it is drawn as "Room".')
    }
  }
  // a closet or a nook nobody named joins the room it shares the longest side with
  for (let pass = 0; pass < 3; pass++) {
    for (const k of insideCells) {
      if (owner[k] >= 0) continue
      const i = k % nx
      const j = (k - i) / nx
      const sides: [number, number][] = []
      if (i > 0) sides.push([cell(i - 1, j), Y(j + 1) - Y(j)])
      if (i < nx - 1) sides.push([cell(i + 1, j), Y(j + 1) - Y(j)])
      if (j > 0) sides.push([cell(i, j - 1), X(i + 1) - X(i)])
      if (j < ny - 1) sides.push([cell(i, j + 1), X(i + 1) - X(i)])
      const host = sides.filter(([q]) => !outside[q] && owner[q] >= 0).sort((p, q) => q[1] - p[1])[0]
      if (host) owner[k] = owner[host[0]]
    }
  }

  // each room's cells as rectangles: the biggest first, any rest as parts of the same room
  const rooms: (RawRoom & Rect)[] = []
  const rectOfCell = new Int32Array(nx * ny).fill(-1)
  const lineIx = new Map<string, number>()
  const owners = [...new Set(insideCells.map((k) => owner[k]).filter((o) => o >= 0))]
  for (const o of owners) {
    const mine = new Uint8Array(nx * ny)
    for (const k of insideCells) if (owner[k] === o) mine[k] = 1
    const src = o < read.length ? read[o] : null
    for (let part = 0; part < 40; part++) {
      let top: { i0: number; j0: number; i1: number; j1: number; a: number } | null = null
      for (let j0 = 0; j0 < ny; j0++)
        for (let i0 = 0; i0 < nx; i0++) {
          if (!mine[cell(i0, j0)]) continue
          let iMax = nx - 1
          for (let j1 = j0; j1 < ny && mine[cell(i0, j1)]; j1++) {
            let i1 = i0
            while (i1 < iMax && mine[cell(i1 + 1, j1)]) i1++
            iMax = i1
            const a = (X(i1 + 1) - X(i0)) * (Y(j1 + 1) - Y(j0))
            if (!top || a > top.a) top = { i0, j0, i1, j1, a }
          }
        }
      if (!top) break
      const id = src ? (part ? `${src.id}p${part + 1}` : src.id) : `d${rooms.length + 1}`
      const base = src ?? { id, name: extra[o - read.length].name, kind: 'other' as const, level: extra[o - read.length].level, label: '', label_w_m: null, label_d_m: null }
      const n = rooms.length
      rooms.push({ ...base, id, ...(part ? { label: '', label_w_m: null, label_d_m: null } : {}), x0: X(top.i0), y0: Y(top.j0), x1: X(top.i1 + 1), y1: Y(top.j1 + 1) })
      lineIx.set(`${n}:x0`, top.i0).set(`${n}:x1`, top.i1 + 1).set(`${n}:y0`, top.j0).set(`${n}:y1`, top.j1 + 1)
      for (let j = top.j0; j <= top.j1; j++)
        for (let i = top.i0; i <= top.i1; i++) {
          mine[cell(i, j)] = 0
          rectOfCell[cell(i, j)] = n
        }
    }
  }
  if (!rooms.length) return null
  const widths = new Map<string, number>()
  for (const [key, ix] of lineIx) widths.set(key, key.endsWith('x0') || key.endsWith('x1') ? xs[ix].width : ys[ix].width)

  /* ---------- openings, from the drawing ---------- */
  const openings: RawOpening[] = []
  /** the rooms (or outside, -2) either side of a line at a point along it */
  const sidesAt = (vertical: boolean, li: number, u: number): [number, number] | null => {
    const cs = vertical ? ys : xs
    let k = -1
    for (let t = 0; t + 1 < cs.length; t++) if (u >= cs[t].c && u <= cs[t + 1].c) k = t
    if (k < 0) return null
    const at = (i: number, j: number) => (i < 0 || j < 0 || i >= nx || j >= ny ? -2 : outside[cell(i, j)] ? -2 : rectOfCell[cell(i, j)])
    return vertical ? [at(li - 1, k), at(li, k)] : [at(k, li - 1), at(k, li)]
  }
  const sideOf = (vertical: boolean, ownerIsMinus: boolean): RawOpening['side'] => (vertical ? (ownerIsMinus ? 'e' : 'w') : ownerIsMinus ? 's' : 'n')
  const add = (vertical: boolean, li: number, a: number, b: number, kind: 'door' | 'arch') => {
    const u = (a + b) / 2
    const s = sidesAt(vertical, li, u)
    if (!s) return
    const [minus, plus] = s
    // a wide gap in an outside wall is glazing or a porch, not a way in
    if (minus === plus || (minus < 0 && plus < 0) || (kind === 'arch' && (minus < 0 || plus < 0))) return
    const ownerIsMinus = minus >= 0
    const own = ownerIsMinus ? minus : plus
    const other = ownerIsMinus ? plus : minus
    openings.push({ room: rooms[own].id, side: sideOf(vertical, ownerIsMinus), to: other < 0 ? 'outside' : rooms[other].id, kind, at: u, width: b - a, front: false, back: false })
  }
  xs.forEach((_, i) => {
    for (const [a, b] of vLines[i].gaps) add(true, i, a, b, 'door')
    for (const [a, b] of vLines[i].arches) add(true, i, a, b, 'arch')
  })
  ys.forEach((_, j) => {
    for (const [a, b] of hLines[j].gaps) add(false, j, a, b, 'door')
    for (const [a, b] of hLines[j].arches) add(false, j, a, b, 'arch')
  })
  // open sides between two rooms (an open-plan kitchen the reader split, a room's second part): an arch on the
  // longest open stretch
  const open = new Map<string, { vertical: boolean; li: number; a: number; b: number }>()
  const consider = (p: number, q: number, vertical: boolean, li: number, a: number, b: number) => {
    if (p < 0 || q < 0 || p === q) return
    const key = p < q ? `${p}|${q}` : `${q}|${p}`
    const was = open.get(key)
    if (was && was.vertical === vertical && was.li === li && Math.abs(was.b - a) < 1) was.b = b
    else if (!was || b - a > was.b - was.a) open.set(key, { vertical, li, a, b })
  }
  for (let j = 0; j < ny; j++)
    for (let i = 1; i < nx; i++) if (!vWall(i, j) && !outside[cell(i - 1, j)] && !outside[cell(i, j)]) consider(rectOfCell[cell(i - 1, j)], rectOfCell[cell(i, j)], true, i, Y(j), Y(j + 1))
  for (let j = 1; j < ny; j++)
    for (let i = 0; i < nx; i++) if (!hWall(i, j) && !outside[cell(i, j - 1)] && !outside[cell(i, j)]) consider(rectOfCell[cell(i, j - 1)], rectOfCell[cell(i, j)], false, j, X(i), X(i + 1))
  for (const { vertical, li, a, b } of open.values()) add(vertical, li, a, b, 'arch')

  // the reader's front and back doors pick the drawn outside door nearest where it said they are
  const roomOfRead = new Map<string, RawRoom & Rect>()
  read.forEach((q, n) => {
    const k = insideCells.find((k) => owner[k] === n)
    const to = rooms.find((p) => p.id === q.id) ?? (k === undefined ? undefined : rooms[rectOfCell[k]])
    if (to) roomOfRead.set(q.id, to)
  })
  const span = Math.max(X(nx) - X(0), Y(ny) - Y(0))
  const pointOf = (o: RawOpening, q: Rect) => (o.side === 'n' ? [o.at, q.y0] : o.side === 's' ? [o.at, q.y1] : o.side === 'w' ? [q.x0, o.at] : [q.x1, o.at])
  const doorPoint = (o: RawOpening) => {
    const q = rooms.find((p) => p.id === o.room)!
    return pointOf(o, q)
  }
  for (const flag of ['front', 'back'] as const) {
    const said = readOpenings.find((o) => o[flag])
    if (!said) continue
    const src = read.find((q) => q.id === said.room)
    if (!src) continue
    const [px, py] = pointOf(said, src)
    // readers name the room better than the side: a drawn outside door of that room first, else the nearest
    const mine = roomOfRead.get(said.room)
    const doors = openings
      .filter((o) => o.to === 'outside' && o.kind === 'door' && !o.front && !o.back)
      .map((o) => ({ o, d: Math.hypot(doorPoint(o)[0] - px, doorPoint(o)[1] - py) }))
      .sort((p, q) => p.d - q.d)
    const pick = doors.find((x) => mine && x.o.room.replace(/p\d+$/, '') === mine.id) ?? doors.find((x) => x.d < 0.5 * span)
    if (pick) pick.o[flag] = true
    // with outside doors drawn and none near where the reader said, its guess is likelier wrong than the drawing
    else if (!doors.length) {
      const to = roomOfRead.get(said.room)
      if (to) openings.push({ ...said, room: to.id, to: 'outside' })
    }
  }
  // the reader's windows on outside walls stay (the drawing's are part of its walls)
  for (const o of readOpenings) {
    if (o.kind !== 'window' || o.to !== 'outside') continue
    const to = roomOfRead.get(o.room)
    if (to) openings.push({ ...o, room: to.id })
  }
  return { rooms, openings, widths, notes }
}
