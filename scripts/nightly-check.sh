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

# Clean up any existing process on our port
PORT=5297
lsof -ti:$PORT | xargs kill -9 2>/dev/null || true
sleep 1

node node_modules/vite/bin/vite.js --port $PORT --strictPort >/tmp/hauntplan-nightly-vite.log 2>&1 &
vite=$!
trap 'kill $vite 2>/dev/null' EXIT

# Wait for server to start - check log for readiness
for i in $(seq 1 30); do
  if grep -q "ready in" /tmp/hauntplan-nightly-vite.log 2>/dev/null; then
    break
  fi
  sleep 1
done

node .kiro/skills/perf/scripts/probe.mjs "http://localhost:$PORT/?perf" --guests 10,25,50

# Before/after screenshots for any lane whose Builder recorded a screen but ran out of time before the after shot
node "$root/scripts/shots.mjs" --pending || true
