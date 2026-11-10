// Deterministic PRNG and hashing; every random draw in src/sim goes through an instance of this so a given
// seed replays identically.
export type Rng = () => number

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0 || 1
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** uniform in [lo, hi) */
export const range = (rng: Rng, lo: number, hi: number) => lo + rng() * (hi - lo)

/** FNV-1a, 32-bit unsigned: one stable hash for names, seeds and ids */
export const fnv1a = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** stable hash of a number or string to [0,1) */
export const hash01 = (v: number | string) => (fnv1a(String(v)) % 100000) / 100000
