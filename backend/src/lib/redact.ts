// The student's key must not appear in any output of the request that carried it (SEC-701, INV-BY-2).
// Handlers do not have to remember to scrub: a request registers its secrets here and every log line and the response
// body pass through `redact` on the way out.
import { AsyncLocalStorage } from 'node:async_hooks';

// Shorter than any key (8 characters or more), so a replacement can never contain one, and not letters, so a key
// such as "redacted" cannot be found inside it.
const REPLACEMENT = '***';
const store = new AsyncLocalStorage<readonly string[]>();

/** The forms a key can take once it has been written into JSON, a URL, a header or base64. */
export function variantsOf(secret: string): string[] {
  const forms = new Set<string>([
    secret,
    JSON.stringify(secret).slice(1, -1),
    encodeURIComponent(secret),
    encodeURI(secret),
    Buffer.from(secret, 'utf8').toString('base64'),
    Buffer.from(secret, 'utf8').toString('base64url'),
    Buffer.from(secret, 'utf8').toString('hex'),
    // Base64 of a longer string that contains the key does not contain the key's own base64, so the usual
    // prefixes are covered as well: "Bearer <key>" and "Basic <key>:".
    Buffer.from(`Bearer ${secret}`, 'utf8').toString('base64'),
    Buffer.from(`${secret}:`, 'utf8').toString('base64'),
  ]);
  return [...forms].filter((f) => f.length > 0);
}

/** Replaces every occurrence of every secret, in every form listed above. Longest forms first so none is left half done. */
export function redact(text: string, secrets: readonly string[]): string {
  if (!secrets.length) return text;
  const forms = [...new Set(secrets.filter(Boolean).flatMap(variantsOf))].sort((a, b) => b.length - a.length);
  let out = text;
  // Cutting a key out can join the text on both sides into a new occurrence, so repeat until nothing changes.
  // The cap keeps a hostile input from looping, and each pass is linear.
  for (let pass = 0; pass < 16; pass++) {
    const before = out;
    for (const f of forms) if (out.includes(f)) out = out.split(f).join(REPLACEMENT);
    if (out === before) break;
  }
  return out;
}

/** Runs `work` with these secrets registered for the logger and for `redactOutput`. */
export function withSecrets<T>(secrets: readonly (string | undefined)[], work: () => T): T {
  const list = secrets.filter((s): s is string => typeof s === 'string' && s.length > 0);
  return list.length ? store.run([...(store.getStore() ?? []), ...list], work) : work();
}

export function currentSecrets(): readonly string[] {
  return store.getStore() ?? [];
}

export function redactCurrent(text: string): string {
  return redact(text, currentSecrets());
}
