---
inclusion: fileMatch
fileMatchPattern: ["backend/**", "infra/**", "web/src/ai/**", "tools/scan-secrets.mjs", ".github/**", ".kiro/settings/**"]
---
# Security rules

- Secrets never enter git, the browser bundle, logs or CDK context. Local: `.env.local` (gitignored). Cloud: Secrets Manager read at Lambda cold start.
- API Gateway routes require a Cognito JWT, except `GET /health`. Anonymous visitors get a Cognito identity with a tight throttle.
- Rate limit per identity and per IP (API Gateway throttling plus a DynamoDB counter).
- Cap request bodies at 64 KB, prompts at 4k chars, and reject anything that is not valid JSON.
- Treat model output as untrusted: parse with a schema, strip HTML, never eval, render text with textContent.
- CORS: only the CloudFront domain and `http://localhost:5173`.
- IAM: one role per Lambda, least privilege, scoped to named resources.
- Image/media search must go through the backend with an allow list of hosts.

## Contracts to check changes against
Request and response validation, the single place model output is cleaned:

#[[file:backend/src/lib/schema.ts]]

Routes, authorizers, throttles and Lambda wiring:

#[[file:infra/lib/api.ts]]

The cross-cutting EARS clauses (`SEC-`, `SEM-`) live in `.kiro/specs/security/rules.md`. A change that touches a route, a parser or an IAM statement should name the clause it keeps true.
