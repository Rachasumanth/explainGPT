# BYOK design
- Contract: `backend/src/lib/byok.ts` (zod `UserLlmSchema { provider, apiKey, model?, baseUrl?, accountId? }`, provider ids, default models, fixed hosts) shared with web like `schema.ts`.
- Transport: a `userLlm` object in the JSON body of the existing AI routes plus `POST /api/byok/test`. Bodies are not logged and are inside the 64 KB cap. Route throttles and IAM stay the same.
- Backend: `providers/user-provider.ts` builds a one-off adapter (OpenAI-compatible, Anthropic, Google native) with an `ssrf-guard.ts` that resolves, checks and pins the address (undici `connect` lookup hook), no redirects, 256 KB read cap. The cascade gets a `forceProvider` path used when `userLlm` is present. The director agents use the same path for planner, finder and beat calls, with one model for all.
- Redaction: one `redact()` helper applied to every error message and log line in that path, with a test that fuzzes keys.
- Web: `web/src/ai/byok-store.ts` (session or local storage, mask, clear), `web/src/ui/modals/settings.ts` section, the AI client adds `userLlm` to bodies, status line shows the badge, friendly errors (BY-6).
