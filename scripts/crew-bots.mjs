#!/usr/bin/env node
// Sets up this project's Kiro Crew Bots: three named assistants on this repository's workspace, each with its
// own memory and its own model. See docs/kiroween/kiro-crew.md, "Bots".
//   npm run crew:bots              show what would be created
//   npm run crew:bots -- --apply   create the missing ones; a Bot that exists is left alone
//   npm run crew:bots -- --remove  delete them (Crew keeps their workspace, memory and chats)
// The CLI can set a Bot's name, workspace and model. Its goal is confirmed by the owner on a card in the Crew
// app, and its check-ins and heartbeat are switches only the owner can turn on, so this prints the goal to paste.
import { realpathSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const BOTS = [
  {
    name: 'hauntplan-builder',
    label: 'Hauntplan Builder',
    model: null, // the Crew default (auto)
    job: 'Builds one roadmap item at a time through its spec, in a lane.',
    goal: 'Move `.kiro/roadmap/roadmap.md` toward `north_star.md`. Take the first `ready` row, make a lane with `npm run lane`, work the row through its spec there, and stop at `in review` with `npm run check` passing and a screenshot of the acceptance line.',
    say: 'run the next roadmap item · work the <name> spec',
  },
  {
    name: 'hauntplan-reviewer',
    label: 'Hauntplan Reviewer',
    model: 'claude-sonnet-4.5',
    job: 'Reviews a lane before it is merged. Never edits source.',
    goal: 'Review a lane before merge: read its diff against the spec\'s acceptance criteria and the steering rules, open the app with the Playwright MCP at 1440x900 and 390x844, and answer pass or fail with one reason per finding. Never edit source files.',
    say: 'review lane <name> · check this against the spec',
  },
  {
    name: 'hauntplan-scout',
    label: 'Hauntplan Scout',
    model: 'claude-haiku-4.5',
    job: 'Answers narrow questions about the repository by reading. Never edits.',
    goal: 'Answer one narrow question about this repository by reading it: where something lives, every call site, what a file does. Report in ten lines or fewer with a file:line for each fact. Never edit anything.',
    say: 'where is <thing> · list every place that <does x> · summarise <file>',
  },
]

const crew = (...a) => execFileSync('kirocrew', a, { encoding: 'utf8' })
const fail = (msg) => {
  console.error(`crew-bots: ${msg}`)
  process.exit(1)
}
const args = process.argv.slice(2)
const root = realpathSync(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim() + '/..')

// the first column of a `kirocrew ... list` table, without the header row or the default marker
const firstColumn = (table) => table.split('\n').slice(1).map((l) => l.trim().split(/\s+/)).filter((c) => c[0])
let workspaces, existing
try {
  workspaces = firstColumn(crew('workspace', 'list'))
  existing = new Set(firstColumn(crew('agent', 'list')).map((c) => c[0]))
} catch {
  fail('kirocrew is not installed or its gateway is not running (kirocrew doctor)')
}
// Bots share the workspace Crew already has for this folder; the CLI cannot make one outside Crew's data home
const workspace = workspaces.find((c) => c.at(-1) === root)?.[0]
if (!workspace) fail(`Crew has no workspace for ${root}. Open this folder once in the Crew app, then run this again.`)

if (args.includes('--remove')) {
  for (const b of BOTS) {
    if (!existing.has(b.name)) continue
    crew('agent', 'delete', b.name)
    console.log(`removed ${b.name}`)
  }
  process.exit(0)
}

const apply = args.includes('--apply')
console.log(`Crew workspace: ${workspace} (${root})\n`)
for (const b of BOTS) {
  const there = existing.has(b.name)
  if (apply && !there) {
    crew('agent', 'create', '--name', b.name, '--display-name', b.label, '--workspace', workspace, ...(b.model ? ['--model', b.model] : []))
  }
  console.log(`${there ? 'exists ' : apply ? 'created' : 'missing'}  ${b.label} (${b.name}), model ${b.model ?? 'Crew default'}`)
  console.log(`         ${b.job}`)
  console.log(`         goal to confirm in the app: ${b.goal}`)
  console.log(`         say: ${b.say}\n`)
}
if (!apply) console.log('Nothing was changed. Run with --apply to create the missing Bots.')
else console.log('Open each Bot in the Crew app and give it its goal; it puts the goal on a card for you to confirm.\nCheck-ins and the heartbeat stay off until you switch them on: each wake uses credits.')
