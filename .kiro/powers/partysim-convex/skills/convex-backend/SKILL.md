---
name: convex-backend
description: Answer questions about PartySim's Convex backend (tables, schema, function signatures, recent logs) from the live dev deployment before writing or changing anything in convex/.
---

# Read the Convex backend before you touch it

The tools come from Convex's own MCP server, started against this project's **dev** deployment (the one in
`.env.local`). Production is never reachable from this power: the server runs without
`--dangerously-enable-production-deployments`, and the tools that write or read secrets (`run`, `env*`) are
switched off.

## When to use it

- Before editing `convex/`: check what the deployment really has (`tables`, `functionSpec`), not what you
  remember. Then read `convex/_generated/ai/guidelines.md`.
- When a guest-side doc shape changes: compare `src/party/seed.ts` and `src/party/contest.ts` with the
  validators the deployment reports (ARCHITECTURE.md, "Party record shape").
- When something fails in the app: `logs` for the last calls, `status` to confirm which deployment answered.

## Steps

1. `status` with the workspace as the project directory. Confirm the deployment is the dev one.
2. `tables` for the schema and indexes; `functionSpec` for each public function's arguments and return.
3. Only if a question needs rows: `data` or `runOneoffQuery`, a few rows, and never paste a row into a
   commit, a doc or a reply that leaves this machine.
4. Answer with the function or table names and where they live in `convex/`.

## Never

- Deploy (`npx convex deploy`) or point the server at `prod`.
- Write data. There is no tool for it here on purpose; ask the owner.
