// The one fast-check configuration every Property_Test uses: a fixed seed, a shared run count, and a failure
// message that carries what a reviewer needs to repeat the run.
import * as fc from 'fast-check'
import { it } from 'vitest'

/** a whole number from an env var, or the fallback; a typo fails loudly instead of running with NaN */
function readWhole(name: string, fallback: number, min: number): number {
  const raw = process.env[name]
  if (raw === undefined || raw === '') return fallback
  const n = Number(raw)
  if (!Number.isSafeInteger(n) || n < min) throw new Error(`${name} must be a whole number${min === 1 ? ' of at least 1' : ''}, got ${JSON.stringify(raw)}`)
  return n
}

/** read once; FC_SEED pins the exact cases another machine saw. Any safe integer, because fast-check prints negative seeds too */
const FC_SEED = readWhole('FC_SEED', 1_803_031_031, Number.MIN_SAFE_INTEGER)

/** the default iteration count for a cheap, pure-function property; sim-stepping properties pass a smaller one */
const FC_RUNS = readWhole('FC_RUNS', 120, 1)

/** a title as a `-t` pattern: vitest reads it as a regular expression */
const asPattern = (title: string): string => title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** runs the property with the shared seed; a failure carries the replay command */
function run(title: string, prop: fc.IProperty<unknown>, numRuns: number): void {
  try {
    fc.assert(prop, { seed: FC_SEED, numRuns })
  } catch (e) {
    const runs = process.env.FC_RUNS ? ` FC_RUNS=${FC_RUNS}` : ''
    const repro = `FC_SEED=${FC_SEED}${runs} npx vitest run -t ${JSON.stringify(asPattern(title))}`
    throw new Error(`${e instanceof Error ? e.message : String(e)}\nRepro: ${repro}`, { cause: e })
  }
}

/**
 * Registers one Property_Test with the shared seed. The title is typed once, so the `-t` in the Repro line is the
 * title vitest prints. fast-check's own message already holds the seed, the failing path and the shrunk
 * counterexample; a `Repro:` line is appended with the command that replays the same cases (FC_RUNS included when
 * it was set).
 */
export function property(title: string, prop: fc.IProperty<unknown>, numRuns = FC_RUNS): void {
  it(title, () => run(title, prop, numRuns))
}

/**
 * A property that fails on unmodified code, committed as `it.fails` so the suite stays green until its fix lands.
 * `until` names the fix ("task 5.1"). When the fix is in, change the call back to `property`: an `it.fails` whose
 * property passes is itself a failure, so a fix cannot go unnoticed.
 * @public no test uses it while every known bug is fixed; the parallel lanes (trailer's Properties 20 and 21) need it and cannot edit this folder
 */
export function knownBug(until: string, title: string, prop: fc.IProperty<unknown>, numRuns = FC_RUNS): void {
  it.fails(`${title} [fails until ${until}]`, () => run(title, prop, numRuns))
}
