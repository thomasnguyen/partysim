#!/usr/bin/env node
// Refuses an agent's write to a protected file before it happens. Run by the Kiro PreToolUse hook
// (.kiro/hooks/protect-paths.json) on write tools; costs no credits.
// Exit 2 with a reason on stderr denies the tool call; exit 0 allows it.
// Fails open on input it cannot read: a broken guard must not block every write, and both files have a second
// line of defence (the roadmap rule in steering; .gitignore and kiro-guard for env files).
import { readFileSync } from 'node:fs'

const PROTECTED = [
  [/(^|\/)\.kiro\/roadmap\/north_star\.md$/, 'the north star is read-only for agents; propose the change to the owner instead'],
  [/(^|\/)\.env(\.[^/]*)?$/, 'env files hold secrets; ask the owner to change them'],
]
const ALLOWED = /(^|\/)\.env\.example$/

// A write tool names its target under a key such as path, file_path or filePath. Only those keys are read, never
// the text being written, so a file that merely mentions a protected path is not refused.
const isPathKey = (k) => /(path|paths|filename)$/i.test(k) || /^(file|target_file|targetFile)$/.test(k)
const isPath = (v) => typeof v === 'string' && v.length < 1024 && !v.includes('\n')

function targets(node, out) {
  if (Array.isArray(node)) {
    for (const v of node) targets(v, out)
  } else if (node !== null && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (isPathKey(k)) out.push(...(Array.isArray(v) ? v : [v]).filter(isPath))
      else targets(v, out)
    }
  }
  return out
}

let event
try {
  event = JSON.parse(readFileSync(0, 'utf8'))
} catch {
  process.exit(0)
}

for (const target of targets(event, [])) {
  const p = target.replaceAll('\\', '/')
  if (ALLOWED.test(p)) continue
  for (const [pattern, why] of PROTECTED) {
    if (pattern.test(p)) {
      console.error(`kiro protect: refused a write to ${target}: ${why}`)
      process.exit(2)
    }
  }
}
