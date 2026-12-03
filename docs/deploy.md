# Deploying to AWS

One stack (`ExplainGptStack`, us-east-1) with one CloudFront distribution in front of everything. Nothing in this repo deploys by itself: you run the commands below with your own credentials. Spec: `.kiro/specs/production-release/`.

## What gets created

```
browser ──https──> CloudFront ─┬─ /*                                 -> S3 (private bucket, origin access control)
                               ├─ /api/* /guest/api/*                -> API Gateway HTTP API -> Node 22 Lambdas
                               ├─ /tts/* /guest/tts/*                -> API Gateway HTTP API -> Python 3.12 Lambda (Piper)
                               └─ /health                            -> API Gateway HTTP API
```

Plus Cognito (user pool and identity pool for guests), three DynamoDB tables, the empty `explaingpt/providers` secret and 14 day log groups. The browser only ever talks to the CloudFront domain, so there is no CORS in production. API Gateway still allows `http://localhost:5173` so a local dev server can call a deployed API.

## Before the first deploy

- AWS CLI v2 and a profile that can create IAM roles, Lambda, API Gateway, CloudFront, S3, Cognito, DynamoDB and Secrets Manager (an admin profile is the simple way).
- `npm install` at the repo root.
- Python 3.10+ with `venv` for the voice build (3.12 gives precompiled bytecode, which makes cold starts faster). The build creates `voice/.venv` itself.
- Network access to PyPI and Hugging Face (the voice model, about 63 MB, checked against a pinned SHA-256).
- CDK bootstrap, once per account and region: `AWS_PROFILE=<profile> npx cdk bootstrap aws://<account-id>/us-east-1` (run it in `infra/`).
- Chrome for the smoke test comes with puppeteer. On a headless server it needs the usual shared libraries.

## Deploy

```
AWS_PROFILE=<profile> npm run deploy
AWS_PROFILE=<profile> npm run deploy:secrets
npm run smoke -- https://<SiteUrl from the deploy output>
```

`npm run deploy` runs these steps and stops at the first failure:

1. `backend`: typecheck and tests (`--skip-tests` skips the tests).
2. `voice`: `tools/deploy/build-voice.mjs` builds `voice/build/lambda` and runs a self test from the package alone (`--reuse-voice` keeps an existing build).
3. `infra`: `cdk synth`, then `cdk deploy` with `--outputs-file infra/cdk.out/deploy-outputs.json`. CDK asks before it widens IAM permissions. It bundles the Node functions with esbuild (target node22).
4. `web`: writes `web/.env.production` from the outputs, then `npm run build -w web`.
5. Uploads `web/dist` to the bucket and invalidates `/*`.

`npm run deploy -- --dry-run` prints every command and runs none. Without a terminal (CI, a remote shell) CDK cannot ask about IAM changes; read `npm exec -w infra -- cdk diff` first, then use `npm run deploy -- --approve`. The region is fixed to us-east-1 and `AWS_PROFILE` is required.

`deploy:secrets` reads `.env.local` and writes the provider keys and `UNSPLASH_ACCESS_KEYS` into the `explaingpt/providers` secret. The JSON goes to `aws secretsmanager put-secret-value` on stdin (`file:///dev/stdin`), so it is not in the process list, a file or the output. It prints key names and counts only. It replaces the whole secret, so `.env.local` is the source of truth, and `ELEVENLABS_API_KEY` is not copied. Lambdas read the secret once per cold start, so warm ones keep the old values until they are recycled (a deploy that changes the functions does it, or just wait). `--dry-run` shows what it would write, by name. The names are checked against `backend/src/lib/env.ts` by a test.

`npm run smoke -- <url>` runs the app's own auth and API client against the site: `/health`, response headers (CSP, HSTS, cache control), outline, beat, media, the voice, and a headless page load that must show the stage with zero console errors. The voice check only warns, because the app speaks with the browser voice when the cloud voice is down. `--no-browser` skips the page load. It needs `web/.env.production` (written by the deploy) for the Cognito ids.

## Cache rules and headers

| Path | Cache-Control | Why |
| --- | --- | --- |
| `index.html` | `max-age=60` | the only file that changes a release |
| `assets/*` (hashed by Vite) | `max-age=31536000, immutable` | the name changes with the content |
| models, anim, env, anything else | `max-age=86400` | names are not hashed. The deploy invalidates `/*` too |

The distribution's cache policy holds anything without a `Cache-Control` header for 60 s and honours headers up to a year, so a bad upload cannot pin `index.html` for long. Old hashed assets are never deleted by the upload, because a page cached for a minute may still ask for them. Clean the bucket by hand now and then if it grows.

Every response carries HSTS (one year), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, a `Permissions-Policy` that leaves only the microphone (for the mic button), and this Content-Security-Policy (PR-5, built in `infra/lib/web.ts`):

```
default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob: https://images.unsplash.com https://upload.wikimedia.org; font-src 'self'; media-src 'self' blob:;
connect-src 'self' data: blob: https://cognito-identity.us-east-1.amazonaws.com https://cognito-idp.us-east-1.amazonaws.com;
worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

Differences from the letter of PR-5, each needed to make the app run (checked by loading the production build under this policy in headless Chrome):

- The two Cognito endpoints are in `connect-src`. Guest credentials and sign-in are SDK calls from the browser. Without them nothing works.
- `'wasm-unsafe-eval'` is for the meshopt decoder that three.js uses for the models. Without it the teacher does not load. It does not allow `eval`.
- `style-src 'unsafe-inline'` covers the `<style>` in `index.html` and the HUD. Scripts stay strict.
- `blob:` and `data:` are what three.js uses for textures embedded in glb files.
- zod 4 probes `new Function('')` once at start and catches the failure. Chrome reports that as a CSP violation event, but it is not a console error and nothing breaks.

## Guest requests through CloudFront

Anonymous visitors sign requests with SigV4 for the `/guest/*` routes, which use the IAM authorizer. The browser signs for the CloudFront host, but CloudFront replaces `Host` with the API Gateway host when it forwards the request (the `AllViewerExceptHostHeader` origin request policy, which API Gateway needs), so the signature would not match. The web build therefore carries `VITE_API_SIGN_HOST` (stack output `ApiHost`), and `web/src/ai/sigv4.ts` signs for that host while the request goes to the site. The same applies to `/guest/tts/*`.

I could not test this against a real distribution from here, so it is the first thing the smoke test confirms: if `outline` fails with an auth error while `health` passes, look here (see Troubleshooting).

## The cloud voice

`/tts/*` is a Python 3.12 Lambda (x86_64, 1536 MB, 25 s timeout) behind the same HTTP API, with the same JWT and guest IAM authorizers and its own throttles. It runs `voice/voice_service/lambda_handler.py`, which shares its request rules (`core.py`) with the local server. The web app calls it through `createAuthedFetch`, so voice requests are signed like every other call. If it is down or slow, the app falls back to browser speech and then to timed captions, the same as locally (LV-5).

Package, measured on the build in this repo:

| Part | Size |
| --- | --- |
| Voice model `en_GB-jenny_dioco-medium` (patched for word alignments) | 61 MB |
| onnxruntime | 69 MB |
| numpy and its libs | 46 MB |
| piper-tts (espeak-ng data pruned to English) | 7.5 MB |
| everything unzipped | 184 MB |

The Lambda limit is 250 MiB unzipped for code and layers together, so a layer would not help and is not used. The build fails above the limit and warns within 15 MB of it. About 60 MB of headroom is left.

How it is built (`npm run voice:build`, also step 2 of the deploy):

- `pip install --platform manylinux_2_28_x86_64 --python-version 3.12 --only-binary=:all:` from `voice/requirements-lambda.txt`, so the wheels match Lambda even when the build machine is a Mac.
- The model is downloaded by `voice_service/models.py`, which checks the SHA-256, and `piper.patch_voice_with_alignment` marks the duration tensor as an output once. That gives real word times without shipping the `onnx` package (31 MB).
- Unused parts are removed (`PRUNE` in `build-voice.mjs`): other languages' espeak dictionaries, Piper training code, type stubs, test folders, onnxruntime tools. `piper/tashkeel` has to stay, `piper/voice.py` imports it.
- The self test runs the packaged handler with the system Python and no venv, on `/health` and one synthesis, and checks the word times. It only runs on Linux x86_64. The first version of the build broke on the tashkeel import and the self test caught it.

Behaviour you should know about:

- A cold start loads the model on the first synthesis: about 6 s for a 180 character line on one CPU of this machine, which was busy. A warm line runs at about 0.3x real time. Lambda gives 1536 MB roughly 0.9 vCPU, so expect similar numbers. I could not measure it on Lambda. If the first line of a lesson is often late, raise `VOICE_MEMORY_MB` in `infra/lib/voice.ts` (more memory means more CPU).
- `/tts/health` does not load the model, so it answers in milliseconds, and the web app's health check (5 s timeout in the cloud) does not pay for a cold start.
- A response is limited to 6 MB by Lambda (4.4 MB of WAV once base64 is added), so a request that would make more audio answers 413. The web app sends at most about 300 characters per request, about 1 MB.
- Warm containers cache the last 64 results (LV-10).
- Logs are one JSON line per request: `requestId`, route, status, milliseconds, character count, preset. Never the text (PR-7, SEC-403). Errors log the exception class and the request id, and answer a generic 500.
- If you do not want the voice Lambda at all, nothing else changes: remove the three `/tts` routes from `ROUTES` in `infra/lib/api.ts`. Calls to `/tts` then answer 404 and the app uses the browser voice.
- The voice license requires crediting the voice as "Jenny (Dioco)". The settings status block shows it as "Voice credit" while the cloud or local voice is the engine, read from `/tts/health`.
- piper-tts is GPL-3.0. It runs in its own function behind HTTP, as it does locally (`docs/voice.md`).

## Per-IP rate limit behind CloudFront

API Gateway's `sourceIp` is the CloudFront edge server, so the per-IP budget needs the viewer's address from somewhere else (SEC-002).

- A CloudFront Function (`VIEWER_IP_FUNCTION_CODE` in `infra/lib/web.ts`) runs on every API behavior and sets `x-viewer-ip` to `event.viewer.ip`. It overwrites whatever the viewer sent.
- The API origin also gets a custom header, `x-origin-verify`, whose value is a secret that Secrets Manager generates on the first deploy (`DataOriginVerify...` in the stack). The template holds a `{{resolve:secretsmanager:...}}` reference, not the value. CloudFormation resolves it when it creates the distribution and the Lambdas, so the deploying profile needs `secretsmanager:GetSecretValue` on it (an admin profile has it). The value is then in the distribution config and in the `ORIGIN_VERIFY_SECRET` environment variable of the `ai`, `sessions` and `media` functions, so it is visible to anyone who can read those. It is a separate secret from `explaingpt/providers` because `deploy:secrets` replaces that one whole.
- `backend/src/lib/client-ip.ts` uses `x-viewer-ip` only when `x-origin-verify` equals `ORIGIN_VERIFY_SECRET` (timing safe, and the secret must be at least 16 characters). In every other case it uses API Gateway's `sourceIp`. A direct call to the API URL, as in local development, therefore still works and gets the normal per-IP limit. A request that sends the header with the wrong value is logged as `origin_verify_mismatch` (no values).
- Why not `CloudFront-Viewer-Address` with the `AllViewerAndCloudFrontHeaders-2022-06` policy: that policy forwards the viewer's `Host`, and API Gateway answers 403 to any `Host` but its own. A custom allow list that carries the CloudFront header cannot carry `Authorization` (CloudFront only forwards it through the cache policy, and CDK refuses it in an origin request policy). The API behaviors keep `AllViewerExceptHostHeader`, which was already in place, and the function supplies the address.
- Rotating the value: replace the secret value (or delete the secret and redeploy). Both CloudFront and the Lambdas pick the value up only on a deploy, and during the gap the backend falls back to the edge IP.

Not verified against a real distribution from here. Check after the first deploy: `npm run smoke` must still pass `outline` (that proves `Authorization` and the SigV4 headers still arrive), and the CloudWatch lines of the `ai` function should not show `origin_verify_mismatch`. To see the address in use, call `/api/lesson/outline` from two networks and look at the `RateLimit` table keys (`lesson#ip#...`): they should be the two client addresses, not a CloudFront one. If the header does not reach the API, nothing breaks: the backend falls back to the edge IP.

## Known limits

- **Route throttles are global.** API Gateway route throttling is shared by all callers, so it is a cost cap, not a fairness limit.
- Bucket and secret use `RETAIN`. `cdk destroy` leaves them, and so the user pool and the sessions table.
- No custom domain: the TLS floor stays at CloudFront's default for `*.cloudfront.net`.

## Troubleshooting

- `outline` fails with 401 or 403 and `health` passes: the guest signature does not match. Check that `web/.env.production` has `VITE_API_SIGN_HOST` equal to the stack output `ApiHost`, and that CloudFront forwards `Authorization` and the `x-amz-*` headers (`AllViewerExceptHostHeader` does). Calling the API URL directly with the same signing (no `VITE_API_SIGN_HOST`) tells you whether CloudFront is the cause.
- `outline` works but returns template lessons (`rules`): run `npm run deploy:secrets`, then wait for cold starts or deploy again.
- Console error naming `Content-Security-Policy`: the page asked for a host that is not in the policy above. Add it in `infra/lib/web.ts` and `infra/test/stack.test.ts`, which pins the host list.
- Voice warns with 503 `voice package not built`: the stack was deployed from a synth without `voice/build/lambda`. Run `npm run deploy` (it builds first).
- Voice warns with a timeout: a cold start on a busy minute. Run the smoke test again; if it repeats, raise the memory.
- A bucket upload that went wrong: run `npm run deploy -- --reuse-voice --skip-tests` again, it is idempotent.

## Local dry runs that were done

No AWS call was made while writing this. Checked locally: `npm run synth -w infra` with and without the voice package, the infra tests, the voice build and its self test, the Lambda handler with test events (`voice/tests/test_lambda.py`), the web production build against fake stack outputs, the production build under the exact CSP in headless Chrome, `npm run deploy -- --dry-run`, `deploy:secrets --dry-run --from <file>`, and `npm run smoke` against a local stand-in that serves the build with the CloudFront headers and forwards to the dev backend and the voice handler.
