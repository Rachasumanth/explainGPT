---
inclusion: always
---
# Tech stack

- Frontend: Vite + TypeScript (strict) + Three.js. No UI framework, plain DOM for the HUD.
- Backend: AWS Lambda (Node 20, TypeScript) behind API Gateway HTTP API. DynamoDB for sessions, Cognito for auth, S3 + CloudFront for static hosting and model files, Secrets Manager for provider keys.
- Infra: AWS CDK v2 in TypeScript under `infra/`. We only write and `cdk synth` it, nobody deploys from this repo yet.
- Use AWS SDK for JavaScript v3 modular clients only. No Firebase packages anywhere.
- AI providers sit behind our own `/api/ai` Lambda, never called from the browser. Free-tier providers: Google AI, Groq, OpenRouter, Cohere, Mistral, NVIDIA NIM, Cloudflare Workers AI. Keys come from env vars (local `.env.local`, cloud Secrets Manager). See `.env.example`.
- Package manager: npm workspaces (`web`, `backend`, `infra`, `tools`).

## Commands
- install: `npm install`
- typecheck: `npm run typecheck`
- unit tests: `npm test` (vitest)
- web dev: `npm run dev -w web`
- web build: `npm run build -w web`
- infra check: `npm run synth -w infra`
