#!/usr/bin/env node
// Sets up this project's Kiro Crew Bots: eight named assistants on this repository's workspace, each with its
// own memory and its own model. See docs/kiroween/kiro-crew.md, "Bots".
//   npm run crew:bots              show what would be created
//   npm run crew:bots -- --apply   create the missing ones; a Bot that exists is left alone
//   npm run crew:bots -- --remove  delete them (Crew keeps their workspace, memory and chats)
// The CLI sets a Bot's name, workspace and model. Goals are managed separately in Crew, so this prints a
// suggested goal. Check-ins and heartbeat are owner-controlled switches.
import { realpathSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const BOTS = [
  {
    name: 'hauntplan-builder',
    label: 'Frankenstein (builder)',
    model: null, // the Crew default (auto)
    job: 'Builds one roadmap item at a time through its spec, in a lane.',
    goal: `Job: move one roadmap row to \`in review\` in a lane (\`npm run lane\`).\nWon't: push, merge, deploy, mark a row \`done\`, or touch .kiro/roadmap/north_star.md, .env* or docs/local outside evidence/.\nDone: \`npm run check\` passes and a 1440x900 screenshot of the acceptance line is under docs/local/evidence/<lane>/.`,
    agent: 'builder',
    permission: 'Default (Reads and writes in a lane)',
    checkIns: 'off, except a Weekly report',
    say: 'run the next roadmap item · work the <name> spec',
  },
  {
    name: 'hauntplan-reviewer',
    label: 'Grim Reaper (reviewer)',
    model: 'claude-sonnet-4.5',
    job: 'Reviews a lane before it is merged. Never edits source.',
    goal: `Job: say PASS or FAIL for each acceptance line of a named lane.\nWon't: edit source, commit, merge or push; the only files it writes are docs/local/evidence/<lane>/review.md and its screenshots.\nDone: every line has PASS or FAIL with file:line and a screenshot path, and \`npm run check\` was run in the lane.`,
    agent: 'reviewer',
    permission: 'Reads',
    say: 'review lane <name> · check this against the spec',
  },
  {
    name: 'hauntplan-scout',
    label: 'Raven (scout)',
    model: 'claude-haiku-4.5',
    job: 'Answers narrow questions about the repository by reading. Never edits.',
    goal: `Job: answer one narrow question about this repository by reading.\nWon't: edit, run commands, or answer from memory without a file reference.\nDone: ten lines or fewer, a file:line for each fact.`,
    agent: 'scout',
    permission: 'Reads',
    say: 'where is <thing> · list every place that <does x> · summarise <file>',
  },
  {
    name: 'hauntplan-dracula',
    label: 'Dracula (front desk)',
    model: 'glm-5',
    job: 'The one Bot the owner talks to: turns a request into a spec and a roadmap row, then wakes Frankenstein.',
    goal: `Job: turn the owner's request into .kiro/specs/<name>/ (EARS) and a \`ready\` row under "Phase 0 · Tonight's requests", then trigger Frankenstein's job.\nFirst: check the idea is not already a row, spec or lane; then restate it and stop until the owner says yes.\nWon't: act on a request before that yes, write source, mark a row \`done\`, push, merge, deploy, or touch north_star.md.\nDone: the spec and row are committed (those paths only) and the Builder job run id is in the reply.`,
    agent: 'dracula',
    permission: 'Default (writes only specs and the roadmap)',
    say: 'Dracula, the house needs <thing> · what happened tonight?',
  },
  {
    name: 'hauntplan-zombie',
    label: 'Zombie (guest tester)',
    model: 'claude-haiku-4.5',
    job: 'Walks the live guest page on a phone like a first-time guest, records it, and reports where a stranger gets stuck.',
    goal: `Job: run scripts/zombie-guest.mjs on the live site and judge each step as a first-time guest on a phone.\nWon't: edit source or the roadmap, use a party id without "zombie", push or deploy.\nDone: report.md beside the run says SURVIVED or STUMBLED, each finding names its screenshot.`,
    agent: 'zombie',
    permission: 'Reads (writes only its evidence folder)',
    say: 'haunt the invite · haunt <url>',
  },
  {
    name: 'hauntplan-witch',
    label: 'Witch (design lead)',
    model: null, // the Crew default (auto): it directs designers and critics, so it gets the strongest pick
    job: 'Owns the look: sets the direction for a screen, has the Mummy build variants and the Ghost judge them, applies the winner and logs it.',
    goal: `Job: take one screen or visible moment from a direction to a shipped, logged design.\nWon't: override .design/vetoes.md, push, merge, deploy, or touch north_star.md.\nDone: the winning variant is applied in a lane, \`npm run check\` passes, a 1440x900 screenshot is under docs/local/evidence/<lane>/, and .design/decisions.md has the entry.`,
    agent: 'design-lead',
    permission: 'Default (reads and writes in a lane)',
    say: 'Witch, design <screen> · set the direction',
  },
  {
    name: 'hauntplan-mummy',
    label: 'Mummy (designer)',
    model: null,
    job: 'Builds one complete design variant on one angle, in its own folder. Never edits app source.',
    goal: `Job: build one complete design variant on the angle given.\nWon't: edit app source, write outside .design/variants/<name>/, or ask the owner.\nDone: the variant folder holds a CSS override or standalone HTML with real copy, and the reply names the path and the angle in one line.`,
    agent: 'designer',
    permission: 'Default (writes only .design/variants/)',
    say: 'Mummy, wrap up a variant of <screen> as <angle>',
  },
  {
    name: 'hauntplan-ghost',
    label: 'Ghost (design critic)',
    model: 'claude-sonnet-4.5', // a different model from the builders, so its eye is its own
    job: 'Judges design variants it did not build, from their screenshots, and returns a pick. Never edits.',
    goal: `Job: judge the named variants from their screenshots against DESIGN.md and the eye-candy bar.\nWon't: edit anything or ask the owner.\nDone: a pick, a ranking, what works and fails per variant, one idea to steal and one fix before shipping.`,
    agent: 'design-critic',
    permission: 'Reads',
    say: 'Ghost, judge <variant folders> · which one ships?',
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
    // Crew makes every new Bot from its built-in worker and refuses --kiro-agent on create; attach ours after
    crew('agent', 'create', '--name', b.name, '--display-name', b.label, '--workspace', workspace, ...(b.model ? ['--model', b.model] : []))
    crew('agent', 'update', b.name, '--kiro-agent', b.agent, '--display-name', b.label)
  }
  console.log(`${there ? 'exists ' : apply ? 'created' : 'missing'}  ${b.label} (${b.name}), model ${b.model ?? 'Crew default'}`)
  console.log(`         ${b.job}`)
  console.log(`         suggested standing goal:\n${b.goal.split('\n').map((l) => `           ${l}`).join('\n')}`)
  console.log(`         permission mode: ${b.permission}; heartbeat off; check-ins ${b.checkIns ?? 'off'}`)
  console.log(`         say: ${b.say}\n`)
}
if (!apply) console.log('Nothing was changed. Run with --apply to create the missing Bots.')
else console.log('Review each Bot’s standing goal in Crew; this script does not set goals.\nCheck-ins and the heartbeat stay off until you switch them on: each wake uses credits.')
