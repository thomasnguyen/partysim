#!/usr/bin/env node
// Keeps the agent files true: one copy of every rule and skill, and no doc pointing at a file that is gone.
// Run by `npm run lint` and the Kiro Stop hook. Exit 1 with the problems on stderr.
//
// The layout it enforces (see docs/kiroween/kiro-conventions.md, "One copy of everything"):
// - skills live in .kiro/skills/<name>; .claude/skills and .agents/skills hold symlinks to them
// - steering front matter is valid, every fileMatch glob matches a file, every #[[file:...]] exists
// - every repo path quoted in backticks in the agent docs exists
import { existsSync, globSync, lstatSync, readFileSync, readdirSync, readlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

const problems = []
const bad = (msg) => problems.push(msg)
const read = (f) => readFileSync(f, 'utf8')

// personal skills are real folders under .claude/skills that git excludes (.git/info/exclude); ask git, never list them
const isLocalOnly = (p) => { try { execFileSync('git', ['check-ignore', '-q', p], { stdio: 'ignore' }); return true } catch { return false } }

// ---- 1. skills: one real copy in .kiro/skills, links elsewhere
const kiroSkills = readdirSync('.kiro/skills').filter((n) => lstatSync(join('.kiro/skills', n)).isDirectory())
for (const n of kiroSkills) {
  const f = join('.kiro/skills', n, 'SKILL.md')
  if (!existsSync(f)) { bad(`${f} is missing`); continue }
  const fm = read(f).match(/^---\n([\s\S]*?)\n---/)
  const name = fm?.[1].match(/^name:\s*(.+)$/m)?.[1].trim()
  if (name !== n) bad(`${f}: front matter name "${name}" must equal the folder "${n}"`)
  if (!fm?.[1].match(/^description:/m)) bad(`${f}: front matter needs a description`)
  if (!existsSync(join('.claude/skills', n))) bad(`.claude/skills/${n} is missing: link it to ../../.kiro/skills/${n} so Claude sees it`)
}
for (const dir of ['.claude/skills', '.agents/skills']) {
  if (!existsSync(dir)) continue
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (isLocalOnly(p)) continue
    if (!lstatSync(p).isSymbolicLink()) { bad(`${p} is a copy: move it to .kiro/skills/${n} and symlink it (one copy of every skill)`); continue }
    const target = resolve(dir, readlinkSync(p))
    if (target !== resolve('.kiro/skills', n) || !existsSync(target)) bad(`${p} must link to .kiro/skills/${n}`)
  }
}

// ---- 2. steering
const exists = (p) => existsSync(p) || existsSync(join('src', p))
for (const f of globSync('.kiro/steering/*.md')) {
  const text = read(f)
  if (text.startsWith('---')) {
    const fm = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? ''
    const mode = fm.match(/^inclusion:\s*(\S+)/m)?.[1] ?? 'always'
    if (!['always', 'fileMatch', 'manual', 'auto'].includes(mode)) bad(`${f}: unknown inclusion "${mode}"`)
    if (mode === 'auto' && !(/^name:/m.test(fm) && /^description:/m.test(fm))) bad(`${f}: auto steering needs name and description`)
    if (mode === 'fileMatch') {
      const raw = fm.match(/^fileMatchPattern:\s*(.+)$/m)?.[1]
      if (!raw) bad(`${f}: fileMatch needs fileMatchPattern`)
      else {
        const globs = raw.trim().startsWith('[') ? JSON.parse(raw) : [raw.trim().replace(/^["']|["']$/g, '')]
        for (const g of globs) if (globSync(g, { exclude: (p) => p.includes('node_modules') }).length === 0) bad(`${f}: fileMatchPattern "${g}" matches no file`)
      }
    }
  } else if (/^\s+---/.test(text)) bad(`${f}: front matter must be the first bytes of the file`)
  for (const [, ref] of text.matchAll(/#\[\[file:([^\]:]+)(?::[\d-]+)?\]\]/g)) if (!existsSync(ref)) bad(`${f}: #[[file:${ref}]] does not exist`)
}

// ---- 3. custom agents and hooks parse, and their file resources exist
for (const f of globSync('.kiro/agents/*.json')) {
  let a
  try { a = JSON.parse(read(f)) } catch (e) { bad(`${f}: ${e.message}`); continue }
  for (const r of a.resources ?? []) {
    const m = r.match(/^(?:file|skill):\/\/(.+)$/)
    if (m && globSync(m[1]).length === 0) bad(`${f}: resource ${r} matches no file`)
  }
}
for (const f of globSync('.kiro/hooks/*.json')) {
  try {
    const h = JSON.parse(read(f))
    if (h.version !== 'v1' || !Array.isArray(h.hooks)) bad(`${f}: expected { "version": "v1", "hooks": [...] }`)
  } catch (e) { bad(`${f}: ${e.message}`) }
}

// ---- 4. every repo path quoted in the agent docs exists
const DOCS = ['AGENTS.md', 'CLAUDE.md', 'ARCHITECTURE.md', 'README.md', 'docs/FEATURES.md', ...globSync('.kiro/steering/*.md'),
  ...kiroSkills.filter((n) => ['sim', 'perf'].includes(n)).map((n) => `.kiro/skills/${n}/SKILL.md`)]
const ROOTS = /^(src|scripts|convex|docs|public|\.kiro|\.claude|\.design)\/|^(sim|scene|ui|layout|party|shop|insight|trailer|editor|state|local|audio|preview|plan)\/|^[A-Z]+\.md$/
for (const f of DOCS) {
  if (!existsSync(f)) { bad(`${f} is missing`); continue }
  const lines = read(f).split('\n')
  lines.forEach((line, i) => {
    for (const [, tok] of line.matchAll(/`([^`\s]+)`/g)) {
      const p = tok.replace(/:\d+(-\d+)?$/, '').replace(/[),.]+$/, '')
      if (!ROOTS.test(p) || /[*<>{}$]|\.\.\./.test(p) || p.startsWith('docs/local')) continue
      // a gitignored path (lanes, local data) exists only on the owner's machine, never in a fresh checkout
      if (!exists(p) && !isLocalOnly(p)) bad(`${f}:${i + 1}: \`${p}\` does not exist`)
    }
  })
}

if (problems.length) {
  console.error(`agent files: ${problems.length} problem${problems.length > 1 ? 's' : ''}\n  ` + problems.join('\n  '))
  process.exit(1)
}
console.log(`agent files: clean (${kiroSkills.length} skills, ${globSync('.kiro/steering/*.md').length} steering files, ${DOCS.length} docs checked)`)
