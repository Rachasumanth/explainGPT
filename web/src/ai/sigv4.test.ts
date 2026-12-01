import { describe, expect, it } from 'vitest';
import { signRequest } from './sigv4';

describe('signRequest', () => {
  const base = {
    method: 'POST',
    url: 'https://abc123.execute-api.us-east-1.amazonaws.com/guest/api/lesson',
    body: '{"topic":"gravity"}',
    credentials: { accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY', sessionToken: 'tok' },
    region: 'us-east-1',
    date: new Date('2026-01-02T03:04:05Z'),
  };

  it('produces an execute-api signature with the headers API Gateway needs', async () => {
    const h = await signRequest(base);
    expect(h['authorization']).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/20260102\/us-east-1\/execute-api\/aws4_request, SignedHeaders=.*host.*, Signature=[0-9a-f]{64}$/);
    expect(h['x-amz-date']).toBe('20260102T030405Z');
    expect(h['x-amz-security-token']).toBe('tok');
    expect(h['content-type']).toBe('application/json');
  });

  it('is deterministic and depends on the body', async () => {
    const a = await signRequest(base);
    const b = await signRequest(base);
    const c = await signRequest({ ...base, body: '{"topic":"sound"}' });
    expect(a['authorization']).toBe(b['authorization']);
    expect(a['authorization']).not.toBe(c['authorization']);
  });

  it('does not return a Host header', async () => {
    const h = await signRequest(base);
    expect(Object.keys(h).map((k) => k.toLowerCase())).not.toContain('host');
  });

  it('signs the query string', async () => {
    const a = await signRequest({ ...base, method: 'GET', body: undefined, url: `${base.url}?q=a` });
    const b = await signRequest({ ...base, method: 'GET', body: undefined, url: `${base.url}?q=b` });
    expect(a['authorization']).not.toBe(b['authorization']);
  });
});
