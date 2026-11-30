#!/usr/bin/env node
// Keeps Kiro specs honest: every task points at a real criterion, every criterion has an owner, and cited paths exist.
//   node scripts/spec-trace.mjs
// Self-contained (Node and git only), so the hooks that run it work in any checkout or worktree.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean)
const names = new Set(files.map((f) => basename(f)))
const exists = (p) => existsSync(join(root, p))
// a citation may be repo-relative, relative to src/, or a bare file name
const existsLoose = (p) => exists(p) || exists('src/' + p) || (!p.includes('/') && names.has(p))
// gitignored or generated places a spec may name without the file being in the repository
const PRIVATE = /^(docs\/local|\.env|\.worktrees\/|dist\b|node_modules\b|\.design\/|\.agents\/)/

// paths a document cites in backticks, the same rule the reviewer applies
function citedPaths(text) {
  const out = new Set()
  for (const [, t] of text.matchAll(/`([^`\n]+)`/g)) {
    const p = t.trim().replace(/[:#]\d[\d-]*$/, '')
    if (/[\s<>*{}$|=()]/.test(p) || /^https?:/.test(p) || p.startsWith('-') || p.startsWith('/') || p.startsWith('~') || p.startsWith('@')) continue
    if (/\//.test(p) ? /^[.\w-]/.test(p) && !/^\d/.test(p) : /^[\w.-]+\.(md|ts|tsx|mjs|js|json|css|html|sh)$/.test(p)) out.add(p)
  }
  return [...out]
}

const specRoot = join(root, '.kiro/specs')
const specs = readdirSync(specRoot).filter((d) => statSync(join(specRoot, d)).isDirectory())
const read = (spec, f) => (existsSync(join(specRoot, spec, f)) ? readFileSync(join(specRoot, spec, f), 'utf8') : null)
const problems = []
for (const spec of specs) {
  const bugfix = read(spec, 'bugfix.md') !== null
  const reqFile = bugfix ? 'bugfix.md' : 'requirements.md'
  for (const f of [reqFile, 'design.md', 'tasks.md']) if (read(spec, f) === null) problems.push(`${spec}: ${f} is missing`)
  const req = read(spec, reqFile) ?? '', design = read(spec, 'design.md') ?? '', tasks = read(spec, 'tasks.md') ?? ''
  // criteria are numbered lines under "Requirement N" headings: N.1, N.2, ...
  const ids = new Set()
  let cur = null
  for (const line of req.split('\n')) {
    const h = line.match(/^#{1,4}\s*Requirement\s+(\d+)/i)
    if (h) { cur = h[1]; continue }
    const c = line.match(/^(\d+)\.\s/)
    if (c && cur) ids.add(`${cur}.${c[1]}`)
  }
  const links = [...tasks.matchAll(/_Requirements?:\s*([^_\n]+)_/g)].flatMap((m) => m[1].split(',').map((s) => s.trim()).filter(Boolean))
  const bad = ids.size ? [...new Set(links.filter((l) => !ids.has(l)))] : []
  if (bad.length) problems.push(`${spec}: task links to requirements that do not exist: ${bad.join(', ')}`)
  for (const id of ids) if (!links.includes(id)) problems.push(`${spec}: no task covers criterion ${id}`)
  for (const p of citedPaths(req + design + tasks)) if (!PRIVATE.test(p) && !existsLoose(p)) problems.push(`${spec}: cited path does not exist: ${p}`)
}

if (problems.length) {
  console.error(`spec trace: ${problems.length} problem${problems.length === 1 ? '' : 's'}`)
  for (const problem of problems) console.error(`- ${problem}`)
  process.exitCode = 1
} else {
  console.log(`spec trace: clean (${specs.length} specs; every task link, criterion owner, and cited path resolves)`)
}
