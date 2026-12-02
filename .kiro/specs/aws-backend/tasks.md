# AWS backend tasks

- [x] zod schemas shared with the web app (`backend/src/lib/schema.ts`)
- [x] handlers: health, lesson, doubt, media, sessions
- [x] provider adapters and cascade with key pools and cooldowns
- [x] rate limit with DynamoDB counter and memory counter
- [x] local dev server on loopback
- [x] CDK stacks: auth, data, api, web
- [x] IAM assertions: one role per function, no wildcard actions
- [x] property tests for INV-RL-1 to 4
- [ ] put real provider keys into the `explaingpt/providers` secret after the first deploy (manual)
- [ ] set `CLOUDFLARE_ACCOUNT_ID` for Workers AI
- [ ] move the Lambda runtime from Node 20 to a newer LTS before AWS blocks new Node 20 functions
- [ ] add an alarm on 5xx rate and on `ai_failed` events
- [ ] `POST /api/stt` (optional in the first version, not built)
