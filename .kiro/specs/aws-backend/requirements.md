# AWS backend requirements
Routes (HTTP API, JWT authorizer from Cognito): `POST /api/lesson`, `POST /api/doubt`, `POST /api/stt` (optional), `GET /api/media?q=` (allow-listed image search proxy), `GET/PUT /api/sessions/{id}`, `GET /health` (public).
Resources: Cognito user pool + identity pool (guest access enabled), DynamoDB `sessions` table (pk `userId`, sk `sessionId`, TTL 30 days) and `ratelimit` table, Secrets Manager secret `explaingpt/providers`, S3 bucket + CloudFront for `web/dist` and `models`, CloudWatch log groups with 14-day retention, API Gateway throttling.
Frontend auth: `@aws-sdk/client-cognito-identity` for guest credentials and `@aws-sdk/client-cognito-identity-provider` for email sign-in. Direct DynamoDB access from the browser is not allowed, everything goes through the API.
Local dev: `backend/src/dev-server.ts` runs the same handlers on `localhost:8787`, reads `.env.local`, skips JWT checks only when `NODE_ENV=development`.
