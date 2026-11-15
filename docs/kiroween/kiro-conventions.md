# Kiro conventions, as of 2026-11-08

What the current Kiro docs say the `.kiro/` folder should look like, and how this repo follows it. Sources
are the pages on kiro.dev as updated in October and November 2026; the docs win over this summary.

## Steering (`.kiro/steering/*.md`)

- Three foundation files, always on: `product.md`, `tech.md`, `structure.md`. The IDE can generate them;
  ours are hand-written from `docs/SPEC.md`, `DESIGN.md` and the code.
- Front matter must be the very first bytes of the file. Four inclusion modes:
  `always` (default), `fileMatch` + `fileMatchPattern` (string or array of globs), `manual` (used as
  `#name` or a `/name` slash command), `auto` + required `name` and `description` (Kiro loads it when the
  request matches the description, like a skill).
- Live file references: `#[[file:path]]` on every surface; CLI V3 adds `#[[file:path:12-28]]` and
  `#[[folder:dir]]`. We pull `DESIGN.md` and `.design/vetoes.md` into `design.md` this way so they never
  drift.
- `AGENTS.md` at the root (and in subfolders) is read as always-on steering with no inclusion modes.
- Custom agents do not get steering automatically; add `file://.kiro/steering/**/*.md` to `resources`.
- Best practice: one domain per file, say why not just what, examples over adjectives, no secrets.
  Source: https://kiro.dev/docs/steering/ (updated 2026-10-02).

Ours: `product`, `tech`, `structure`, `lanes` (always) · `design` (fileMatch tsx/css/html) · `sim` (fileMatch
`src/sim/**`, Crowd) · `perf` (fileMatch scene/trailer) · `features` and `private-data` (auto) · `verify`
(manual, `/verify`).

## Specs (`.kiro/specs/<feature>/`)

- Three files: `requirements.md` (user stories + EARS acceptance criteria), `design.md` (architecture,
  data, errors, correctness), `tasks.md` (checkbox plan). Bugfix specs use `bugfix.md` in place of
  requirements. Quick Spec writes all three in one pass with no approval gates.
- EARS: `WHEN <event> THE SYSTEM SHALL <behaviour>`; unchanged behaviour is written
  `WHEN <condition> THEN the system SHALL CONTINUE TO <existing behaviour>`; `WHILE` for ongoing states.
- Tasks are a numbered checkbox list at most two levels deep, sub-tasks as `1.1`, each with sub-bullets and
  a `_Requirements: 1.1, 2.3_` line; `- [ ]*` marks an optional task. Kiro builds a dependency graph from
  the list and runs independent tasks in waves. "Sync Files" re-derives tasks after requirements change and
  marks tasks already implemented.
- Property-based testing ("Correctness") derives properties from EARS lines; IDE only. One spec per
  feature, not one per codebase; reference a spec in chat with `#spec`.
  Sources: https://kiro.dev/docs/specs/ , https://kiro.dev/docs/specs/best-practices/ .

Ours: `shared-party-record` (Convex behind the existing `PartyDb` contract) and `invite-title-cards`
(the guest's name on the trailer, fitting any name). Both are unstarted plans for Kiro to execute.

## Hooks (`.kiro/hooks/*.json`)

- Current schema (IDE 1.0, CLI V3): `{ "version": "v1", "hooks": [ { name, description?, trigger,
  matcher?, action: { type: "command" | "agent", command | prompt }, timeout?, enabled?, confirm? } ] }`.
  Any kebab-case `.json` filename; several hooks per file; global hooks in `~/.kiro/hooks/` on CLI V3.
- Triggers (PascalCase): `SessionStart`, `Stop`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`,
  `PostFileCreate`, `PostFileSave`, `PostFileDelete`, `PreTaskExec`, `PostTaskExec`. File triggers match a
  regex against the path; tool triggers match a tool selector or regex. A command exiting 2 blocks
  `PreToolUse`, `UserPromptSubmit` and `PreTaskExec`; exit 0 stdout goes into the agent's context, other
  exits send stderr to the agent as an error. Command hooks cost no credits; agent hooks do.
- The old `.kiro.hook` `when`/`then` files (`fileEdited`, `userTriggered`...) are legacy; the IDE
  migrates them. `userTriggered` has no equivalent; use a manual steering file instead.
  Sources: https://kiro.dev/docs/hooks/ (2026-10-21), https://kiro.dev/docs/ide/whats-new-v1/hooks .

Ours: `ui-saves` (count UI saves), `lint-on-save` (oxlint), `finish-check` (build + repo guard on `Stop`,
build after each spec task), `sample-content` (agent re-checks invented names when a seed file changes),
`protect-paths` (`PreToolUse` on write tools: refuses a write to the north star or an env file).

## Custom agents (`.kiro/agents/*.json` or `.md`)

- Fields: `name`, `description`, `prompt` (inline or `file://`), `model`, `tools` (`read`, `write`,
  `shell`, `web`, `subagent`, `subagent/<name>`, `@server`, `@mcp`, `*`), `resources` (`file://` loaded at
  start, limit 32 files / 100k chars; `skill://` loaded on demand), `permissions.rules`
  (`capability` in fs_read, fs_write, shell, web_fetch, web_search, mcp, subagent, skill...; `match` globs;
  `effect` allow / ask / deny), `hooks`, `mcpServers`, `includeMcpJson`, `welcomeMessage`.
  `allowedTools`, `toolsSettings`, `toolAliases` and `keyboardShortcut` are CLI 2.x and ignored by V3.
  Source: https://kiro.dev/docs/custom-agents/configuration-reference/ (2026-11-06).

Ours: `builder` (everyday), `design-lead` (orchestrates), `designer` and `design-critic` (sub-agents),
`scout` (read-only reader on a small model, for fan-out research).

## Skills (`.kiro/skills/<name>/SKILL.md`)

- Open Agent Skills standard. Front matter `name` (must equal the folder, lowercase-hyphen, max 64) and
  `description` (max 1024, the matcher); optional `license`, `compatibility`, `metadata`. Only name and
  description load at start; the body loads on activation; `scripts/`, `references/`, `assets/` on demand.
  Source: https://kiro.dev/docs/skills/ (2026-10-21).

Ours: `eye-candy`, `design-lead`, `impeccable`.

## Powers and MCP

- Workspace MCP config is `.kiro/settings/mcp.json`: `mcpServers.<name>.{command,args,env,disabled,
  autoApprove,disabledTools}` or `{url,headers}`. Use `${VAR}` for anything secret.
- Powers are now Agent Plugins (`plugin.json`, `skills/`, optional `mcp.json`); the older `POWER.md` form
  still installs. Sources: https://kiro.dev/docs/mcp/configuration/ , https://kiro.dev/docs/powers/ .

Ours: Playwright MCP (headless, 1440x900) for verify-by-looking screenshots.

## One copy of everything (how this repo keeps Kiro and Claude in step)

Nothing is cloned by hand, so nothing drifts. Each kind of instruction has one real copy, and the other tool
reads it through a reference:

| Kind | The one copy | Kiro reads it | Claude Code reads it |
|---|---|---|---|
| Always-on rules | `.kiro/steering/product.md`, `tech.md`, `structure.md` | natively | `@` imports in `CLAUDE.md` |
| Entry point | `AGENTS.md` | always-on steering | `@AGENTS.md` in `CLAUDE.md` |
| Architecture map | `ARCHITECTURE.md` | `features.md` steering (`auto`) | `@ARCHITECTURE.md` |
| Feature map | `docs/FEATURES.md` | `features.md` steering (`auto`) | read on demand (linked from `structure.md`) |
| Skills | `.kiro/skills/<name>/` (real files, so GitHub shows them) | natively, and `skill://` in agents | `.claude/skills/<name>` is a symlink; `.agents/skills/<name>` too |
| Area rules (sim, perf) | the skill's `SKILL.md` | `sim.md` / `perf.md` steering (`fileMatch`) carries the short rules used during the change | the skill |
| Convex API rules | `convex/_generated/ai/guidelines.md` (generated by Convex) | `convex.md` steering includes it | linked from `AGENTS.md` |

`scripts/check-agent-files.mjs` enforces this: a skill copied instead of linked, steering with bad front
matter, a `fileMatch` glob that matches nothing, a missing `#[[file:]]` target, an agent resource that
matches nothing, or any repo path in backticks in the agent docs that no longer exists. It runs in
`npm run lint`, on save of any agent file (Kiro `PostFileSave` hook) and when a Kiro agent stops.

A few personal skills stay under `.claude/skills/` and out of git; `.git/info/exclude` lists them, and the checker skips whatever git excludes.
