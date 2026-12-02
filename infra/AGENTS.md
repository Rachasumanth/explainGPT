# infra/

AWS CDK v2 (TypeScript). We synthesize and test, nobody deploys from this repo yet.

- `lib/auth.ts` Cognito. `lib/data.ts` DynamoDB and the provider secret. `lib/api.ts` HTTP API, Lambdas, throttles. `lib/web.ts` S3 and CloudFront. `lib/stack.ts` wires them.
- One execution role per Lambda, no `*` actions, no `*` resources for our own functions. Tests in `test/stack.test.ts` enforce this, so extend them with any new function.
- Secret values never go through CDK. The stack creates the empty secret, a person fills it.
- Keep the Lambda runtime constant in `lib/api.ts`.

Commands: `npm run typecheck -w infra`, `npm test -w infra`, `npm run synth -w infra`.
