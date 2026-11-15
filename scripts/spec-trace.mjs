#!/usr/bin/env node
// Keeps Kiro specs honest: every task points at a real criterion, every criterion has an owner, and cited paths exist.
//   node scripts/spec-trace.mjs
import { scan } from '../.claude/skills/kiro-judge/scripts/scan.mjs'

const result = scan({ ref: null })
const specs = result.features.find((feature) => feature.id === 'specs')?.data.specs ?? []
const problems = []
for (const spec of specs) {
  for (const problem of spec.problems) problems.push(`${spec.name}: ${problem}`)
  for (const criterion of spec.uncovered) problems.push(`${spec.name}: no task covers criterion ${criterion}`)
  for (const path of spec.missing) problems.push(`${spec.name}: cited path does not exist: ${path}`)
}

if (problems.length) {
  console.error(`spec trace: ${problems.length} problem${problems.length === 1 ? '' : 's'}`)
  for (const problem of problems) console.error(`- ${problem}`)
  process.exitCode = 1
} else {
  console.log(`spec trace: clean (${specs.length} specs; every task link, criterion owner, and cited path resolves)`)
}
