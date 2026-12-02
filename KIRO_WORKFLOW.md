# Working with Kiro in this repo

Everything Kiro reads is under `.kiro/` and is checked in, so cloning the repo gives you the same setup. Nothing under `.kiro/` is ignored by git, and it holds configuration only, no application code.

## Layout

| Path | What it is | Loaded |
|---|---|---|
| `.kiro/steering/*.md` | project rules | `product`, `tech`, `structure` always. `style`, `testing`, `security` only when you touch matching files |
| `<module>/AGENTS.md` | module boundaries and commands for `web/`, `backend/`, `infra/`, `tools/` | with the module's files |
| `.kiro/specs/<feature>/` | `requirements.md` (EARS) then `design.md` then `tasks.md` | on demand |
| `.kiro/specs/security/rules.md` | one list of every `SEC-` / `SEM-` clause | on demand |
| `.kiro/hooks/*.json` | automatic checks, hook schema `v1` | by event |
| `.kiro/agents/*.json` | `builder`, `reviewer`, `asset-pipeline` | `kiro-cli chat --agent <name>` |
| `.kiro/skills/*/SKILL.md` | task playbooks (`asset-pipeline`, `pr-review`, `property-testing`) | name and description at start, body when used |
| `.kiro/settings/mcp.json` | GitHub and AWS documentation MCP servers | at start |
| `powers/3d-asset-pipeline/` | the asset pipeline as an installable power | after `kiro-cli powers install ./powers/3d-asset-pipeline` |

Custom agents do not pick up steering or skills by themselves, so each agent lists them in `resources`. If you add an agent, copy those lines.

## Steering

Front matter sets when a file loads: `inclusion: always` for short core rules, `inclusion: fileMatch` with `fileMatchPattern` for rules that only matter near certain files. `#[[file:path]]` pulls a live file into context, so the rules point at the real contracts (`backend/src/lib/schema.ts`, `infra/lib/api.ts`, `tools/equipment/catalog-schema.mjs`) instead of copies that go stale. Keep the always-on files short.

## Specs

One folder per feature. Write requirements first, in EARS form:

```
WHEN <event or condition> THE SYSTEM SHALL <behavior>
```

Use `WHILE`, `IF ... THEN` and `WHERE` for state, unwanted behavior and options. Clause ids are stable (`LE-5`, `SEC-013`, `INV-RL-1`) so tests, reviews and commits can cite them. Then write `design.md` (how, and why), then `tasks.md` as a checklist.

- `SEC-` clauses carry a CWE. `SEM-` clauses say who may touch what. Add them while writing requirements, not after.
- `INV-` clauses are invariants that hold for all inputs, each backed by a `*.property.test.ts`.
- A bug gets its own spec folder (see `bugfix-json-repair-literal-markup/`): `bugfix.md` with Current, Expected and Unchanged behavior, then `design.md` and `tasks.md`, and a regression test that fails on the old code.

`node tools/spec-drift-check.mjs` checks that every feature has all three files, that steering references resolve, that requirement lines are EARS, and that the power's skills match `.kiro/skills/`.

## Hooks

| File | Trigger | What it does |
|---|---|---|
| `typecheck-on-save.json` | `PostFileSave` on `.ts` | `npm run typecheck` for all workspaces |
| `agent-stop-checks.json` | `Stop` | `tools/scan-secrets.mjs`, then `tools/spec-drift-check.mjs`. A failure sends the agent back for another turn |
| `subagent-quality-gate.json` | `SubagentStop` | `tools/subagent-gate.mjs` sends a report back if it is empty, contains a key-shaped string, or says tests were not run |
| `spec-task-audit.json` | `PostTaskExecution` | `tools/spec-task-audit.mjs` typechecks and tests only the workspaces with uncommitted changes |

Hooks are plain commands, so they cost no credits. Use `/hooks` in a session to see which ones loaded.

## Agents

- **builder** writes code in `web/`, `backend/`, `infra/`, `tools/`, `docs/`. Asks before touching specs, steering, skills or `.github/`. Cannot write `.env*`, `.git`, hooks, agents or MCP settings. Asks before `git push`. Denied: `sudo`, `rm -rf`, force push, hard reset.
- **reviewer** is read-only. `write` is excluded, every write is denied, and shell is limited to git reads, typecheck, tests and the check scripts. It indexes `docs/` as a knowledge base.
- **asset-pipeline** writes only to `tools/`, `web/public/`, `docs/`, `assets-src/`, reads `~/fab-3d models`, and asks before `curl`, `wget` or `git push`.

Permission rules use `deny > ask > allow`, so a deny always wins. Run one with `kiro-cli chat --agent builder`.

## MCP

`.kiro/settings/mcp.json` holds two servers, both relevant to `backend/` and `infra/`: GitHub (remote server, token from `GITHUB_TOKEN`) and AWS documentation (pinned `uvx` package, needs `uv`). Secrets are `${ENV_VAR}` references only. Export them in your shell before starting Kiro, project `.env` files are not loaded.

## Power and skills

`powers/3d-asset-pipeline/` packages the asset scripts in `tools/` (plugin manifest, `POWER.md` with keywords, `mcp.json`, one skill). The same skill is mirrored in `.kiro/skills/asset-pipeline/`, so it works without installing the power. Change both together, the drift check fails if they differ.

## Pull request review

`.github/workflows/kiro-review.yml` runs `kiro-cli` headless with the `reviewer` agent on each pull request and posts the findings as a comment. Setup:

1. Create a Kiro API key (needs a paid Kiro plan) and add it as the repository secret `KIRO_API_KEY`.
2. Allow Actions to write pull request comments (the workflow asks for `pull-requests: write`).
3. Pull requests from forks are skipped on purpose, they do not get secrets.

## Starting a feature

1. Add or update `requirements.md` for the feature, with `SEC-`/`SEM-` clauses and any invariants.
2. Write `design.md` and `tasks.md`.
3. Run `kiro-cli chat --agent builder` and give it one task at a time. Tell it which spec folder to follow.
4. Let the hooks run. Run `npm run typecheck && npm test && npm run scan` yourself before you push.
5. Open a pull request. Read the review comment, then fix or answer each finding.
