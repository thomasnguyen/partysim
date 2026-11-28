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

/** every message in an error's cause chain: fast-check keeps the property's own error as the cause, not in its message */
function causeChain(e: unknown): string {
  const parts: string[] = []
  for (let cur = e, depth = 0; cur !== undefined && depth < 8; depth++) {
    if (!(cur instanceof Error)) {
      parts.push(JSON.stringify(cur) ?? typeof cur)
      break
    }
    parts.push(cur.message)
    cur = cur.cause
  }
  return parts.join('\n')
}

/** @public Has no caller now: every bug the properties found is fixed. Kept for the next property that fails on unmodified code (knip would flag it without the tag).
 * `knownBug('task 5.4', 'text the failure holds', title, prop)`: green only while the property fails with that text; a pass or another error is red. Change it to `property` with the fix. */
export function knownBug(until: string, expected: string, title: string, prop: fc.IProperty<unknown>, numRuns = FC_RUNS): void {
  it(`${title} [fails until ${until}]`, () => {
    let failure: unknown
    try {
      run(title, prop, numRuns)
    } catch (e) {
      failure = e
    }
    if (failure === undefined) throw new Error(`"${title}" passed: the known bug is fixed (or never ran); change knownBug to property`)
    const message = causeChain(failure)
    if (!message.includes(expected)) throw new Error(`"${title}" failed, but not with the known bug "${expected}":\n${message}`, { cause: failure })
  })
}
