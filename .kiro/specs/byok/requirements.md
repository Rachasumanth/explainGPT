# Bring your own key (BYOK)

A section in the app where a visitor enters their own API key for any AI provider and uses it for their lessons. The key lives in their browser. The server uses it for the one request and forgets it.

## Functional
- **BY-1** WHEN the student opens Settings THE SYSTEM SHALL show a "Use my own API key" section with a provider list: Groq, Google AI, OpenRouter, Cohere, Mistral, NVIDIA NIM, Cloudflare Workers AI (also asks for the account id), OpenAI, Anthropic, Together AI, DeepSeek, Fireworks, xAI, and "Custom OpenAI-compatible" (base URL, model name).
- **BY-2** WHEN a provider is chosen THE SYSTEM SHALL show a model field filled with a sensible default and a link to that provider's key page, and for Custom SHALL require an https base URL.
- **BY-3** WHEN the student presses "Test key" THE SYSTEM SHALL make one tiny request through the backend and show success with the model name, or a plain reason (invalid key, no access to the model, rate limited, unreachable) without ever showing the key.
- **BY-4** WHEN the student saves a key THE SYSTEM SHALL store it only in this browser: `sessionStorage` by default, `localStorage` when "Remember on this device" is on, and SHALL show it masked (first 3 and last 4 characters) with Replace and Remove buttons. Remove SHALL erase it from both.
- **BY-5** WHEN a key is saved THE SYSTEM SHALL send it, with the provider, model and (for Custom) base URL, in every AI request (outline, beat, doubt, chat, lesson) and use only that provider for the request. The shared server keys SHALL NOT be used for that request.
- **BY-6** WHEN the student's key fails (invalid, quota, model not found, timeout) THE SYSTEM SHALL show a calm message naming the cause and offering "Switch to the shared service" and "Fix my key", and SHALL NOT silently fall back to the shared keys.
- **BY-7** WHEN a request uses the student's key THE SYSTEM SHALL show "Using your key" with the provider and model in the status line.
- **BY-8** WHEN the student signs out THE SYSTEM SHALL keep a device-remembered key but clear a session-only key.
- **BY-9** WHEN a key is saved THE SYSTEM SHALL NOT sync it to the account, the sessions table, or any other server storage.
- **BY-10** WHEN a provider needs a different request shape (Anthropic, Google) THE SYSTEM SHALL use that provider's native API; all others use the OpenAI-compatible chat format.

## Security
- **SEC-701 (CWE-312/522)** WHEN a key arrives at the backend THE SYSTEM SHALL keep it only in memory for that request and SHALL NOT write it to logs, errors, DynamoDB, caches, metrics or the response.
- **SEC-702 (CWE-918)** WHEN a base URL is given THE SYSTEM SHALL accept only `https`, port 443, a host that is not an IP literal, resolve it, refuse any address that is loopback, private, link-local (169.254.0.0/16 including the instance metadata address), CGNAT, multicast or IPv6 equivalents, connect to the address it checked (no second lookup), and refuse redirects.
- **SEC-703 (CWE-918)** WHEN a known provider is chosen THE SYSTEM SHALL use that provider's fixed host from an allow list and SHALL ignore any base URL sent with it.
- **SEC-704 (CWE-770)** WHEN BYOK requests arrive THE SYSTEM SHALL apply the same per-identity and per-IP limits as shared requests and cap the response size read from the provider at 256 KB and the wait at the existing deadlines.
- **SEC-705 (CWE-209)** WHEN a provider returns an error THE SYSTEM SHALL map it to a fixed category and message and SHALL NOT forward the provider's response body.
- **SEC-706 (CWE-1021/79)** WHEN the key is typed or displayed THE SYSTEM SHALL use a password-type input with `autocomplete="off"`, never put it in the URL, and render text with `textContent`.
- **SEC-707 (CWE-345)** WHEN CloudFront or API Gateway is configured THE SYSTEM SHALL not log request bodies or the custom key headers, and the CSP SHALL not need to change for BYOK (the browser only talks to our API).
- **SEM-701** WHEN a BYOK request is made THE SYSTEM SHALL treat the sender exactly like any other caller (same auth, same limits); a key never grants extra routes or higher limits.

## Property-based invariants
- **INV-BY-1** WHEN any URL string is validated THE SYSTEM SHALL accept it only if it is https on port 443 with a public hostname, and SHALL reject every string that parses to a private, loopback or link-local address in any notation (decimal, octal, hex, IPv6-mapped, trailing dot, userinfo tricks).
- **INV-BY-2** WHEN any request, error or log record is produced with a key present THE SYSTEM SHALL produce no output containing the key text.
