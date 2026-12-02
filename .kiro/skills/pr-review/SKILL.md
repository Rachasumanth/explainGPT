---
name: pr-review
description: Review a diff or pull request against the explainGPT specs and steering. Use when asked to review changes, audit a PR, or check a branch before merge.
license: MIT
metadata:
  version: "1.0.0"
---
# PR review

1. Get the diff with `git diff origin/main...HEAD` (or the range you are given). Note which of `web/`, `backend/`, `infra/`, `tools/` changed.
2. For each changed area read the matching spec requirements in `.kiro/specs/` and the module `AGENTS.md`.
3. Check, in this order:
   - Security clauses (`SEC-`, `SEM-`) in `.kiro/specs/security/rules.md`: auth, validation, secrets, logging, IAM scope.
   - Correctness against the EARS requirements the change touches. Name the clause id when a rule is broken.
   - Tests: a new parser, schema or counter needs an example test and a `*.property.test.ts`.
   - Types, error handling, and whether any new code can throw past a limit or check.
4. Report findings as a list: severity, `file:line`, one-sentence problem, one-sentence fix. Findings first, summary last. If nothing is wrong, say that in one line.
5. Never modify files and never run commands that write. Allowed: git diff/log/show/status, `npm run typecheck`, `npm test`, `node tools/scan-secrets.mjs`.
