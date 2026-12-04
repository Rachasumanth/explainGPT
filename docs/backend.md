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
| `POST /api/byok/test` | JWT | body `{ userLlm }`, makes one tiny request with the student's own key and answers `{ ok, provider, model, latencyMs }` or `{ ok: false, cause, message }`. The AI routes also take an optional `userLlm`, see [byok.md](byok.md) |
| `POST /api/lesson/outline` | JWT | body `{ topic, level? }`, returns `{ outline, meta }`. One planner call. Counts as one lesson. Never 502: when the planner fails it returns a template outline and `meta.usedRules` is true |
| `POST /api/lesson/beat` | JWT | body `{ topic, level?, outline, index }`, returns `{ index, direction, image, meta }`. Object finder, beat director, validation, photo lookup. Never 502, falls back to a rule based direction |
| `POST /api/doubt` with `mode: "direction"` | JWT | the old doubt body plus `mode: "direction"` and optional `objectId`, returns `{ direction, meta }` with 1 to 3 lines, an optional slide and no lighting |
| `GET /api/media?q=` | JWT | returns `{ image }`, a `BoardImage` or `null`. Unsplash first, Wikimedia Commons second, hosts allow-listed, cached 24 h |
| `GET/PUT/DELETE /api/sessions/{id}` | JWT | stored under the caller's identity. Guest items expire after 30 days, signed-in ones are kept until deleted. `PUT ?create=1` does not replace |
| `GET /api/threads` | JWT | the caller's chats newest first, 50 per page with a cursor |
| `DELETE /api/threads` | JWT, no guest twin | deletes everything the caller has stored (account deletion) |
| `GET/PUT /api/prefs` | JWT | settings that follow the account |
| `GET /tts/health`, `GET /tts/voices`, `POST /tts/synthesize` | JWT | the Piper voice, a Python Lambda, see [deploy.md](deploy.md). Same body and answers as the local voice service in [voice.md](voice.md) |
| `/guest/api/...`, `/guest/tts/...` | IAM | same routes for anonymous visitors |

`POST /api/stt` from the spec is not implemented. It was marked optional.

Why the `/guest` twin: an HTTP API JWT authorizer only accepts RS256 tokens from a configured issuer.
Identity pool guest tokens are signed RS512, so guests cannot use it. Guests get SigV4 credentials from the
identity pool (`GetId` + `GetCredentialsForIdentity`) and sign requests to `/guest/api/*`, which is IAM
authorized, has tighter throttles, and is the only thing the guest role may invoke. Signed-in users send
their Cognito token to `/api/*`.

The handlers check the two against each other as well (SEM-003): an IAM identity on `/api/*` or a JWT identity on
`/guest/*` gets 403, so a route wired to the wrong authorizer does not open the other side. The dev server
prefixes `/guest` itself when you send `x-dev-guest: 1`.

Errors are `{ error, message }`. A failed cascade returns `502` with `error: "all_providers_failed"` and
`fallbackFrom`, which is the signal for the web app to use its offline template lesson. Rate limits return
`429` with `retry-after`.

`meta` on success: `{ provider, model, latencyMs, totalMs, usage, fallbackFrom }`. `latencyMs` is the time the
answering provider took, `totalMs` includes failed attempts before it, `fallbackFrom` lists them as
`{ provider, reason }`.

The session, thread and prefs routes are described in [accounts.md](accounts.md).

## Director routes

Lessons are directed by small agents, each one cascade call (code in `backend/src/director/`, contract in `lib/direction.ts`):

| Agent | Tier | Does |
|---|---|---|
| planner | fast | topic to `Outline` (3 to 8 beats). Falls back to a template outline |
| object finder | fast | picks one id from up to 8 catalog candidates, or none. No candidates means no call. Falls back to none |
| beat director | strong | outline beat plus the chosen object's parts and actions to a `BeatDirection`. Falls back to rules |
| doubt | fast | short direction for an interruption. No rules fallback, a failure is a 502 |

`validate.ts` is the one place model output is checked against the shot, lighting, emotion and gesture lists and the object's manifest. Unknown values are dropped and counted. If it dropped more than half of a beat's cues, the beat is asked once more with the problems listed. Every agent call has an 8 s budget, and a beat stops starting calls when 1.5 s of its 26 s are left. One beat is at most finder, director and one retry.

Rate limits: the outline counts one lesson in the `lesson` scope. Beats have their own `beat` scope with 8 times the lesson budget, so one outline pays for up to 8 beats. Doubts use the `doubt` scope as before.

`meta` has the old fields for the agent that wrote the words, `agents[]` with one entry per call (`source` is `model`, `rules` or `skipped`, `provider` is `rules` when the fallback answered) and `usedRules`.

Model tiers: `providers/model-routing.ts` maps tier and provider to a model (groq 20b for fast, 120b for strong, other providers keep their normal model). Override with `AGENT_MODELS`, for example `{"fast":{"groq":"openai/gpt-oss-20b"},"strong":{"google":"gemini-3-flash-preview"}}`.

Catalog: `director/catalog.ts` uses `lib/catalog-search.ts`. The ai Lambda bundles `web/public/models/equipment/catalog.json` (`director/bundled-catalog.ts`, imported only by `entry/ai.ts`), so the ids the director can pick are the ones in the glb files of the same build. The dev server reads the same file, or `catalog.v2.json`, when it has entries with `parts` and `actions`.

## Board images

`GET /api/media?q=` and the beat route resolve a query to a `BoardImage` in `lib/media.ts`.

- Unsplash search uses only the access keys in `UNSPLASH_ACCESS_KEYS` (comma separated, in `.env.local` or the secret). Keys rotate round robin, a key that answers 403 or 429 cools down for 10 minutes, a 401 for an hour.
- The result is the first landscape photo that is not flagged and whose description, alt text or tags share a stem with the query. The `urls.regular` link is hotlinked. `author`, `authorUrl` and `sourceUrl` carry the `utm_source=explaingpt&utm_medium=referral` parameters.
- Each use calls the photo's `download_location` once, as the Unsplash guidelines ask. On the demo tier that call counts against the 50 requests per hour per key, so a fresh photo costs two requests and a cached one costs one.
- No match, no keys or a rejected key falls back to Wikimedia Commons (free licenses only). Its `author` reads "Artist, license".
- Results, and misses (for an hour), are cached for 24 h: memory locally, the `MediaCache` DynamoDB table in the cloud.
- Allowed hosts: `images.unsplash.com` and `upload.wikimedia.org` for images, `unsplash.com` and `commons.wikimedia.org` for pages.

## Provider cascade

Order comes from `PROVIDER_ORDER`, default `groq,google,cohere,openrouter,nvidia,mistral,cloudflare`.
Providers without keys are skipped. Cloudflare also needs `CLOUDFLARE_ACCOUNT_ID`.

- Keys rotate round robin inside a provider. State is per process, so each Lambda container has its own.
- 429: the key cools down 2 min and one more key of the same provider is tried. 401, 402 and 403: 5 min, same. A cooldown never shortens a longer one that is already running.
- A 5xx, or a timeout that had at least 75% of the normal attempt time, cools every key of that provider for 2 min and moves to the next provider. A timeout that the call budget cut short does not count. A network error (refused, reset, DNS) cools for 15 s only.
- A 404 skips that model for 10 min (so a removed strong-tier model does not take the fast tier with it) and moves on. The keys stay in use.
- An empty answer, an unreadable body, invalid output and an answer over 100 000 characters move to the next provider and cool nothing, because one odd prompt must not park a provider for every other student in the container.
- The secret is re-read every 5 min. The cascade, with its cooldown state, is rebuilt only when the keys in it changed.
- Each attempt times out at 12 s. The whole cascade stops at 26 s because API Gateway cuts off at 30 s. Agent calls pass their own limits (6 s per attempt, 8 s per call).
- If the output does not parse or fails the schema, the same provider gets one retry with the error attached. After that it counts as a failure.
- Output that stops in the middle (a token limit) is not played as if it were whole. For lists (beats, lines) the item that was cut is dropped. For a single spoken answer (`answer`, `text`) it fails and goes through the retry above.
- Failure reasons are status codes only (`http 429`, `timeout`, `invalid output`). Provider response bodies are never logged or returned.

Default models (checked against each provider's model list endpoint on 2026-12-01, override with `*_MODEL`):

| Provider | Model |
|---|---|
| groq | `openai/gpt-oss-120b` |
| google | `gemini-3.5-flash-lite` (2.5 models answer 404 for new keys; the director tiers pick their own ids) |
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

Keep `providers.json` outside the repo. Add `UNSPLASH_ACCESS_KEYS` to the same JSON. The `ai` and `media` functions read it at cold start and again every 5 minutes (a failed refresh keeps the last good copy). The media function needs it for the Unsplash keys, and IAM cannot read only part of a secret, so it can read the provider keys too. Splitting the Unsplash keys into their own secret would fix that.

Things worth knowing:

- Lambda runs `nodejs20.x` as the steering file says. AWS deprecated it on 2026-04-30 and stops allowing new functions on 2027-07-29. Change `LAMBDA_RUNTIME` in `infra/lib/api.ts`.
- The CloudFront TLS floor is CloudFront's default until there is a custom domain and certificate.
- DynamoDB table names are generated by CDK and passed to the functions as env vars.
- The sessions table, user pool, site bucket and secret are retained if the stack is deleted.
- API Gateway throttles per route (see `ROUTES` in `infra/lib/api.ts`). The per-identity and per-IP counters live in the `ratelimit` table and fail closed with a 503 if the table is unreachable.
