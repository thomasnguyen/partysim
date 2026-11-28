#!/usr/bin/env node
// Runs the five gates CI runs (.github/workflows/ci.yml), in CI's order, and stops at the first failure.
//   npm run gates
import { spawnSync } from 'node:child_process'

/** @type {[string, string, string[]][]} */
const GATES = [
  ['build', 'npm', ['run', 'build']],
  ['lint', 'npm', ['run', 'lint']],
  ['unused', 'npm', ['run', 'unused']],
  ['test', 'npm', ['test']],
  ['sim-props', 'node', ['scripts/sim-props.mjs']],
]

const timings = []
for (const [name, command, args] of GATES) {
  const started = Date.now()
  const result = spawnSync(command, args, { stdio: 'inherit' })
  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  if (result.status !== 0) {
    const how = result.status === null ? `was killed by ${String(result.signal)}` : `exited ${String(result.status)}`
    console.error(`\ngates: stopped at ${name} (${command} ${args.join(' ')} ${how})`)
    process.exit(result.status || 1)
  }
  timings.push(`gates: ${name} passed in ${seconds}s`)
}
for (const line of timings) console.log(line)
