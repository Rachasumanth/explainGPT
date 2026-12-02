# AWS backend requirements

Notation: EARS. Every clause reads `WHEN <event/condition> THE SYSTEM SHALL <behavior>`. Clause ids are stable so tests and reviews can cite them. `SEC-` clauses are mapped to a CWE. `SEM-` clauses are semantic authorization rules (who may touch what). `INV-` clauses are universal invariants that have a property-based test.

## Functional

- **REQ-1** WHEN a client sends `GET /health` THE SYSTEM SHALL answer `{ "ok": true }` without authentication and without any other field.
- **REQ-2** WHEN a signed-in client sends `POST /api/lesson` with a valid body THE SYSTEM SHALL return a validated lesson and response meta.
- **REQ-3** WHEN a signed-in client sends `POST /api/doubt` with a valid body THE SYSTEM SHALL return an answer of at most 120 words and response meta.
- **REQ-4** WHEN a client sends `GET /api/media?q=` THE SYSTEM SHALL return only openly licensed images whose hosts are on the allow list.
- **REQ-5** WHEN a client sends `PUT /api/sessions/{id}` with a valid body THE SYSTEM SHALL store it under the caller's identity with a 30 day TTL.
- **REQ-6** WHEN a client sends `GET /api/sessions/{id}` for a session the caller owns THE SYSTEM SHALL return it after re-validating it against the current schema.
- **REQ-7** WHEN an anonymous visitor needs access THE SYSTEM SHALL provide guest credentials from the identity pool and serve the same routes under `/guest/api/*` with tighter throttles.
- **REQ-8** WHEN every configured AI provider fails THE SYSTEM SHALL answer `502 all_providers_failed` with the list of provider names and failure reasons.
- **REQ-9** WHEN a provider returns 429, 401 or 403 THE SYSTEM SHALL cool that key down and try another key of the same provider before moving on.
- **REQ-10** WHEN a provider answer does not parse or fails the schema THE SYSTEM SHALL retry once on the same provider with the error attached, and count a second failure as a provider failure.
- **REQ-11** WHEN a request runs for 26 seconds without an answer THE SYSTEM SHALL stop the cascade and answer 502 before API Gateway's 30 second cutoff.
- **REQ-12** WHEN the backend runs locally with `NODE_ENV=development` THE SYSTEM SHALL serve the same handlers on loopback only and read provider keys from `.env.local`.

## Security (CWE mapped)

- **SEC-001 (CWE-306)** WHEN a request reaches any route other than `GET /health` without a verified Cognito JWT or IAM guest signature THE SYSTEM SHALL answer 401 and run no handler logic.
- **SEC-002 (CWE-770)** WHEN a caller exceeds its per-minute budget for an identity or for a source IP THE SYSTEM SHALL answer 429 with a `retry-after` header.
- **SEC-003 (CWE-400)** WHEN a request body is larger than 64 KB THE SYSTEM SHALL answer 413 before parsing it.
- **SEC-004 (CWE-20)** WHEN a request body is not valid JSON or fails its zod schema THE SYSTEM SHALL answer 400 and call no provider.
- **SEC-005 (CWE-79)** WHEN model output contains HTML tags THE SYSTEM SHALL strip them before the output leaves the backend.
- **SEC-006 (CWE-1427)** WHEN student text is placed in a prompt THE SYSTEM SHALL pass it as quoted data in a user message and never as part of the system instruction.
- **SEC-007 (CWE-798)** WHEN the system needs a provider key THE SYSTEM SHALL read it from the environment or from Secrets Manager and SHALL NOT contain any key in source, CDK context, templates or logs.
- **SEC-008 (CWE-532)** WHEN the system logs an event THE SYSTEM SHALL log event names, status codes, provider names and durations only, never prompts, student text, tokens or keys.
- **SEC-009 (CWE-209)** WHEN an unexpected error occurs THE SYSTEM SHALL answer with a generic message and SHALL NOT include provider response bodies, stack traces or internal ids.
- **SEC-010 (CWE-918)** WHEN the media route fetches or returns a URL THE SYSTEM SHALL require `https` and a host on the allow list.
- **SEC-011 (CWE-942)** WHEN a browser sends a cross-origin request THE SYSTEM SHALL allow only the CloudFront site origin and `http://localhost:5173`.
- **SEC-012 (CWE-269)** WHEN a Lambda function is deployed THE SYSTEM SHALL give it its own execution role limited to named actions on named resources.
- **SEC-013 (CWE-755)** IF the rate limit counter cannot be read THEN THE SYSTEM SHALL refuse the request with 503 instead of letting it through.
- **SEC-014 (CWE-312)** WHEN the system stores or serves data THE SYSTEM SHALL keep tables encrypted at rest and CloudFront and the API on HTTPS only.

## Semantic authorization

- **SEM-001 (CWE-639)** WHEN a caller reads or writes a session THE SYSTEM SHALL use the caller identity from the authorizer as the partition key, so a session id alone never reaches another caller's data.
- **SEM-002** WHEN the identity is derived THE SYSTEM SHALL use only the authorizer claims and SHALL ignore any user id, role or identity field in the body, query or headers.
- **SEM-003** WHEN a guest identity calls a route THE SYSTEM SHALL allow it only through `/guest/api/*`, and the guest role SHALL NOT be able to invoke `/api/*`.
- **SEM-004** WHEN a doubt request carries lesson context from the browser THE SYSTEM SHALL treat it as untrusted prompt content and SHALL NOT use it to choose a table key, a provider, or a rate-limit bucket.
- **SEM-005** WHEN a caller asks for a session id that does not exist or belongs to someone else THE SYSTEM SHALL answer the same 404, so ids cannot be probed.
- **SEM-006** WHEN the system exposes session routes THE SYSTEM SHALL offer no route that lists sessions across identities.

## Security Baseline (Cross-Cutting)

The baseline applies to every route, handler and stack resource added later. A change is not done until each line is true or an exception is written down in the spec.

1. Authentication at the edge (SEC-001), authorization from the verified identity only (SEM-001, SEM-002).
2. Validation at every trust boundary with a schema: HTTP body, query, path, provider output, DynamoDB items read back (SEC-004, SEC-005).
3. Fail closed on dependency errors (SEC-013) and bounded on time and size (SEC-003, REQ-11).
4. Secrets only in env or Secrets Manager, and never in output or logs (SEC-007, SEC-008).
5. Least privilege IAM and one role per function (SEC-012). Extend `infra/test/stack.test.ts` with each new function.
6. `npm run scan` and `npm test` pass before merge. The scan covers key shapes for every provider in use.

## Property-based invariants

- **INV-RL-1** WHEN any number N of calls by one identity arrive inside one window under any limit L THE SYSTEM SHALL admit exactly min(N, L) of them.
- **INV-RL-2** WHEN a caller has been refused in a window THE SYSTEM SHALL refuse every later call from that caller in the same window.
- **INV-RL-3** WHEN two identities use different IPs THE SYSTEM SHALL keep their budgets independent, and WHEN they share an IP THE SYSTEM SHALL share one IP budget.
- **INV-RL-4** WHEN a new window starts THE SYSTEM SHALL give every caller a fresh budget, and a refusal SHALL carry a retry-after between 1 and 60 seconds.

Tests: `backend/src/lib/rate-limit.property.test.ts`.
