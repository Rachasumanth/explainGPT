# explainGPT

A browser app where a 3D teacher explains any topic in a virtual classroom. You type or speak a topic, the teacher lectures at a smartboard, picks up lab equipment, gestures and changes expression. You can interrupt with a doubt at any point. She answers in context and then carries on from where she stopped.

## How it fits together

```
web/      Vite + TypeScript + Three.js app: classroom scene, teacher, lesson state machine, HUD
backend/  Lambda handlers (Node 22): /api/lesson, /api/lesson/outline, /api/lesson/beat, /api/doubt, /api/media, /api/sessions, provider cascade
infra/    AWS CDK v2 stack: Cognito, API Gateway, Lambda, DynamoDB, Secrets Manager, S3 + CloudFront
tools/    node scripts that generate everything in web/public: equipment, converted models, animation clips
docs/     backend notes, rig and animation pipeline, equipment catalog, asset licenses
.kiro/    steering, specs, hooks, agents, MCP config and skills (see KIRO_WORKFLOW.md)
powers/   reusable Kiro power for the asset pipeline
```

The browser never talks to an AI provider. `/api/lesson` and `/api/doubt` go through a Lambda that tries Google AI, Groq, OpenRouter, Cohere, Mistral, NVIDIA NIM and Cloudflare Workers AI in turn, and the app shows which one answered. If every provider fails, the app plays a built-in template lesson. AWS access uses the AWS SDK for JavaScript v3 only.

## Run it locally

Needs Node 20 or newer.

```
npm install
cp .env.example .env.local        # add provider keys, comma separate several per provider
npm run dev -w backend            # API on http://localhost:8787
npm run dev -w web                # app on http://localhost:5173, /api is proxied to the backend
```

With no keys the lesson route answers 502 and the app falls back to its template lessons, so the UI still works.

## Checks

```
npm run typecheck                 # web, backend, infra
npm test                          # vitest in all four workspaces, includes property-based tests
npm run scan                      # fails if a key-shaped string is in any tracked file
npm run synth -w infra            # CDK synth, nothing is deployed
npm run build -w web
```

Live provider calls are off by default: `RUN_LIVE=1 npm test -w backend -- live`.

## Assets

Converted models, the 1500 generated equipment files and the animation clips are committed under `web/public`. To rebuild them see [docs/assets.md](docs/assets.md). Source art is not in git.

## Working with Kiro

Specs, steering, hooks and agents are checked in. Read [KIRO_WORKFLOW.md](KIRO_WORKFLOW.md) before you start a feature.

## Deploying

`AWS_PROFILE=<profile> npm run deploy` builds, deploys the stack, builds the web app against the stack outputs and uploads it. `npm run deploy:secrets` stores the provider keys and `npm run smoke -- <url>` checks the site. If CloudFront is not available to the account yet, `npm run deploy -- --hosting amplify --amplify-app <app id>` publishes to an existing Amplify Hosting app instead. Steps, what each one does and the known limits are in [docs/deploy.md](docs/deploy.md).

## License

Code is MIT, see [LICENSE](LICENSE). The converted character and classroom models come from a store license that does not allow redistributing them on their own, and the animation packs have their own licenses, see [docs/asset-licenses.md](docs/asset-licenses.md). Keep the repository private unless you have checked those terms.
