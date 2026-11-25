// The one fast-check configuration every Property_Test uses: a fixed seed, a shared run count, and a failure
// message that carries what a reviewer needs to repeat the run.
import * as fc from 'fast-check'

/** read once; FC_SEED pins the exact cases another machine saw */
const FC_SEED = process.env.FC_SEED ? Number(process.env.FC_SEED) : 1_803_031_031

/** the default iteration count for a cheap, pure-function property; sim-stepping properties pass a smaller one */
const FC_RUNS = process.env.FC_RUNS ? Number(process.env.FC_RUNS) : 120

/**
 * Runs `property` with the shared seed. fast-check's own message already holds the seed, the failing path and the
 * shrunk counterexample; a `Repro:` line is appended with the command that replays the same cases.
 */
export function assertProperty(title: string, property: fc.IProperty<unknown>, numRuns = FC_RUNS): void {
  try {
    fc.assert(property, { seed: FC_SEED, numRuns, endOnFailure: true })
  } catch (e) {
    const repro = `FC_SEED=${FC_SEED} npx vitest run -t ${JSON.stringify(title)}`
    throw new Error(`${e instanceof Error ? e.message : String(e)}\nRepro: ${repro}`, { cause: e })
  }
}
