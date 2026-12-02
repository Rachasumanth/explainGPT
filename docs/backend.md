# Backend and infra

## Run it locally

```
cp .env.example .env.local     # then fill in keys, comma separated for several keys per provider
npm install
npm run dev -w backend         # http://localhost:8787, loopback only
```

The dev server runs the same handlers as the Lambdas. It refuses to start unless `NODE_ENV=development`
(it sets that itself when unset) and it fakes the API Gateway authorizer: every request is user `dev-user`,
or a guest if you send `x-dev-guest: 1`. Rate limits and sessions are kept in memory. CORS allows only
`http://localhost:5173`. On start it prints each configured provider, its model and its key count, never the keys.

```
curl -s localhost:8787/health
curl -s -X POST localhost:8787/api/lesson -H 'content-type: application/json' -d '{"topic":"water cycle"}'
```

Checks: `npm run typecheck && npm test`. One real provider call: `RUN_LIVE=1 npm test -w backend -- live`.

## Routes

| Route | Auth | Notes |
|---|---|---|
| `GET /health` | none | `{ "ok": true }` and nothing else |
| `POST /api/lesson` | JWT | body `{ topic, level? }`, returns `{ lesson, meta }` |
| `POST /api/doubt` | JWT | body has `question`, `topic`, `beat`, optional `spokenChars`, `target`, `history`. Returns `{ answer, meta }` |
| `POST /api/chat` | JWT | body `{ message, target?, history? }`, returns `{ reply: { text, action?, suggestions }, meta }`. `action` holds optional `bodyQuery`, `faceQuery`, `emotion`, `camera`, `lighting`, `hold`, `startLesson`. Same limits as doubt, counted under its own scope |
| `GET /api/media?q=` | JWT | Wikimedia Commons search, free licenses only, hosts allow-listed |
| `GET/PUT /api/sessions/{id}` | JWT | stored under the caller's identity, 30 day TTL |
| `/guest/api/...` | IAM | same routes for anonymous visitors |

`POST /api/stt` from the spec is not implemented. It was marked optional.

Why the `/guest` twin: an HTTP API JWT authorizer only accepts RS256 tokens from a configured issuer.
Identity pool guest tokens are signed RS512, so guests cannot use it. Guests get SigV4 credentials from the
identity pool (`GetId` + `GetCredentialsForIdentity`) and sign requests to `/guest/api/*`, which is IAM
authorized, has tighter throttles, and is the only thing the guest role may invoke. Signed-in users send
their Cognito token to `/api/*`.

Errors are `{ error, message }`. A failed cascade returns `502` with `error: "all_providers_failed"` and
`fallbackFrom`, which is the signal for the web app to use its offline template lesson. Rate limits return
`429` with `retry-after`.

`meta` on success: `{ provider, model, latencyMs, totalMs, usage, fallbackFrom }`. `latencyMs` is the time the
answering provider took, `totalMs` includes failed attempts before it, `fallbackFrom` lists them as
`{ provider, reason }`.

## Provider cascade

Order comes from `PROVIDER_ORDER`, default `groq,google,mistral,nvidia,openrouter,cohere,cloudflare`.
Providers without keys are skipped. Cloudflare also needs `CLOUDFLARE_ACCOUNT_ID`.

- Keys rotate round robin inside a provider. State is per process, so each Lambda container has its own.
- 429, 5xx, timeouts: key cools down 2 min. 401/403: 5 min. A 429 or auth failure tries one more key of the same provider, anything else moves to the next provider.
- Each attempt times out at 12 s. The whole cascade stops at 26 s because API Gateway cuts off at 30 s.
- If the output does not parse or fails the schema, the same provider gets one retry with the error attached. After that it counts as a failure.
- Failure reasons are status codes only (`http 429`, `timeout`, `invalid output`). Provider response bodies are never logged or returned.

Default models (checked against each provider's model list endpoint on 2026-12-01, override with `*_MODEL`):

| Provider | Model |
|---|---|
| groq | `openai/gpt-oss-120b` |
| google | `gemini-2.5-flash` |
| mistral | `mistral-small-latest` |
| nvidia | `nvidia/nemotron-3.5-lightning-30b-a3b` |
| openrouter | `google/gemma-4-31b-it:free` |
| cohere | `command-a-03-2025` |
| cloudflare | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` |

Free tiers change often. If a provider starts returning 404, check its model list and set the override.

## Deploy notes (nothing is deployed from this repo yet)

```
npm run synth -w infra
```

Synth bundles the four Lambdas with esbuild. It adds the static site deployment only if `web/dist/index.html`
exists, so build the web app first when you want it included.

Provider keys go into the Secrets Manager secret `explaingpt/providers` by hand, never through CDK. It is a JSON
object using the same names as `.env.example`:

```
aws secretsmanager put-secret-value --secret-id explaingpt/providers --secret-string file://providers.json
```

Keep `providers.json` outside the repo. The `ai` function is the only one allowed to read it and it reads it once per cold start.

Things worth knowing:

- Lambda runs `nodejs20.x` as the steering file says. AWS deprecated it on 2026-04-30 and stops allowing new functions on 2027-07-29. Change `LAMBDA_RUNTIME` in `infra/lib/api.ts`.
- The CloudFront TLS floor is CloudFront's default until there is a custom domain and certificate.
- DynamoDB table names are generated by CDK and passed to the functions as env vars.
- The sessions table, user pool, site bucket and secret are retained if the stack is deleted.
- API Gateway throttles per route (see `ROUTES` in `infra/lib/api.ts`). The per-identity and per-IP counters live in the `ratelimit` table and fail closed with a 503 if the table is unreachable.
