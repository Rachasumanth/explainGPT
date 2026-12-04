# Deploying to AWS

One stack (`ExplainGptStack`, us-east-1). Nothing in this repo deploys by itself: you run the commands below with your own credentials. Spec: `.kiro/specs/production-release/`.

## Hosting modes

The stack has two ways to serve the web app. The API, auth, tables, secret and voice are the same in both.

| | CloudFront (default) | Amplify Hosting |
| --- | --- | --- |
| Command | `npm run deploy` | `npm run deploy -- --hosting amplify --amplify-app <app id>` |
| Site served by | CloudFront and a private S3 bucket, created by the stack | an Amplify app that already exists, `<branch>.<app id>.amplifyapp.com` |
| Browser calls the API at | the site's own origin (CloudFront routes `/api/*` and the others to API Gateway) | the API Gateway URL, across origins |
| CORS on API Gateway | `http://localhost:5173` only | the site origin and `http://localhost:5173` |
| Per-IP rate limit | viewer address from a CloudFront Function, trusted through a secret origin header | API Gateway's own `sourceIp`, which is the caller |
| Security and cache headers | CloudFront response headers policy and cache policy | the Amplify app's custom headers, set by the deploy |

**CloudFront needs account verification.** A new AWS account has to be verified before it can create CloudFront resources. Until then `cdk deploy` fails with `Your account must be verified before you can add new CloudFront resources`. That is fixed by AWS Support (open a case, it can take days) and nothing in this repo can speed it up. Use the Amplify mode in the meantime. The CloudFront mode stays the default and is what you switch back to once the account is verified (see "Switching modes").

## What gets created (CloudFront mode)

```
browser ──https──> CloudFront ─┬─ /*                                 -> S3 (private bucket, origin access control)
                               ├─ /api/* /guest/api/*                -> API Gateway HTTP API -> Node 22 Lambdas
                               ├─ /tts/* /guest/tts/*                -> API Gateway HTTP API -> Python 3.12 Lambda (Piper)
                               └─ /health                            -> API Gateway HTTP API
```

Plus Cognito (user pool and identity pool for guests), three DynamoDB tables, the empty `explaingpt/providers` secret and 14 day log groups. The browser only ever talks to the CloudFront domain, so there is no CORS in production. API Gateway still allows `http://localhost:5173` so a local dev server can call a deployed API.

## Amplify Hosting mode

Use this when CloudFront is not available to the account yet. You create the Amplify app once (a manual deployment app, with no Git repository, in us-east-1). The deploy publishes to it. This account's app is `explaingpt`, id `d2xkym054aq3dw`, default domain `d2xkym054aq3dw.amplifyapp.com`.

```
browser ──https──> Amplify Hosting (main.d2xkym054aq3dw.amplifyapp.com)      static files only
   │
   └──https, cross origin──> API Gateway HTTP API -> Lambdas                  /api/* /guest/api/* /tts/* /guest/tts/* /health
```

```
AWS_PROFILE=<profile> npm run deploy -- --hosting amplify --amplify-app d2xkym054aq3dw --approve
AWS_PROFILE=<profile> npm run deploy:secrets
npm run smoke -- https://main.d2xkym054aq3dw.amplifyapp.com
```

`--approve` is the same as in the CloudFront mode: read `npm exec -w infra -- cdk diff -c hosting=amplify -c siteOrigin=https://main.d2xkym054aq3dw.amplifyapp.com` first, because it lets CDK widen IAM without asking. Other flags: `--branch <name>` (default `main`), `--site-origin <https origin>` (default `https://<branch>.<app id>.amplifyapp.com`, only needed with a custom domain), `--dry-run`, `--skip-tests`, `--reuse-voice`.

Steps, in order. Each stops the deploy on failure.

1. `aws amplify get-app` checks that the app exists, has no Git repository (manual deployments need that) and has the default domain `<app id>.amplifyapp.com`. It runs first, so a wrong profile or app id shows up before the slow steps.
2. Backend typecheck and tests, then the voice package, as in the CloudFront mode.
3. `cdk synth` and `cdk deploy` with `-c hosting=amplify -c siteOrigin=<origin>`. The stack has no distribution, no site bucket and no origin secret. API Gateway answers CORS for exactly the site origin and `http://localhost:5173`, and exposes `x-word-times`, `x-audio-ms`, `x-preset` and `retry-after` so the browser can read the voice timing. Stack outputs: `ApiUrl`, `ApiHost`, `SiteUrl` (the site origin), `HostingMode` and the Cognito and secret names.
4. `web/.env.production` is written from the outputs: `VITE_API_URL` is `ApiUrl`, and there is no `VITE_API_SIGN_HOST`, because guests sign for the host in the URL they call. The deploy refuses to continue if the outputs file is from a CloudFront deploy, or if the stack allows a different origin than the one being published.
5. `npm run build -w web`.
6. `aws amplify update-app` sets the custom headers and the rewrite rule (below).
7. `aws amplify list-branches`, and `create-branch` for the branch if it is missing (stage `PRODUCTION`).
8. `web/dist` is zipped to `infra/cdk.out/explaingpt-web.zip` (a small writer in `tools/deploy/zip.mjs`, no `zip` binary needed, `index.html` at the root of the zip).
9. `aws amplify create-deployment` returns a job id and a one-time upload URL. The zip is sent to that URL with a `PUT`, then `aws amplify start-deployment` starts the job.
10. `aws amplify get-job` is polled every 5 s, up to 10 minutes, until the status is `SUCCEED`. `FAILED` or `CANCELLED` stops the deploy with an error.

The upload URL is a bearer credential. It is kept in memory and never printed, and errors from the upload never include it.

### Headers

Amplify has no response headers policy, so the deploy writes the app's `customHeaders` (YAML) from `tools/deploy/amplify.mjs`:

- `**/*`: the same Content-Security-Policy as CloudFront, except that `connect-src` also lists the API Gateway origin (the browser calls it directly, so `'self'` is not enough), HSTS (one year), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` (CSP `frame-ancestors 'none'` is there too) and the `Permissions-Policy` that leaves the microphone. A test compares the CSP with `infra/lib/csp.ts`.
- `Cache-Control`: `/index.html` `max-age=60`, `/assets/**` a year and immutable, `/anim/**`, `/env/**` and `/models/**` a day. The patterns do not overlap, because Amplify does not say which rule wins for the same header. A test keeps the directory list equal to `web/public`.

`update-app` replaces the app's custom headers and rewrite rules, so anything set by hand in the console for this app is overwritten.

I could not try these patterns against a real Amplify app from here. If the smoke `headers` check reports a wrong `Cache-Control` or a missing header, the pattern syntax is the first suspect: Amplify's documentation shows `**/*` and path patterns like `/path/*`, and the leading slash and `**` forms used here follow that, but are unconfirmed.

### Single page rewrite

One rewrite rule sends every path without a file extension, or with an extension that is not on the list, to `/index.html` with status 200 (the form from the Amplify docs). The list is the extensions of the files in `web/dist` plus a base list (`BASE_EXTENSIONS`: css, js, json, glb, hdr, woff2, wasm, images, audio and so on). It has to cover every file type the app loads, because a type that is missing would come back as HTML with status 200. The deploy builds the list from the real build, and a test checks `web/public` and `web/dist` against it.

### Cross origin

The web app needed no code change for this, only configuration. `createAuthedFetch` puts every request, the voice at `/tts` included, on `VITE_API_URL`, so the voice engine calls `<ApiUrl>/guest/tts/...` and `<ApiUrl>/tts/...`. Guest requests are signed for the API host. `web/src/ai/cross-origin.test.ts` pins that. The health check in the settings uses `cache: 'no-store'`, which does not trigger a preflight in Chrome (checked in headless Chrome).

Two limits of the direct route:

- Per-IP limiting uses API Gateway's `sourceIp`, which is the real caller here. The backend only reads `x-viewer-ip` when the request also carries the origin secret, and this mode has none (no env var, no header), so a client cannot spoof its address by sending that header.
- API Gateway matches CORS origins exactly. If the site is later served from a custom domain, deploy again with `--site-origin https://that.domain` (and set the domain on the app).

### Smoke test

`npm run smoke -- https://main.d2xkym054aq3dw.amplifyapp.com` reads `web/.env.production`. When `VITE_API_URL` there is an API Gateway URL, the API checks (`health`, `outline`, `beat`, `media`, `voice`) go to it, and the site URL is used for `headers` and the headless `page` check. Two things are added for this layout: `headers` also requires the API origin in the CSP `connect-src`, and a `cors` check sends preflights and a plain request with `Origin: <site>` and fails unless the site origin is allowed with the SigV4 headers and POST, the voice timing headers are exposed, and a foreign origin is not allowed. `--api <url>` sets the API origin by hand.

## Before the first deploy

- AWS CLI v2 and a profile that can create IAM roles, Lambda, API Gateway, CloudFront, S3, Cognito, DynamoDB and Secrets Manager (an admin profile is the simple way).
- `npm install` at the repo root.
- Python 3.10+ with `venv` for the voice build (3.12 gives precompiled bytecode, which makes cold starts faster). The build creates `voice/.venv` itself.
- Network access to PyPI and Hugging Face (the voice model, about 63 MB, checked against a pinned SHA-256).
- CDK bootstrap, once per account and region: `AWS_PROFILE=<profile> npx cdk bootstrap aws://<account-id>/us-east-1` (run it in `infra/`).
- Chrome for the smoke test comes with puppeteer. On a headless server it needs the usual shared libraries.

## Deploy (CloudFront mode)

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

`npm run deploy -- --dry-run` prints every command and runs none (add the hosting flags to see the Amplify ones). Without a terminal (CI, a remote shell) CDK cannot ask about IAM changes; read `npm exec -w infra -- cdk diff` first, then use `npm run deploy -- --approve`. The region is fixed to us-east-1 and `AWS_PROFILE` is required.

`deploy:secrets` reads `.env.local` and writes the provider keys and `UNSPLASH_ACCESS_KEYS` into the `explaingpt/providers` secret. The JSON goes to `aws secretsmanager put-secret-value` on stdin (`file:///dev/stdin`), so it is not in the process list, a file or the output. It prints key names and counts only. It replaces the whole secret, so `.env.local` is the source of truth, and `ELEVENLABS_API_KEY` is not copied. Lambdas read the secret once per cold start, so warm ones keep the old values until they are recycled (a deploy that changes the functions does it, or just wait). `--dry-run` shows what it would write, by name. The names are checked against `backend/src/lib/env.ts` by a test.

`npm run smoke -- <url>` runs the app's own auth and API client against the site: `/health`, response headers (CSP, HSTS, cache control), outline, beat, media, the voice, and a headless page load that must show the stage with zero console errors. The voice check only warns, because the app speaks with the browser voice when the cloud voice is down. `--no-browser` skips the page load. It needs `web/.env.production` (written by the deploy) for the Cognito ids.

## Cache rules and headers (CloudFront mode)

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

## Switching modes

The mode is a property of the stack, so switching it changes resources, and `cdk diff` shows how.

- **Amplify, then CloudFront once the account is verified.** Deploy without the hosting flags (`npm run deploy`). The stack gains the distribution, the bucket and the origin secret, and the Lambdas get `ORIGIN_VERIFY_SECRET`. CORS goes back to localhost only. Nothing else changes, and users' sessions stay in the tables. The Amplify app keeps serving until you delete it or point your own domain elsewhere.
- **CloudFront to Amplify.** Deploy with the Amplify flags. CloudFormation deletes the distribution and the CloudFront function and policies. The site bucket has a `RETAIN` policy, so it stays behind with its files. Delete it by hand if you want it gone.
- `cdk deploy` of a stack whose first creation failed (`ROLLBACK_COMPLETE`) deletes it and creates it again. Resources with a retain policy are kept by the rollback, and the providers secret has a fixed name, so the retry can stop with a message that `explaingpt/providers` already exists. Remove the leftover once, and only if you have not stored keys in it: `aws secretsmanager delete-secret --secret-id explaingpt/providers --force-delete-without-recovery`. A leftover user pool and sessions table are harmless, they have generated names and the new stack makes its own. Delete them in the console if you want them gone.

## Accounts: email, the tables and deploying over an existing stack

See [accounts.md](accounts.md) for what the routes and tables hold.

### Email from Cognito

The user pool uses Cognito's own sender (`no-reply@verificationemail.com`). It has a limit of about 50 emails a day
for the whole account and region. Sign-up codes, resends and password reset codes all count, so a burst of sign-ups
stops receiving mail until the next day. That is enough for a demo and not for real users.

To switch to Amazon SES:

1. In SES (us-east-1), verify a sender address or a domain. A new account is in the SES sandbox and can only mail
   verified addresses, so ask for production access before real users arrive.
2. In `infra/lib/auth.ts` add to the `UserPool` props
   `email: UserPoolEmail.withSES({ fromEmail: 'no-reply@<your domain>', fromName: 'explainGPT', sesRegion: 'us-east-1' })`
   (`UserPoolEmail` comes from `aws-cdk-lib/aws-cognito`). CDK adds the permission Cognito needs to send as that identity.
3. Run `cdk diff` and check the pool says an update and not `Replacement: True` before you deploy.
   `infra/test/stack.test.ts` pins `EmailConfiguration` as absent today, so change that assertion on purpose.

The text of the codes and the subjects can be changed with `userVerification` on the pool. That is also an in place update.

### Deploying over a table and pool that already exist

Nothing here was run against CloudFormation from this repo. What was checked: the synthesized template of the stack
before and after this change was compared, and only these properties differ for the sessions table and the user pool.

| Resource | Change | In place? |
|---|---|---|
| sessions table | `PointInTimeRecoverySpecification` on | yes |
| sessions table | `DeletionProtectionEnabled` on | yes |
| sessions table | global index `byUpdated` (adds the `updatedAt` attribute definition) | yes, DynamoDB builds it from the existing items in the background |
| user pool | `DeletionProtection: ACTIVE` | yes |

Key schema, billing mode, table name (none, it is generated) and the logical ids are unchanged, and the table keeps
`DeletionPolicy` and `UpdateReplacePolicy` `Retain`. The tests in `infra/test/stack.test.ts` ("does not touch what would
make CloudFormation replace the deployed sessions table") fail if one of those moves.

What would force a replacement, and is therefore not used:

- a local secondary index. The design in the spec called for one on `updatedAt`. DynamoDB only allows it when the table
  is created, so a global index is used instead.
- any change to the table's key schema or to a key attribute type, or giving it a `tableName`.
- for the user pool: changing the sign-in aliases (`signInAliases`), adding or changing custom schema attributes, or
  changing the pool name or the case sensitivity of user names.

Things to do around the deploy:

1. Take an on-demand backup of the sessions table first:
   `aws dynamodb create-backup --table-name <sessions table> --backup-name before-accounts`. The table name is in the
   console or `aws cloudformation describe-stack-resources`. Point-in-time recovery only starts when the deploy turns it on.
2. Run `npm exec -w infra -- cdk diff`. The sessions table and the pool must show as modified with no `Replacement`
   line. If the diff says `Replacement: True` for either, stop.
3. CloudFormation allows one global index to be created per update. This change adds exactly one. If the update fails
   because the index and the other table settings cannot change together, comment out `addGlobalSecondaryIndex` in
   `infra/lib/data.ts`, deploy, put it back and deploy again.
4. The index is built while the table keeps serving. The stack update waits for it. The new `sessions` code lists
   through the index, so a list call made before it is `ACTIVE` fails with a 500 and the web app shows the chats on the
   device.
5. Chats saved by the old version keep their 30 day `ttl` until their owner lists them (see accounts.md). Deletion
   protection means `cdk destroy` and `delete-table` now fail until it is turned off by hand, which is the point.

## Known limits

- **Route throttles are global.** API Gateway route throttling is shared by all callers, so it is a cost cap, not a fairness limit.
- Bucket and secret use `RETAIN`. `cdk destroy` leaves them, and so the user pool and the sessions table. Both also have deletion protection on.
- No custom domain: the TLS floor stays at CloudFront's default for `*.cloudfront.net`.

## Troubleshooting

- `Your account must be verified before you can add new CloudFront resources`: the account needs verification by AWS Support (days). Deploy with `--hosting amplify` meanwhile.
- Amplify mode, `get-app` fails: wrong `AWS_PROFILE`, a region other than us-east-1, or an app id that is not in the account. `NotFoundException` means the id is wrong.
- Amplify mode, `the Amplify app ... is connected to a Git repository`: `create-deployment` only works on apps made for manual deployments. Create one in the console (Deploy without Git) and use its id.
- Amplify mode, the browser shows CORS errors but `smoke` `cors` passes: the page was built against another API URL. Look at `web/.env.production` and rebuild with `npm run deploy -- --hosting amplify --amplify-app <id> --reuse-voice --skip-tests`.
- Amplify mode, `smoke` `cors` fails with `site origin`: the stack allows another origin than the site's. The deploy checks this against `SiteUrl`, so it usually means the site is served from a custom domain. Pass `--site-origin`.
- Amplify mode, files load as HTML (a model or the HDRI fails to parse): the rewrite rule's extension list lacks the file type. Add it to `BASE_EXTENSIONS` in `tools/deploy/amplify.mjs` and deploy again.

- `outline` fails with 401 or 403 and `health` passes: the guest signature does not match. Check that `web/.env.production` has `VITE_API_SIGN_HOST` equal to the stack output `ApiHost`, and that CloudFront forwards `Authorization` and the `x-amz-*` headers (`AllViewerExceptHostHeader` does). Calling the API URL directly with the same signing (no `VITE_API_SIGN_HOST`) tells you whether CloudFront is the cause.
- `outline` works but returns template lessons (`rules`): run `npm run deploy:secrets`, then wait for cold starts or deploy again.
- Console error naming `Content-Security-Policy`: the page asked for a host that is not in the policy above. Add it in `infra/lib/web.ts` and `infra/test/stack.test.ts`, which pins the host list.
- Voice warns with 503 `voice package not built`: the stack was deployed from a synth without `voice/build/lambda`. Run `npm run deploy` (it builds first).
- Voice warns with a timeout: a cold start on a busy minute. Run the smoke test again; if it repeats, raise the memory.
- A bucket upload that went wrong: run `npm run deploy -- --reuse-voice --skip-tests` again, it is idempotent. An Amplify job that failed can be run again the same way.

## Local dry runs that were done

No AWS call was made while writing this. Checked locally: `npm run synth -w infra` with and without the voice package, the infra tests, the voice build and its self test, the Lambda handler with test events (`voice/tests/test_lambda.py`), the web production build against fake stack outputs, the production build under the exact CSP in headless Chrome, `npm run deploy -- --dry-run` (both modes), `deploy:secrets --dry-run --from <file>`, and `npm run smoke` against a local stand-in that serves the build with the CloudFront headers and forwards to the dev backend and the voice handler. For the Amplify mode: stack tests for both modes, `cdk synth` with and without the context, the deploy and smoke helpers under test with a fake `aws`, a real zip checked with `unzip -t`, a smoke run against a local site and API on two ports (health, headers and cors passed there), and headless Chrome checking that the health fetch needs no preflight. Not checked: anything against a real Amplify app or API Gateway CORS.
