# Security rules

One place for the cross-cutting rules. The numbered clauses are defined in EARS form in the feature specs and are repeated here so a reviewer can check a change against a single list.

## Where each clause lives

| Clause | Rule | Spec |
|---|---|---|
| SEC-001 CWE-306 | auth on every route except health | aws-backend |
| SEC-002 CWE-770 | per-identity and per-IP rate limits | aws-backend |
| SEC-003 CWE-400 | 64 KB body cap, 26 s cascade deadline | aws-backend |
| SEC-004 CWE-20 | schema validation at every boundary | aws-backend |
| SEC-005 CWE-79 | strip markup from model output, render with textContent | aws-backend, lesson-engine |
| SEC-006 CWE-1427 | student text is data, never instruction | aws-backend |
| SEC-007 CWE-798 | no keys in source, CDK or logs | aws-backend |
| SEC-008 CWE-532 | no prompts or tokens in logs | aws-backend |
| SEC-009 CWE-209 | generic errors | aws-backend |
| SEC-010 CWE-918 | media hosts on an allow list | aws-backend |
| SEC-011 CWE-942 | CORS to two origins | aws-backend |
| SEC-012 CWE-269 | one least-privilege role per function | aws-backend |
| SEC-013 CWE-755 | fail closed when the counter is down | aws-backend |
| SEC-014 CWE-312 | encryption at rest, HTTPS only | aws-backend |
| SEC-101 CWE-1321 | no prototype pollution through parsed model JSON | lesson-engine |
| SEC-102 CWE-1333 | repair code runs in linear time on model output | lesson-engine |
| SEM-001 CWE-639 | sessions keyed by verified identity | aws-backend |
| SEM-002 | identity only from authorizer claims | aws-backend |
| SEM-003 | guests only reach `/guest/api/*` | aws-backend |
| SEM-004 | browser lesson context is untrusted | aws-backend |
| SEM-005 | no id probing, same 404 | aws-backend |
| SEM-006 | no cross-identity listing | aws-backend |
| SEM-101 | paused lesson state is the caller's own | lesson-engine |

## Repo and tooling rules

- `tools/scan-secrets.mjs` blocks key-shaped strings in tracked files. It runs on agent stop and in CI. Add a pattern when a new provider is added.
- `.env.local` is git ignored and no agent may write it. MCP config references secrets only as `${ENV_VAR}`.
- CI review runs read-only and never gets write or shell-mutating permissions.
- Agent hooks cannot be edited by the builder agent.

## Review checklist

1. Which route or parser did the change touch, and which clause above does it keep true?
2. Does new input get a schema before use?
3. Can the new code throw in a way that bypasses a limit or a check?
4. Does the new IAM statement name actions and resources?
5. Does anything log or return more than it needs to?
