// 8-connected A* with no corner-cutting, octile heuristic,
// a binary min-heap, per-cell cost multipliers (lit paths are cheaper), and generation-stamped visited buffers so nothing is cleared between calls.
// Paths are string-pulled (line-of-sight over cells) so guests walk straight segments.
import type { SimGrid } from './types'

const SQRT2 = Math.SQRT2
const DX = [1, -1, 0, 0, 1, 1, -1, -1]
const DY = [0, 0, 1, -1, 1, -1, 1, -1]
const COST = [1, 1, 1, 1, SQRT2, SQRT2, SQRT2, SQRT2]

export type AvoidFn = (x: number, y: number) => boolean

export interface PathFinder {
  /** world-space A* from (sx,sy) to (gx,gy); null on failure or if the cap is hit. */
  findPath(sx: number, sy: number, gx: number, gy: number, avoid?: AvoidFn, maxExpansions?: number): [number, number][] | null
}

/** min-heap of cell indices ordered by fScore */
class Heap {
  idx: Int32Array
  pos: Int32Array
  size = 0
  fScore: Float32Array
  constructor(cap: number, fScore: Float32Array) {
    this.idx = new Int32Array(cap)
    this.pos = new Int32Array(cap).fill(-1)
    this.fScore = fScore
  }
  clear() {
    this.size = 0
    this.pos.fill(-1)
  }
  private swap(a: number, b: number) {
    const ia = this.idx[a]
    const ib = this.idx[b]
    this.idx[a] = ib
    this.idx[b] = ia
    this.pos[ia] = b
    this.pos[ib] = a
  }
  push(cell: number) {
    let i = this.size++
    this.idx[i] = cell
    this.pos[cell] = i
    while (i > 0) {
      const p = (i - 1) >> 1
      if (this.fScore[this.idx[p]] <= this.fScore[this.idx[i]]) break
      this.swap(p, i)
      i = p
    }
  }
  pop(): number {
    const top = this.idx[0]
    this.size--
    this.pos[top] = -1
    if (this.size > 0) {
      this.idx[0] = this.idx[this.size]
      this.pos[this.idx[0]] = 0
      let i = 0
      for (;;) {
        const l = i * 2 + 1
        const r = i * 2 + 2
        let m = i
        if (l < this.size && this.fScore[this.idx[l]] < this.fScore[this.idx[m]]) m = l
        if (r < this.size && this.fScore[this.idx[r]] < this.fScore[this.idx[m]]) m = r
        if (m === i) break
        this.swap(i, m)
        i = m
      }
    }
    return top
  }
  /** fScore of `cell` decreased: sift it up */
  decreased(cell: number) {
    let i = this.pos[cell]
    while (i > 0) {
      const p = (i - 1) >> 1
      if (this.fScore[this.idx[p]] <= this.fScore[this.idx[i]]) break
      this.swap(p, i)
      i = p
    }
  }
  has(cell: number) {
    return this.pos[cell] >= 0
  }
}

export function makePathFinder(grid: SimGrid, defaultCap = 6000): PathFinder {
  const n = grid.cols * grid.rows
  const gScore = new Float32Array(n)
  const fScore = new Float32Array(n)
  const cameFrom = new Int32Array(n)
  const openGen = new Int32Array(n)
  const closedGen = new Int32Array(n)
  let gen = 0
  const heap = new Heap(n, fScore)

  const hasLineOfSight = (ax: number, ay: number, bx: number, by: number, avoid?: AvoidFn): boolean => {
    let x0 = ax
    let y0 = ay
    const dx = Math.abs(bx - ax)
    const dy = Math.abs(by - ay)
    const sx = ax < bx ? 1 : -1
    const sy = ay < by ? 1 : -1
    let err = dx - dy
    for (;;) {
      if (!grid.inBounds(x0, y0)) return false
      const [wx, wy] = grid.worldOf(x0, y0)
      if (grid.blocked[grid.cellIndex(x0, y0)] === 1 || (avoid && avoid(wx, wy))) return false
      if (x0 === bx && y0 === by) break
      const e2 = 2 * err
      let steppedX = false
      let steppedY = false
      if (e2 > -dy) {
        err -= dy
        x0 += sx
        steppedX = true
      }
      if (e2 < dx) {
        err += dx
        y0 += sy
        steppedY = true
      }
      // no corner cutting on diagonal grid steps
      if (steppedX && steppedY) {
        const orthoA = grid.inBounds(x0 - sx, y0) && grid.blocked[grid.cellIndex(x0 - sx, y0)] === 1
        const orthoB = grid.inBounds(x0, y0 - sy) && grid.blocked[grid.cellIndex(x0, y0 - sy)] === 1
        if (orthoA || orthoB) return false
      }
    }
    return true
  }

  const colOf = (c: number) => c % grid.cols
  const rowOf = (c: number) => (c / grid.cols) | 0
  const toWorld = (c: number): [number, number] => grid.worldOf(colOf(c), rowOf(c))

  const smooth = (cells: number[], avoid?: AvoidFn): [number, number][] => {
    if (cells.length <= 2) return cells.map(toWorld)
    const out: [number, number][] = [toWorld(cells[0])]
    let anchor = 0
    let i = 1
    while (i < cells.length) {
      let j = i
      while (j + 1 < cells.length) {
        if (!hasLineOfSight(colOf(cells[anchor]), rowOf(cells[anchor]), colOf(cells[j + 1]), rowOf(cells[j + 1]), avoid)) break
        j++
      }
      out.push(toWorld(cells[j]))
      anchor = j
      i = j + 1
    }
    return out
  }

  return {
    findPath(sx, sy, gx, gy, avoid, maxExpansions = defaultCap) {
      const sc = grid.colOf(sx)
      const sr = grid.rowOf(sy)
      const gc = grid.colOf(gx)
      const gr = grid.rowOf(gy)
      if (!grid.inBounds(sc, sr) || !grid.inBounds(gc, gr)) return null
      const start = grid.cellIndex(sc, sr)
      const goal = grid.cellIndex(gc, gr)
      const isBlockedCell = (col: number, row: number) => {
        if (!grid.inBounds(col, row)) return true
        const i = grid.cellIndex(col, row)
        if (grid.blocked[i] === 1) return true
        if (avoid) {
          const [wx, wy] = grid.worldOf(col, row)
          if (avoid(wx, wy)) return true
        }
        return false
      }
      if (isBlockedCell(sc, sr) || isBlockedCell(gc, gr)) return null
      if (start === goal) return [[sx, sy]]

      gen++
      heap.clear()
      gScore[start] = 0
      // lit cells are cheaper than 1: scale the heuristic by the cheapest cell so it never overestimates
      const hk = grid.minCost
      const cost = grid.cost
      const octile = (c: number, r: number) => {
        const dx = Math.abs(c - gc)
        const dy = Math.abs(r - gr)
        return (dx + dy + (SQRT2 - 2) * Math.min(dx, dy)) * hk
      }
      fScore[start] = octile(sc, sr)
      openGen[start] = gen
      heap.push(start)

      let expansions = 0
      while (heap.size > 0) {
        if (++expansions > maxExpansions) return null
        const current = heap.pop()
        if (current === goal) {
          const cells: number[] = [current]
          let c = current
          while (c !== start) {
            c = cameFrom[c]
            cells.push(c)
          }
          cells.reverse()
          return smooth(cells, avoid)
        }
        closedGen[current] = gen
        const col = current % grid.cols
        const row = (current / grid.cols) | 0
        for (let k = 0; k < 8; k++) {
          const nc = col + DX[k]
          const nr = row + DY[k]
          if (isBlockedCell(nc, nr)) continue
          if (k >= 4) {
            // diagonal: forbid cutting between two blocked orthogonal neighbours
            if (isBlockedCell(col + DX[k], row) || isBlockedCell(col, row + DY[k])) continue
          }
          const ni = grid.cellIndex(nc, nr)
          if (closedGen[ni] === gen) continue
          const tentative = gScore[current] + COST[k] * cost[ni]
          if (openGen[ni] !== gen || tentative < gScore[ni]) {
            cameFrom[ni] = current
            gScore[ni] = tentative
            fScore[ni] = tentative + octile(nc, nr)
            if (openGen[ni] !== gen) {
              openGen[ni] = gen
              heap.push(ni)
            } else if (heap.has(ni)) {
              heap.decreased(ni)
            }
          }
        }
      }
      return null
    },
  }
}
