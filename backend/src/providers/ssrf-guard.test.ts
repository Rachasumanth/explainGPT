import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer as createHttpsServer, type Server } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createGuardedFetch, GuardError, httpsTransport, type LookupFn, type Transport } from './ssrf-guard';
import { ProviderHttpError } from './types';

const ok = (body = '{"ok":true}'): Awaited<ReturnType<Transport>> => ({ status: 200, headers: { 'content-type': 'application/json' }, body: new TextEncoder().encode(body) });

function setup(addresses: { address: string; family: 4 | 6 }[], reply = ok()) {
  const lookup = vi.fn<LookupFn>(async () => addresses);
  const transport = vi.fn<Transport>(async () => reply);
  return { lookup, transport, fetch: createGuardedFetch({ lookup, transport }) };
}

const PUBLIC = { address: '93.184.216.34', family: 4 as const };

describe('guarded fetch: what it refuses before connecting (SEC-702)', () => {
  it.each([
    ['the instance metadata address', '169.254.169.254'],
    ['loopback', '127.0.0.1'],
    ['a private range', '10.0.0.7'],
    ['carrier grade NAT', '100.64.1.1'],
    ['an IPv6 loopback', '::1'],
    ['an IPv4 mapped IPv6 address', '::ffff:169.254.169.254'],
    ['an IPv6 unique local address', 'fd00:ec2::254'],
  ])('refuses a name that resolves to %s and never calls the transport', async (_label, address) => {
    const s = setup([{ address, family: address.includes(':') ? 6 : 4 }]);
    await expect(s.fetch('https://rebind.example.com/v1/chat/completions', { method: 'POST', body: '{}' })).rejects.toBeInstanceOf(GuardError);
    expect(s.transport).not.toHaveBeenCalled();
  });

  it('refuses when only one of several answers is private', async () => {
    const s = setup([PUBLIC, { address: '169.254.169.254', family: 4 }]);
    await expect(s.fetch('https://api.example.com/v1', { method: 'POST', body: '{}' })).rejects.toMatchObject({ reason: 'address not allowed' });
    expect(s.transport).not.toHaveBeenCalled();
  });

  it('refuses an empty answer', async () => {
    const s = setup([]);
    await expect(s.fetch('https://api.example.com/v1')).rejects.toBeInstanceOf(GuardError);
  });

  it.each([
    'http://api.example.com/v1',
    'https://127.0.0.1/v1',
    'https://2130706433/v1',
    'https://0x7f.1/v1',
    'https://[::1]/v1',
    'https://api.example.com:8443/v1',
    'https://user:pw@api.example.com/v1',
    'https://localhost/v1',
    'https://api.example.com/v1?x=1',
  ])('refuses %s without doing a lookup', async (url) => {
    const s = setup([PUBLIC]);
    await expect(s.fetch(url, { method: 'POST', body: '{}' })).rejects.toBeInstanceOf(GuardError);
    expect(s.lookup).not.toHaveBeenCalled();
    expect(s.transport).not.toHaveBeenCalled();
  });

  it('refuses a host that is not on the allow list, so a known provider cannot be pointed elsewhere (SEC-703)', async () => {
    const lookup = vi.fn<LookupFn>(async () => [PUBLIC]);
    const transport = vi.fn<Transport>(async () => ok());
    const f = createGuardedFetch({ lookup, transport, allowedHosts: ['api.groq.com'] });
    await expect(f('https://api.example.com/v1')).rejects.toBeInstanceOf(GuardError);
    expect(lookup).not.toHaveBeenCalled();
    await expect(f('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', body: '{}' })).resolves.toBeInstanceOf(Response);
  });
});

describe('guarded fetch: what it does when the address is fine', () => {
  it('resolves once and connects to the address it checked, with the name kept for Host and TLS', async () => {
    const s = setup([{ address: '2606:4700:4700::1111', family: 6 }, PUBLIC]);
    const res = await s.fetch('https://API.Example.com/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer k', host: 'evil.test' }, body: '{"a":1}' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(s.lookup).toHaveBeenCalledTimes(1);
    expect(s.lookup).toHaveBeenCalledWith('api.example.com');
    const call = s.transport.mock.calls[0]![0];
    // IPv4 is preferred, and the connection goes to exactly the address that was checked.
    expect(call).toMatchObject({ ip: '93.184.216.34', family: 4, host: 'api.example.com', path: '/v1/chat/completions', method: 'POST', body: '{"a":1}' });
    expect(call.headers.authorization).toBe('Bearer k');
  });

  it('uses IPv6 when that is all there is', async () => {
    const s = setup([{ address: '2606:4700:4700::1111', family: 6 }]);
    await s.fetch('https://api.example.com/v1');
    expect(s.transport.mock.calls[0]![0]).toMatchObject({ ip: '2606:4700:4700::1111', family: 6 });
  });

  it.each([301, 302, 303, 307, 308])('refuses a %i redirect instead of following it', async (status) => {
    const s = setup([PUBLIC], { status, headers: { location: 'http://169.254.169.254/latest/meta-data/' }, body: new Uint8Array() });
    await expect(s.fetch('https://api.example.com/v1', { method: 'POST', body: '{}' })).rejects.toMatchObject({ reason: 'redirect refused' });
    expect(s.transport).toHaveBeenCalledTimes(1);
  });

  it('hands error statuses to the adapter as a normal response', async () => {
    const s = setup([PUBLIC], { status: 401, headers: {}, body: new TextEncoder().encode('{"error":"bad key"}') });
    const res = await s.fetch('https://api.example.com/v1');
    expect(res.ok).toBe(false);
    expect(res.status).toBe(401);
  });

  it('stops waiting for a slow lookup when the call is aborted', async () => {
    const lookup: LookupFn = () => new Promise(() => undefined);
    const f = createGuardedFetch({ lookup, transport: async () => ok() });
    const c = new AbortController();
    const p = f('https://api.example.com/v1', { signal: c.signal });
    c.abort();
    await expect(p).rejects.toMatchObject({ reason: 'timeout' });
  });

  it('reports a failed lookup as a network error, not as a refusal', async () => {
    const f = createGuardedFetch({ lookup: async () => { throw new Error('ENOTFOUND'); }, transport: async () => ok() });
    await expect(f('https://api.example.com/v1')).rejects.toMatchObject({ status: 0, reason: 'network error' });
  });
});

// A real TLS server on loopback. The guard never allows loopback, so this exercises the transport on its own:
// it has to connect to the IP it was given, send the name in SNI and Host, check the certificate against the name,
// and cap what it reads.
describe('https transport', () => {
  let dir: string;
  let server: Server;
  let port = 0;
  let cert = '';
  const seen: { host?: string; servername?: string; body: string }[] = [];
  let mode: 'json' | 'redirect' | 'big' = 'json';

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'ssrf-test-'));
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(dir, 'k.pem'), '-out', join(dir, 'c.pem'), '-days', '1', '-subj', '/CN=api.example.com', '-addext', 'subjectAltName=DNS:api.example.com'], { stdio: 'ignore' });
    cert = readFileSync(join(dir, 'c.pem'), 'utf8');
    server = createHttpsServer({ key: readFileSync(join(dir, 'k.pem')), cert }, (req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        seen.push({ host: req.headers.host, servername: (req.socket as unknown as { servername?: string }).servername, body: Buffer.concat(chunks).toString('utf8') });
        if (mode === 'redirect') {
          res.writeHead(302, { location: 'http://169.254.169.254/' });
          res.end();
        } else if (mode === 'big') {
          res.writeHead(200, { 'content-type': 'text/plain' });
          res.end('x'.repeat(10_000));
        } else {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end('{"pong":true}');
        }
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    port = (server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise<void>((r) => server.close(() => r()));
    rmSync(dir, { recursive: true, force: true });
  });

  const base = { ip: '127.0.0.1', family: 4 as const, host: 'api.example.com', path: '/v1/x', method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"q":1}', maxBytes: 4096 };

  it('connects to the given address and sends the name as Host and SNI', async () => {
    mode = 'json';
    seen.length = 0;
    const res = await httpsTransport({ port, ca: cert })(base);
    expect(res.status).toBe(200);
    expect(new TextDecoder().decode(res.body)).toBe('{"pong":true}');
    expect(seen[0]).toMatchObject({ host: 'api.example.com', servername: 'api.example.com', body: '{"q":1}' });
  });

  it('rejects a certificate that is not valid for the name', async () => {
    await expect(httpsTransport({ port, ca: cert })({ ...base, host: 'other.example.com' })).rejects.toMatchObject({ reason: 'network error' });
  });

  it('rejects a server that the system does not trust', async () => {
    await expect(httpsTransport({ port })(base)).rejects.toMatchObject({ reason: 'network error' });
  });

  it('returns a redirect as it is and leaves following it to nobody', async () => {
    mode = 'redirect';
    seen.length = 0;
    const res = await httpsTransport({ port, ca: cert })(base);
    expect(res.status).toBe(302);
    expect(seen).toHaveLength(1);
  });

  it('stops reading an answer that is over the cap (SEC-704)', async () => {
    mode = 'big';
    const err = await httpsTransport({ port, ca: cert })({ ...base, maxBytes: 1000 }).then(() => undefined, (e: unknown) => e);
    expect(err).toBeInstanceOf(ProviderHttpError);
    expect(err).toMatchObject({ reason: 'output too large' });
  });

  it('stops when the signal aborts', async () => {
    mode = 'json';
    const c = new AbortController();
    c.abort();
    await expect(httpsTransport({ port, ca: cert })({ ...base, signal: c.signal })).rejects.toBeInstanceOf(ProviderHttpError);
  });
});
