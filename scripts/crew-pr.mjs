#!/usr/bin/env node
// Turns reviewed lanes into draft pull requests. Costs no credits and never merges.
//   node scripts/crew-pr.mjs                 list lanes the Reviewer passed that have no PR yet
//   node scripts/crew-pr.mjs --open          push each one's branch and open a DRAFT PR from its review.md
//   node scripts/crew-pr.mjs <lane> --open   only that lane
// A lane is ready when its branch has commits not on main and docs/local/evidence/<lane>/review.md says PASS.
// The repo is public: --open publishes the branch, so run it yourself; no scheduled job passes --open.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const sh = (cmd, ...a) => execFileSync(cmd, a, { encoding: 'utf8' }).trim()
const args = process.argv.slice(2)
const open = args.includes('--open')
const only = args.find((a) => !a.startsWith('--'))
const root = join(sh('git', 'rev-parse', '--path-format=absolute', '--git-common-dir'), '..')
const lanes = sh('git', '-C', root, 'branch', '--list', 'lane/*', '--format=%(refname:short)').split('\n').filter(Boolean)

let ready = 0
for (const branch of lanes) {
  const lane = branch.slice('lane/'.length)
  if (only && only !== lane) continue
  if (!Number(sh('git', '-C', root, 'rev-list', '--count', `main..${branch}`))) continue
  const review = join(root, 'docs/local/evidence', lane, 'review.md')
  if (!existsSync(review)) continue
  const text = readFileSync(review, 'utf8')
  const verdict = /\b(PASS|FAIL)\b/i.exec(text)?.[1]?.toUpperCase()
  if (verdict !== 'PASS') {
    console.log(`${lane}: review says ${verdict ?? 'no verdict'}, skipped`)
    continue
  }
  if (sh('gh', 'pr', 'list', '--head', branch, '--state', 'all', '--json', 'number', '--jq', 'length') !== '0') continue
  ready++
  console.log(`${lane}: PASS, no PR yet`)
  if (!open) continue
  execFileSync('git', ['-C', root, 'push', '-u', 'origin', branch], { stdio: 'inherit' })
  const title = sh('git', '-C', root, 'log', '-1', '--format=%s', branch)
  const body = `Reviewer verdict (docs/local/evidence/${lane}/review.md):\n\n${text.slice(0, 4000)}\n\nDraft. The owner merges.`
  console.log(sh('gh', 'pr', 'create', '--draft', '--base', 'main', '--head', branch, '--title', title, '--body', body))
}
if (!ready) console.log('No passed lane is waiting for a PR.')
else if (!open) console.log('\nOpen draft PRs with: node scripts/crew-pr.mjs --open')
