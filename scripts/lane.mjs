#!/usr/bin/env node
// Makes a lane: one git worktree on its own branch, so agents working in parallel never share a checkout.
//   npm run lane -- <name>                create .claude/worktrees/<name> on branch lane/<name>, ready to run
//   npm run lane -- <name> --no-install   the same, without npm ci
//   npm run lane -- --list
//   npm run lane -- --remove <name>       remove the worktree (git refuses if it holds uncommitted work)
// A new lane gets what git does not carry: .env.local (the Convex dev URL) and the entries of docs/local (the
// private plan, evidence and the status log) as links to the main checkout, and its own node_modules.
import { existsSync, mkdirSync, readdirSync, symlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim()
const fail = (msg) => {
  console.error(`lane: ${msg}`)
  process.exit(1)
}

const args = process.argv.slice(2)
const name = args.find((a) => !a.startsWith('--'))
// the main checkout, even when this runs from inside a lane
const main = resolve(git('rev-parse', '--path-format=absolute', '--git-common-dir'), '..')
const lanes = join(main, '.claude/worktrees')
const laneDirs = () => (existsSync(lanes) ? readdirSync(lanes) : [])

if (args.includes('--list')) {
  const rows = git('worktree', 'list').split('\n').filter((l) => l.includes('/.claude/worktrees/'))
  console.log(rows.length ? rows.join('\n') : 'no lanes')
  process.exit(0)
}

if (!name || !/^[a-z0-9][a-z0-9-]{1,40}$/.test(name)) fail('usage: npm run lane -- <kebab-name> [--no-install] | --list | --remove <name>')
const dir = join(lanes, name)

if (args.includes('--remove')) {
  if (!existsSync(dir)) fail(`${dir} does not exist`)
  // no --force: a lane with uncommitted work is kept, and git says why
  execFileSync('git', ['worktree', 'remove', dir], { stdio: 'inherit' })
  console.log(`lane removed: ${dir} (branch lane/${name} is kept; delete it once merged)`)
  process.exit(0)
}

if (existsSync(dir)) fail(`${dir} already exists`)
const port = 5180 + laneDirs().length
execFileSync('git', ['worktree', 'add', '-b', `lane/${name}`, dir, 'HEAD'], { stdio: 'inherit' })

// docs/local stays a real folder in the lane so the docs/local/ ignore rule covers it; its entries are links
const link = (target, at) => {
  if (existsSync(target) && !existsSync(at)) symlinkSync(target, at)
}
link(join(main, '.env.local'), join(dir, '.env.local'))
const priv = join(main, 'docs/local')
mkdirSync(join(dir, 'docs/local'), { recursive: true })
for (const entry of existsSync(priv) ? readdirSync(priv) : []) link(join(priv, entry), join(dir, 'docs/local', entry))

if (!args.includes('--no-install')) {
  execFileSync('npm', ['ci', '--prefer-offline', '--no-audit', '--no-fund'], { cwd: dir, stdio: 'inherit' })
}

console.log(`
lane ready: ${dir}
  branch   lane/${name}
  dev      cd ${dir} && npm run dev -- --port ${port}
  done     npm run check, then a screenshot under docs/local/evidence/${name}/
  remove   npm run lane -- --remove ${name}`)
