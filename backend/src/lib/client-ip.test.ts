import { describe, expect, it, vi } from 'vitest';
import { identityFrom } from './auth';
import { clientIp, parseViewerAddress } from './client-ip';
import type { ApiEvent } from './http';

const SECRET = 'k3J9xQ2mV7pL5wN8tR4yB6hD1sF0aZcE';
const EDGE = '130.176.1.1';

function event(headers: Record<string, string> = {}, sourceIp = EDGE, path = '/api/lesson/outline'): ApiEvent {
  return {
    headers,
    requestContext: {
      requestId: 'req-1',
      http: { method: 'POST', path, sourceIp, protocol: 'HTTP/1.1', userAgent: 't' },
      authorizer: { jwt: { claims: { sub: 'abc-123' } } },
    },
  } as unknown as ApiEvent;
}

describe('parseViewerAddress', () => {
  it.each([
    ['198.51.100.10:46532', '198.51.100.10'],
    ['[2001:db8:85a3::8a2e:370:7334]:46532', '2001:db8:85a3::8a2e:370:7334'],
    ['2a09:bac1:5b80:5b0::1:46532', '2a09:bac1:5b80:5b0::1'],
    [' 198.51.100.10:80 ', '198.51.100.10'],
    ['2001:DB8::1:443', '2001:db8::1'],
  ])('reads %s', (raw, ip) => expect(parseViewerAddress(raw)).toBe(ip));

  it.each([
    '', 'nonsense', '198.51.100.10', '198.51.100.10:', '198.51.100.10:99999', '198.51.100.10:port',
    '999.1.1.1:80', '[::1]', '[::1:80', 'a'.repeat(100), '198.51.100.10:80, 1.2.3.4:80',
  ])('rejects %j', (raw) => expect(parseViewerAddress(raw)).toBeUndefined());
});

describe('clientIp behind CloudFront', () => {
  it('uses the viewer address when the secret header matches', () => {
    const e = event({ 'x-origin-verify': SECRET, 'cloudfront-viewer-address': '198.51.100.10:46532' });
    expect(clientIp(e, SECRET)).toBe('198.51.100.10');
  });

  it('matches header names in any case', () => {
    const e = event({ 'X-Origin-Verify': SECRET, 'CloudFront-Viewer-Address': '198.51.100.10:1' });
    expect(clientIp(e, SECRET)).toBe('198.51.100.10');
  });

  it('ignores the viewer address when the secret header is wrong', () => {
    const e = event({ 'x-origin-verify': 'wrong', 'cloudfront-viewer-address': '198.51.100.10:46532' });
    expect(clientIp(e, SECRET)).toBe(EDGE);
  });

  it('ignores a forged viewer address with no secret header', () => {
    expect(clientIp(event({ 'cloudfront-viewer-address': '6.6.6.6:1' }), SECRET)).toBe(EDGE);
  });

  it('trusts nothing when no secret is configured, even if the header equals an empty value', () => {
    const e = event({ 'x-origin-verify': '', 'cloudfront-viewer-address': '6.6.6.6:1' });
    expect(clientIp(e, undefined)).toBe(EDGE);
    expect(clientIp(e, '')).toBe(EDGE);
  });

  it('refuses a configured secret that is too short to be a key', () => {
    const e = event({ 'x-origin-verify': 'short', 'cloudfront-viewer-address': '6.6.6.6:1' });
    expect(clientIp(e, 'short')).toBe(EDGE);
  });

  it('falls back to the edge IP when a verified request has a bad viewer address', () => {
    expect(clientIp(event({ 'x-origin-verify': SECRET, 'cloudfront-viewer-address': 'garbage' }), SECRET)).toBe(EDGE);
    expect(clientIp(event({ 'x-origin-verify': SECRET }), SECRET)).toBe(EDGE);
  });

  it('logs a mismatch without printing either value', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    clientIp(event({ 'x-origin-verify': 'wrong-value-wrong-value', 'cloudfront-viewer-address': '6.6.6.6:1' }), SECRET);
    const line = log.mock.calls.map((c) => String(c[0])).join('\n');
    log.mockRestore();
    expect(line).toContain('origin_verify_mismatch');
    expect(line).not.toContain(SECRET);
    expect(line).not.toContain('wrong-value');
    expect(line).not.toContain('6.6.6.6');
  });
});

describe('clientIp on a direct API Gateway call (dev)', () => {
  it('uses the API Gateway source IP when neither header is present', () => {
    expect(clientIp(event(), undefined)).toBe(EDGE);
    expect(clientIp(event(), SECRET)).toBe(EDGE);
  });

  it('reports unknown when the source IP is missing', () => {
    expect(clientIp(event({}, ''), undefined)).toBe('unknown');
  });
});

describe('identityFrom', () => {
  it('carries the verified viewer address into the identity', () => {
    const who = identityFrom(event({ 'x-origin-verify': SECRET, 'cloudfront-viewer-address': '198.51.100.10:1' }), SECRET);
    expect(who).toMatchObject({ userId: 'user:abc-123', ip: '198.51.100.10' });
  });

  it('keeps the old behaviour when called without a secret', () => {
    expect(identityFrom(event({ 'cloudfront-viewer-address': '6.6.6.6:1' })).ip).toBe(EDGE);
  });
});
