// What a user supplied https address must look like before the backend resolves it (SEC-702, INV-BY-1).
// Pure string checks with no imports, so the browser can show the same verdict while the student types.
//
// The check is an allow list on the raw text, not a clean-up of whatever the WHATWG URL parser makes of it. The parser
// rewrites decimal, octal and hex hosts, drops tabs and newlines, maps unicode dots to ".", and treats "\" as "/", so
// every one of those would turn a string that looks harmless into an address that is not. Here the host has to be a
// plain ASCII DNS name whose last label starts with a letter. No IPv4 notation can pass that, and nothing is normalised.
// The resolver check in ssrf-guard.ts covers names that point at private addresses.

export type UrlRefusal =
  | 'not_text'
  | 'too_long'
  | 'bad_characters'
  | 'not_https'
  | 'userinfo'
  | 'query_or_fragment'
  | 'bad_authority'
  | 'port'
  | 'ip_literal'
  | 'bad_host'
  | 'internal_host'
  | 'bad_path';

export type UrlCheck = { ok: true; host: string; path: string; href: string } | { ok: false; reason: UrlRefusal };

export const MAX_URL_CHARS = 300;

// Names that exist only on private networks. Resolving them would be refused anyway, this stops the lookup.
const INTERNAL_SUFFIXES = ['localhost', 'local', 'internal', 'localdomain', 'lan', 'home', 'corp', 'intranet', 'private', 'arpa', 'test', 'invalid', 'example'];

const PRINTABLE_ASCII = /^[\x21-\x7e]+$/;
// One label per group, so a failing match never rescans. The input is capped at MAX_URL_CHARS anyway.
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD = /^[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
const PATH_SEGMENT = /^[A-Za-z0-9._~:+-]*$/;

function fail(reason: UrlRefusal): UrlCheck {
  return { ok: false, reason };
}

export function checkHttpsUrl(raw: unknown, maxLength = MAX_URL_CHARS): UrlCheck {
  if (typeof raw !== 'string') return fail('not_text');
  if (raw.length === 0 || raw.length > maxLength) return fail('too_long');
  // Whitespace, control characters and anything outside ASCII (unicode dots, full-width digits, bidi marks) end here.
  if (!PRINTABLE_ASCII.test(raw)) return fail('bad_characters');
  if (!/^https:\/\//i.test(raw)) return fail('not_https');
  if (raw.includes('@')) return fail('userinfo');
  if (raw.includes('?') || raw.includes('#')) return fail('query_or_fragment');
  // Backslash is a slash to the URL parser, and "%" would let an encoded dot or digit through.
  if (raw.includes('\\') || raw.includes('%')) return fail('bad_characters');

  const rest = raw.slice('https://'.length);
  const slash = rest.indexOf('/');
  const authority = slash < 0 ? rest : rest.slice(0, slash);
  const path = slash < 0 ? '/' : rest.slice(slash);
  if (!authority) return fail('bad_authority');
  if (authority.includes('[') || authority.includes(']')) return fail('ip_literal');

  let host = authority;
  const colon = authority.indexOf(':');
  if (colon >= 0) {
    // 443 written out is the same as none. Every other port, and an empty one, is refused.
    if (authority.slice(colon) !== ':443') return fail('port');
    host = authority.slice(0, colon);
  }
  host = host.toLowerCase();

  if (host.length > 253) return fail('bad_host');
  const labels = host.split('.');
  // A single label (localhost, an intranet name) and a trailing dot (empty last label) are both refused.
  if (labels.length < 2) return fail('bad_host');
  for (const l of labels) if (!LABEL.test(l)) return fail('bad_host');
  // The last label starts with a letter, so the host is never a number in any notation.
  if (!TLD.test(labels[labels.length - 1]!)) return fail('bad_host');
  if (INTERNAL_SUFFIXES.includes(labels[labels.length - 1]!)) return fail('internal_host');

  const segments = path.split('/').slice(1);
  for (const s of segments) {
    if (s === '.' || s === '..' || !PATH_SEGMENT.test(s)) return fail('bad_path');
  }
  const href = `https://${host}${path}`;
  // Last check: the URL parser has to read exactly what was checked here. A label such as "xn--0" is punycode that does
  // not decode, so the parser refuses a host this function would otherwise have let through.
  try {
    const u = new URL(href);
    if (u.hostname !== host || u.port !== '' || u.username !== '' || u.password !== '' || u.pathname !== path) return fail('bad_host');
  } catch {
    // An address the parser rejects is not one we call.
    return fail('bad_host');
  }
  return { ok: true, host, path, href };
}

export const URL_REFUSAL_TEXT: Record<UrlRefusal, string> = {
  not_text: 'Enter a web address.',
  too_long: 'That address is empty or too long.',
  bad_characters: 'The address has characters that are not allowed.',
  not_https: 'The address has to start with https://.',
  userinfo: 'Leave the user name and password out of the address.',
  query_or_fragment: 'Leave the ? and # parts out of the address.',
  bad_authority: 'The address has no host name.',
  port: 'Only the standard https port is allowed.',
  ip_literal: 'Use a host name, not an IP address.',
  bad_host: 'Use a public host name such as api.example.com.',
  internal_host: 'That host name is for private networks.',
  bad_path: 'The path part of the address has characters that are not allowed.',
};
