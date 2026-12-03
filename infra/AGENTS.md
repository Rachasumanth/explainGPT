# infra/

AWS CDK v2 (TypeScript). We synthesize and test, nobody deploys from this repo yet.

- `lib/auth.ts` Cognito. `lib/data.ts` DynamoDB and the provider secret. `lib/api.ts` HTTP API, Lambdas, throttles. `lib/web.ts` S3 and CloudFront. `lib/csp.ts` the Content-Security-Policy. `lib/hosting.ts` the hosting switch. `lib/voice.ts` the Piper voice Lambda. `lib/stack.ts` wires them.
- One execution role per Lambda, no `*` actions, no `*` resources for our own functions. Tests in `test/stack.test.ts` enforce this, so extend them with any new function.
- Secret values never go through CDK. The stack creates the empty secret, a person fills it.
- Keep the Node runtime constant in `lib/api.ts` (Node 22) and the Python one in `lib/voice.ts`.
- Hosting: CloudFront by default. `cdk -c hosting=amplify -c siteOrigin=https://main.<app id>.amplifyapp.com` leaves out the distribution, the site bucket and the origin secret, and lets API Gateway answer CORS for that origin plus localhost. Stack tests for it are in `test/amplify.test.ts`.
- The site is uploaded by `tools/deploy`, not by CDK. CloudFront serves `/api/*`, `/guest/api/*`, `/tts/*`, `/guest/tts/*` and `/health` from the HTTP API on the same origin, see `docs/deploy.md`.

Commands: `npm run typecheck -w infra`, `npm test -w infra`, `npm run synth -w infra`.
