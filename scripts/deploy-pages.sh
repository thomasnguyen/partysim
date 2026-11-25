#!/bin/sh
# Deploys committed main to Cloudflare Pages (partysim.app, project hauntplan-kiro), built against the production Convex backend.
# Builds in its own detached worktree, so uncommitted work in the main checkout never ships.
#   sh scripts/deploy-pages.sh            build and deploy
#   sh scripts/deploy-pages.sh --create   first time only: create the Pages project, then deploy
set -e
PROD_CONVEX=https://abundant-jay-632.convex.cloud
PROJECT=hauntplan-kiro
root=$(cd "$(dirname "$0")/.." && pwd)
lane="$root/.claude/worktrees/deploy"
[ -d "$lane" ] || git -C "$root" worktree add -q --detach "$lane" main
cd "$lane"
git checkout -q --detach main
echo "deploying $(git log -1 --oneline)"
npm ci --silent
VITE_CONVEX_URL=$PROD_CONVEX npm run build
grep -lq abundant-jay-632 dist/assets/*.js || { echo "build is not pointed at prod Convex"; exit 1; }

[ "$1" = "--create" ] && npx wrangler pages project create "$PROJECT" --production-branch main
npx wrangler pages deploy dist --project-name "$PROJECT" --branch main --commit-hash "$(git rev-parse HEAD)" --commit-dirty=false

# After a deploy the Zombie walks the live invite on a phone (free script, then one short Haiku review). Never fails the deploy.
zombie=$(kirocrew cron list 2>/dev/null | awk '/managed by: hauntplan:zombie/ { print id } { id = $2 }' | head -1)
[ -n "$zombie" ] && kirocrew cron trigger "$zombie" >/dev/null 2>&1 && echo "Zombie is haunting the new deploy (Crew job $zombie)" || echo "Zombie not triggered: run node scripts/crew-nightly.mjs --apply once"
