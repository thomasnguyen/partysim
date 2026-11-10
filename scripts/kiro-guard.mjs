#!/usr/bin/env node
// Repo hygiene for a public repo that must keep .kiro committed and private data out.
// Run by the Kiro Stop hook (.kiro/hooks/finish-check.json) and fine to run by hand.
// Exit 1 with a reason on stderr; the hook forwards it to the agent.
import { readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const problems = []
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim()

// 1. .kiro must never be ignored.
if (existsSync('.gitignore')) {
  const lines = readFileSync('.gitignore', 'utf8').split('\n').map((l) => l.trim())
  const bad = lines.filter((l) => l && !l.startsWith('#') && /(^|\/)\.kiro(\/|$)/.test(l) && !l.startsWith('!'))
  if (bad.length) problems.push(`.gitignore ignores .kiro: ${bad.join(', ')}`)
}
try {
  const ignored = git('check-ignore', '-q', '.kiro') === '' ? 'ignored' : ''
  if (ignored) problems.push('.kiro is ignored by git')
} catch { /* exit 1 = not ignored, which is what we want */ }
// a broad rule (node_modules/, *.log) can still hide a folder inside .kiro; nothing in it may be ignored
const hidden = git('ls-files', '--others', '--ignored', '--exclude-standard', '--directory', '.kiro')
if (hidden) problems.push(`ignored inside .kiro (move it out of .kiro): ${hidden.split('\n').join(', ')}`)

// 2. No tracked env files or private folders.
const tracked = git('ls-files').split('\n')
for (const f of tracked) {
  if (/(^|\/)\.env(\..+)?$/.test(f) && !f.endsWith('.env.example')) problems.push(`tracked env file: ${f}`)
  if (/^docs\/local\//.test(f)) problems.push(`tracked private file: ${f}`)
}

// 3. No obvious secret in the working tree's tracked text files (cheap regexes, same as the pre-push guard).
const SECRETS = [/\bsk-[A-Za-z0-9_-]{20,}/, /\bAKIA[0-9A-Z]{16}\b/, /\bgh[opsu]_[A-Za-z0-9]{30,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/]
for (const f of tracked) {
  if (!/\.(ts|tsx|js|mjs|json|md|css|html|yml|yaml|toml|env\.example)$/.test(f) || /package-lock\.json$/.test(f)) continue
  if (!existsSync(f)) continue
  const text = readFileSync(f, 'utf8')
  for (const re of SECRETS) if (re.test(text)) problems.push(`${f}: looks like a secret`)
}

if (problems.length) {
  console.error('kiro guard:\n  ' + problems.join('\n  '))
  process.exit(1)
}
console.log('kiro guard: clean')
