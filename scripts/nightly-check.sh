#!/bin/sh
# The nightly zero-credit check: npm run check and the perf probe on committed main, in its own detached worktree,
# so another session's uncommitted work never decides the result. Run by the Crew job from scripts/crew-nightly.mjs.
set -e
root=$(cd "$(dirname "$0")/.." && pwd)
lane="$root/.claude/worktrees/nightly"
[ -d "$lane" ] || git -C "$root" worktree add -q --detach "$lane" main
cd "$lane"
git checkout -q --detach main
npm ci --silent
npm run check

node node_modules/vite/bin/vite.js --port 5297 --strictPort >/tmp/hauntplan-nightly-vite.log 2>&1 &
vite=$!
trap 'kill $vite 2>/dev/null' EXIT
sleep 10
node .kiro/skills/perf/scripts/probe.mjs 'http://localhost:5297/?perf' --guests 10,25,50
