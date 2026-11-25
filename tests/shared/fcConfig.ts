// The one fast-check configuration every Property_Test uses: a fixed seed, a shared run count, and a failure
// message that carries what a reviewer needs to repeat the run.
import * as fc from 'fast-check'
import { it } from 'vitest'

/** a positive whole number from an env var, or the fallback; a typo fails loudly instead of running with NaN */
function readWhole(name: string, fallback: number): number {
  const raw = process.env[name]
  if (raw === undefined || raw === '') return fallback
  const n = Number(raw)
  if (!Number.isSafeInteger(n) || n < 1) throw new Error(`${name} must be a whole number of at least 1, got ${JSON.stringify(raw)}`)
  return n
}

/** read once; FC_SEED pins the exact cases another machine saw */
const FC_SEED = readWhole('FC_SEED', 1_803_031_031)

/** the default iteration count for a cheap, pure-function property; sim-stepping properties pass a smaller one */
const FC_RUNS = readWhole('FC_RUNS', 120)

/** a title as a `-t` pattern: vitest reads it as a regular expression */
const asPattern = (title: string): string => title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Registers one Property_Test with the shared seed. The title is typed once, so the `-t` in the Repro line is the
 * title vitest prints. fast-check's own message already holds the seed, the failing path and the shrunk
 * counterexample; a `Repro:` line is appended with the command that replays the same cases (FC_RUNS included when
 * it was set).
 */
export function property(title: string, prop: fc.IProperty<unknown>, numRuns = FC_RUNS): void {
  it(title, () => {
    try {
      fc.assert(prop, { seed: FC_SEED, numRuns })
    } catch (e) {
      const runs = process.env.FC_RUNS ? ` FC_RUNS=${FC_RUNS}` : ''
      const repro = `FC_SEED=${FC_SEED}${runs} npx vitest run -t ${JSON.stringify(asPattern(title))}`
      throw new Error(`${e instanceof Error ? e.message : String(e)}\nRepro: ${repro}`, { cause: e })
    }
  })
}
