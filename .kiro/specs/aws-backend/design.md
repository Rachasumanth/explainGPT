# AWS backend design

Implements `requirements.md`. Operating notes are in `docs/backend.md`. Resource wiring is in `infra/lib/api.ts` (routes, throttles, Lambdas) and the other files under `infra/lib/`.

## Shape

```
browser --HTTPS--> CloudFront --> S3 (site, models)
browser --HTTPS--> API Gateway HTTP API
                     /api/*        JWT authorizer (Cognito user pool, RS256)   -> Lambdas
                     /guest/api/*  IAM authorizer (identity pool guest role)    -> same Lambdas
                     GET /health   no auth
Lambdas: ai (lesson, doubt) | sessions | media | health  -- four functions, four roles
ai -> Secrets Manager (explaingpt/providers) -> provider cascade -> external AI APIs
sessions -> DynamoDB sessions (pk userId, sk sessionId, ttl)
all AI/media routes -> DynamoDB ratelimit (pk "<scope>#<id|ip>#<bucket>", ttl)
```

## Decisions

- **Two route trees instead of one.** An HTTP API JWT authorizer only accepts RS256 tokens from a configured issuer. Identity pool guest tokens are RS512, so guests sign requests (SigV4) to `/guest/api/*`. The same handler code serves both. Realises REQ-7, SEM-003.
- **Identity is derived once.** `lib/auth.ts` reads only `requestContext.authorizer` and prefixes ids with `user:` or `guest:`. Handlers never see raw claims. Realises SEM-001, SEM-002.
- **Rate limiting by atomic counter.** `UpdateItem ADD count 1` on a per-window item, then compare. Two keys per request, identity and IP, both counted on every call. The counter is behind an interface so tests and the dev server use a memory version. A thrown error becomes 503. Realises SEC-002, SEC-013, INV-RL-1 to 4.
- **Cascade as a library.** `providers/cascade.ts` takes env, fetch and a clock, so tests inject fakes. Key pools cool down per key. Realises REQ-8 to REQ-11.
- **One place cleans model output.** `lib/json-repair.ts` makes text parseable, `lib/schema.ts` coerces, truncates and strips markup. The cascade calls both through a `parse` callback so a bad answer triggers the retry. Realises REQ-10, SEC-005.
- **Prompts keep user text as data.** `lib/prompts.ts` places student text in a user message inside a labelled block. Realises SEC-006.
- **Secrets stay out of CDK.** The stack creates an empty secret, an operator fills it, and the ai Lambda reads it on cold start. Realises SEC-007.
- **Errors are mapped once** in `lib/http.ts`: `HttpError` carries the public message, everything else becomes a generic 500. Realises SEC-009.

## Failure modes

| Failure | Result |
|---|---|
| all providers fail | 502 `all_providers_failed`, web falls back to the offline template |
| counter table unavailable | 503, nothing reaches a provider |
| provider key rejected | key cooled 5 min, next key or provider |
| secret missing or empty | cascade has no providers, 502 |
| session item fails schema on read | treated as not found |

## Testing

Unit tests per handler with fake counter, store and fetch (`handlers.test.ts`, `cascade.test.ts`). CDK assertions in `infra/test/stack.test.ts` check roles, wildcard actions, CORS and throttles. Property tests cover INV-RL. Live provider calls only with `RUN_LIVE=1`.
