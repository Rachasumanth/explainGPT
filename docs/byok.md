# Bring your own key

A student can paste their own API key for one provider and use it for their lessons. The key lives in the
browser. It goes in the JSON body of each AI request, the backend uses it for that request, and then it is gone.
Spec: `.kiro/specs/byok/`.

## Request shape

Every AI route (`/api/lesson`, `/api/lesson/outline`, `/api/lesson/beat`, `/api/doubt`, `/api/chat`) accepts an
optional `userLlm` object, and `POST /api/byok/test` requires it:

```json
{ "userLlm": { "provider": "groq", "apiKey": "...", "model": "openai/gpt-oss-120b", "baseUrl": "...", "accountId": "..." } }
```

- `provider` is one of the ids in `BYOK_PROVIDERS` (`backend/src/lib/byok.ts`): groq, google, openrouter, cohere,
  mistral, nvidia, cloudflare, openai, anthropic, together, deepseek, fireworks, xai, custom.
- `model` is optional except for `custom`. Without it the provider's default from the table is used.
- `baseUrl` is only read for `custom`. For every other provider it is dropped by the schema, so the host is always
  the one in the table (SEC-703).
- `accountId` is only read for `cloudflare`, 32 hex characters.
- The key has to be 8 to 512 printable ASCII characters with no whitespace, because it goes into an HTTP header.

With `userLlm` present the request uses only that provider and model, for every agent (planner, object finder,
beat director, doubt). The shared keys are not touched. `meta.byok` is `true` on the answer, and the web app shows
"Using your key" with the provider and model.

Wire formats: Anthropic and Google use their native APIs. Everything else, Cohere through its compatibility
endpoint, uses the OpenAI chat format (BY-10).

## When the key fails

The backend answers `502 { error: "user_key_failed", cause, provider, message }`. `cause` is one of a fixed list
(`BYOK_CAUSES`): `invalid_key`, `no_access`, `model_not_found`, `rate_limited`, `quota`, `rejected`, `timeout`,
`unreachable`, `provider_error`, `bad_response`, `blocked_url`. It is derived from the HTTP status and our own
reason strings. The provider's response body is never read for this and never forwarded (SEC-705).

There is no fallback to the shared keys. The director agents also stop on a failure that will repeat with the same
key (invalid, no access, unknown model, quota, rejected, blocked address) instead of falling back to rule based
directions, so the student sees the cause. A timeout or a 5xx from the provider still falls back to rules (DS-8).

In the web app the failure shows a notice above the composer with "Fix my key" (opens Settings at the key section)
and "Switch to the shared service" (turns the key off, keeps it saved, and retries the call).

`POST /api/byok/test` makes one request with `max_tokens` 256 and answers `200 { ok: true, provider, model,
latencyMs }` or `200 { ok: false, cause, message }`. A body that fails validation is a normal `400`.

## The address guard

`backend/src/providers/ssrf-guard.ts` is the only way the backend calls a host the student influenced. The same
guarded fetch carries every BYOK request, known providers included.

1. `lib/url-policy.ts` checks the URL text before anything is parsed or resolved. The host has to be an ASCII DNS
   name with at least two labels whose last label starts with a letter, so no IPv4 notation can pass (decimal,
   octal, hex, short forms, trailing dot). Refused outright: anything outside printable ASCII (this covers unicode
   dots and full-width digits), `@`, `\`, `%`, `?`, `#`, IP literals, ports other than 443, `http`, names ending in
   `localhost`, `local`, `internal`, `lan` and similar. The URL parser is used afterwards to confirm it sees the
   same host, never to clean the input up.
2. The host is resolved once with `getaddrinfo`, all answers. If any answer is not public, the request is refused.
   `lib/ip-policy.ts` blocks the IANA special-purpose IPv4 ranges including loopback, private, CGNAT, link-local
   (`169.254.0.0/16`, so the instance metadata address) and multicast, and allows only global unicast IPv6
   (`2000::/3` minus documentation, Teredo and 6to4). IPv4-mapped IPv6 is not in `2000::/3`, so it is refused.
3. The socket connects to the address that was checked. The transport gets an IP literal, so there is no second
   lookup. The host name is kept for the `Host` header, SNI and the certificate check.
4. Redirects are refused (any 3xx). The response body is read up to 256 KB and the request aborts at the usual
   deadlines.
5. A known provider also passes `allowedHosts` with its one fixed host.

Tests: `url-policy.property.test.ts` and `ip-policy.property.test.ts` cover notation tricks (INV-BY-1),
`ssrf-guard.test.ts` covers the pinning, the refusals and a real TLS server for the transport.

## Keeping the key out of output

`lib/redact.ts` registers the key (and the Cloudflare account id) for the duration of a request with
`AsyncLocalStorage`. `logEvent` runs every line through `redact`, and `handlers/user-cascade.ts` redacts the
response body before it leaves. `redact` also removes the JSON-escaped, URL-encoded, base64, base64url and hex
forms of the key. Provider errors carry only a status and a fixed reason. `redact.property.test.ts` fuzzes keys and
`handlers.byok.test.ts` runs random keys through the handlers with a provider that echoes them (INV-BY-2).

Not logged anywhere: request bodies. API Gateway's access log format has no headers or bodies, and a stack test
keeps it that way (SEC-707).

Rate limits, auth and throttles are the same as for any AI route, under their own counter scope for the test route
(`byok_test`). A key does not raise any limit (SEM-701).

## In the browser

- `web/src/ai/byok-store.ts` keeps the key in `sessionStorage`, or in `localStorage` when "Remember on this device"
  is on. Only one copy exists. Remove erases both. Sign-out clears a session-only key and keeps a remembered one
  (BY-8). Nothing is sent to threads, sessions or prefs (BY-9).
- A saved key can be switched off without deleting it ("Use my key for lessons").
- The key is shown masked, first 3 and last 4 characters (1 and 2 for keys under 14 characters).
- The key field is a password input with `autocomplete="off"`, and the key is never put in a URL.
- The model field is filled with the provider default. A model equal to the default is not stored.

## Known limits

- The default model names are the cheap, common ones as of this change. Providers rename models, and the student
  can type any other name.
- Google answers 400 for a bad key, which shows as "rejected" with the hint to check the key and the model name,
  not as "invalid key".
- Custom endpoints must have a public DNS name on port 443. Self-hosted servers on a private address or another port
  cannot be reached, by design.
- A custom endpoint's TLS certificate has to chain to the system trust store.
