#!/usr/bin/env node
// Registers this project's Kiro Crew schedule: a zero-credit check every 2 h, the big build nightly, one P2 backlog row
// an hour, the Reviewer every 2 h and a Scout brief three times a day, each bound to its Bot. Replaces the weekly jobs. See docs/kiroween/kiro-crew.md, "Nightly".
//   node scripts/crew-nightly.mjs                     show the jobs
//   node scripts/crew-nightly.mjs --apply             (re)register them; removes the weekly ones
//   node scripts/crew-nightly.mjs --apply --builder-model glm-5
//   node scripts/crew-nightly.mjs --apply --only hauntplan:nightly-p2   (re)register one job, leave the others alone
//   node scripts/crew-nightly.mjs --remove            remove the nightly jobs
// Every agent wake uses Kiro credits; the check job uses none. Jobs auto-pause after two failures in a row.
import { execFileSync } from 'node:child_process'
import { readFileSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = args.indexOf(name)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const root = realpathSync(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim() + '/..')
const TZ = 'America/Los_Angeles'
const builderModel = flag('--builder-model', 'claude-haiku-5.5')

// Kiro wrote these commits, so they say so (lanes.md: credit Kiro only for what Kiro wrote)
const CREDIT = `End every commit message you write with a blank line and then: Built by Kiro (Frankenstein, ${builderModel}).`

const NO_GO = 'Do not push, merge, deploy, publish, read secrets, make paid external API calls, or mark a roadmap row done.'

const JOBS = [
  {
    key: 'hauntplan:nightly-check',
    name: 'Crypt Keeper (check, every 2h)',
    cron: '30 */2 * * *',
    // Crew refuses $(...) in a cron command, so the logic lives in the script
    command: `sh ${root}/scripts/nightly-check.sh`,
    timeout: 1200,
  },
  {
    key: 'hauntplan:nightly-builder',
    name: 'Frankenstein (builder): the big build',
    cron: '0 1 * * *',
    agent: 'hauntplan-builder',
    model: builderModel,
    timeout: 7200,
    message: [
      'Read AGENTS.md, ARCHITECTURE.md, .kiro/steering/lanes.md and .kiro/roadmap/roadmap.md.',
      'Pick one roadmap row: the first `ready` or `specified` row that no lane owns (`npm run lane -- --list`, `git branch --list "lane/*"`); if there is none, the first `idea` row of Phase 4, then Phase 5.',
      'Grep the code first: if the row is already built, tick its spec boxes and set it to `in review` in a lane, commit, report, and pick the next row.',
      'Make a fresh lane with `npm run lane -- <short-name>` and work only inside it. If the row has no spec, write requirements.md (EARS), design.md and tasks.md under .kiro/specs/<short-name>/ and commit them.',
      'Right after making the lane, before changing code, record the screen the row is about: `node scripts/shots.mjs --url "<path>" --click <testid> --only before` (repeat --click or --eval in order; add --phone for a phone row). It runs its own server: never start a dev server yourself.',
      'Then build it with the Task Runner from inside the lane: `kirocrew run .kiro/specs/<short-name>/tasks.md --name hauntplan-<short-name> --timeout 5400`.',
      'When it works, run `node scripts/shots.mjs` with no options. It reuses the saved screen and writes before.png, after.png and compare.png under docs/local/evidence/<lane>/. Open compare.png: the after half must show the acceptance line. If it does not, fix and run it again.',
      'Set the row to `in review` in the lane and commit.',
      CREDIT,
      NO_GO,
      'Report in ten lines or fewer: the row, the lane, the commits, the evidence path, what you did not verify.',
    ].join(' '),
  },
  {
    key: 'hauntplan:nightly-p2',
    name: 'Frankenstein (builder): a stitch every 15 min (P1, then P2)',
    // every 15 minutes, one backlog row per run, p1.md before p2.md (a run takes 3 to 10 minutes; a late run that
    // overlaps the next is safe, because each picks a row no lane owns yet); 55 minutes so a run never overlaps the next (Crew has no overlap guard)
    cron: '5,20,35,50 * * * *',
    agent: 'hauntplan-builder',
    model: builderModel,
    timeout: 1500,
    message: [
      'Read AGENTS.md and .kiro/steering/lanes.md. Run `git fetch -q origin`, then read the two lists as they are on GitHub, which is newer than this checkout: `git show origin/main:.kiro/roadmap/p1.md` and `git show origin/main:.kiro/roadmap/p2.md`.',
      'Take the first `ready` row of p1.md that no lane owns (`npm run lane -- --list`); if p1.md has none, the first such row of p2.md. Its brief is .kiro/roadmap/p1/<row id>.md or .kiro/roadmap/p2/<row id>.md, beside the list it came from (read it with `git show origin/main:<path>` too). If its After line names a row, that row must be on main: its line in origin/main\'s list says `in review` or `done`; if not, skip to the next row. If no row is left in either list, say so and stop.',
      'Follow the brief exactly: its shots commands, its Steps in order, its Check. Touch only the files it lists. Make no design choice the brief does not make. If a Stop and set blocked condition is met, do that.',
      'Grep the code first: if it is already built, set the row to `in review` in a lane with a note and stop.',
      'Make a lane `npm run lane -- <row id>`. No new dependency, and no convex/ files unless the brief says so; if the row needs something the brief does not allow, set it to `blocked` with one line why and stop.',
      'Before changing code, run the brief\'s before shots exactly as written, adding to each: `--focus <data-testid or CSS selector of the thing that changes>` and `--note "<one line: what the viewer should see change>"`; add `--same` to a shot whose point is that nothing changes. They run their own server: never start a dev server yourself.',
      'When done: `npm run check`, then the brief\'s after shots. Open each compare png under docs/local/evidence/<lane>/ and check what the brief lists. Set the row to `in review` in its list (p1.md or p2.md) in the lane, commit, and report in the brief\'s Report format. For evidence, paste the output of `ls docs/local/evidence/<lane>/`: name only files that list shows, and if a compare png is missing run `node scripts/shots.mjs --compare` (add `--tag <name>` for each tag).',
      CREDIT,
      NO_GO,
      'Report in five lines or fewer: the row, the lane, the commit, the evidence path, what you did not verify.',
    ].join(' '),
  },
  {
    key: 'hauntplan:nightly-reviewer',
    name: 'Grim Reaper (reviewer): judgment',
    // every 30 minutes keeps up with the builder (three lanes a run)
    cron: '25,55 * * * *',
    agent: 'hauntplan-reviewer',
    timeout: 1500,
    message: [
      'Run `node scripts/crew-pr.mjs --needs-review`. It prints the lanes to review, newest first (worktree at .claude/worktrees/<lane>, branch lane/<lane>). Skip, without opening it, any lane whose id has no brief on GitHub (`git show origin/main:.kiro/roadmap/p1/<id>.md` or `p2/<id>.md` prints nothing): those belong to other sessions. Review the first three backlog lanes it prints, in that order, and no others.',
      'For each: read its acceptance (the spec, or its row in .kiro/roadmap/p1.md or p2.md and its brief .kiro/roadmap/p1/<id>.md or p2/<id>.md) and the diff against main, and run `npm run check` inside the lane.',
      'Then inside the lane run `node scripts/shots.mjs` (it reuses the Builder\'s saved screen; if there is none, pass --url and --click for the acceptance moment) and `node scripts/shots.mjs --phone --tag phone --url "<same path>"`. Open compare.png and compare-phone.png: the after half must show the acceptance, and nothing else in the frame may be worse than before.',
      'Write the verdict to docs/local/evidence/<lane>/review.md: its first line is PASS or FAIL, never HOLD (the owner wants a PR for every lane that passes; publishing is the Ferryman\'s job, not yours), then one line per finding with file:line and the screenshot it shows in (compare.png or compare-phone.png).',
      'Never edit source files and never commit. ' + NO_GO,
      'If you cannot run commands (no shell), start your reply with BLOCKED and stop: do not guess a verdict.',
      'If no lane needs review, say so and stop.',
    ].join(' '),
  },
  {
    key: 'hauntplan:ferryman',
    name: 'Ferryman (PRs, every 30 min)',
    // 15 minutes after the Reviewer (:25 and :55, done within 10 min): carries each PASS lane across as a PR, ready for review, with
    // before and after pictures. Shell only, no credits, never merges; pushes go through the pre-push leak guard.
    cron: '10,40 * * * *',
    command: `node ${root}/scripts/crew-pr.mjs --open`,
    timeout: 600,
  },
  {
    key: 'hauntplan:nightly-scout',
    name: 'Raven (scout): the brief',
    cron: '30 7,12,17 * * *',
    agent: 'hauntplan-scout',
    timeout: 900,
    message: [
      'Brief, read only, files only (run no commands). Report only what changed since the last brief; if nothing changed, reply `No change` and stop.',
      '1. Last night: each lane folder under .claude/worktrees/ with its spec tasks.md progress and its docs/local/evidence/<lane>/review.md verdict, and /tmp/hauntplan-nightly-vite.log if the check failed.',
      '2. Stale rows: any row in .kiro/roadmap/roadmap.md whose status disagrees with its spec tasks.md or the code (for example `specified` while every task is built).',
      '3. The one thing the owner should look at or merge first.',
      'Ten lines or fewer, a file reference for each fact.',
    ].join(' '),
  },
  {
    key: 'hauntplan:zombie',
    name: 'Zombie (guest tester): the morning haunt',
    // once a day, and after every deploy (scripts/deploy-pages.sh triggers it): the walk is a free script, the
    // judging is one short Haiku turn
    cron: '15 9 * * *',
    agent: 'hauntplan-zombie',
    timeout: 900,
    message: [
      'Haunt the live invite: run `node scripts/zombie-guest.mjs`, then judge it as your agent prompt says and write report.md beside the run.',
      'If the walk could not open the guest page, say so in one line and stop.',
      NO_GO,
    ].join(' '),
  },
]
const OLD = ['hauntplan:weekly-scout', 'hauntplan:weekly-builder', 'hauntplan:weekly-reviewer']

const crew = (...a) => execFileSync('kirocrew', a, { encoding: 'utf8' }).trim()
const remove = (key) => {
  try {
    crew('cron', 'remove', '--managed-by', key)
    console.log(`removed ${key}`)
  } catch {
    // not registered
  }
}

// --only <key>: touch that one job; a paused job stays paused unless it is the one named
const only = flag('--only', null)
if (only && !JOBS.some((j) => j.key === only)) {
  console.error(`no job ${only}; keys: ${JOBS.map((j) => j.key).join(', ')}`)
  process.exit(1)
}
const picked = only ? JOBS.filter((j) => j.key === only) : JOBS

if (args.includes('--remove')) {
  picked.forEach((j) => remove(j.key))
  process.exit(0)
}
if (!args.includes('--apply')) {
  for (const j of JOBS) console.log(`${j.cron} ${TZ}  ${j.name}  ${j.agent ?? 'shell, no credits'}${j.model ? ` on ${j.model}` : ''}`)
  console.log('\nNothing was changed. Run with --apply to register these and remove the weekly jobs.')
  process.exit(0)
}

;[...(only ? [] : OLD), ...picked.map((j) => j.key)].forEach(remove)
for (const j of picked) {
  const base = ['cron', 'add', j.name, j.message ?? '', '--cron', j.cron, '--timezone', TZ, '--managed-by', j.key, '--auto-pause-after', '2']
  const kind = j.command
    ? ['--command', j.command, '--timeout', String(j.timeout - 10), '--timeout-secs', String(j.timeout), '--no-persistent-session', '--minimal-context']
    : ['--agent', j.agent, '--project-path', root, '--approval-mode', 'auto', '--timeout-secs', String(j.timeout), '--no-persistent-session', ...(j.model ? ['--model', j.model] : [])]
  const added = crew(...base, ...kind)
  console.log(`added ${added}  ${j.name}`)
  // deliver an agent job's results into its Bot's chat thread, so each run shows on the Bot, not only the Schedule page
  const id = /Added job: (\w+)/.exec(added)?.[1]
  const thread = j.agent ? botThread(j.agent) : undefined
  if (id && thread) {
    crew('cron', 'adopt', id, '--session-of', thread)
    console.log(`  reports to ${j.agent}'s thread`)
  }
}

// the Bot's dashboard thread, from Crew's session map (dashboard:member-<agent>.memory-...); absent until the Bot has chatted once
function botThread(agent) {
  try {
    const map = JSON.parse(readFileSync(join(homedir(), '.kiro/crew/session_map.json'), 'utf8'))
    return Object.keys(map).find((k) => k.startsWith(`dashboard:member-${agent}.`))
  } catch {
    return undefined
  }
}
