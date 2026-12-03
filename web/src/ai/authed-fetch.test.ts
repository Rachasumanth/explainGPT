import { describe, expect, it, vi } from 'vitest';
import type { Auth } from './auth';
import { createAuthedFetch } from './authed-fetch';

const auth = (forRequest: Auth['forRequest']) => ({ forRequest }) as Auth;

describe('createAuthedFetch', () => {
  it('sends the request to the URL and with the headers that auth chose', async () => {
    const forRequest = vi.fn(async () => ({ url: 'https://site.example/guest/tts/synthesize', headers: { authorization: 'AWS4 x', 'x-amz-date': 'd' } }));
    const base = vi.fn(async () => new Response('ok'));
    const f = createAuthedFetch(auth(forRequest), 'https://site.example', base as unknown as typeof fetch);
    const signal = new AbortController().signal;
    await f('/tts/synthesize', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"text":"hi"}', signal });
    expect(forRequest).toHaveBeenCalledWith({ method: 'POST', apiBase: 'https://site.example', path: '/tts/synthesize', body: '{"text":"hi"}' });
    expect(base).toHaveBeenCalledWith('https://site.example/guest/tts/synthesize', {
      method: 'POST',
      body: '{"text":"hi"}',
      signal,
      headers: { 'content-type': 'application/json', authorization: 'AWS4 x', 'x-amz-date': 'd' },
    });
  });

  it('defaults to GET without a body, which is what the health check sends', async () => {
    const forRequest = vi.fn(async () => ({ url: '/tts/health', headers: {} }));
    const f = createAuthedFetch(auth(forRequest), '', (async () => new Response('{}')) as typeof fetch);
    await f('/tts/health');
    expect(forRequest).toHaveBeenCalledWith({ method: 'GET', apiBase: '', path: '/tts/health', body: undefined });
  });

  it('rejects when credentials cannot be obtained, so the voice engine falls back instead of sending an unsigned request', async () => {
    const base = vi.fn();
    const f = createAuthedFetch(auth(async () => Promise.reject(new Error('no creds'))), '', base as unknown as typeof fetch);
    await expect(f('/tts/health')).rejects.toThrow('no creds');
    expect(base).not.toHaveBeenCalled();
  });

  it('refuses anything that is not a path on the API', async () => {
    const f = createAuthedFetch(auth(vi.fn()), '', vi.fn() as unknown as typeof fetch);
    await expect(f('https://evil.example/x')).rejects.toThrow(/path/);
    await expect(f('/tts/synthesize', { method: 'POST', body: new Blob(['x']) })).rejects.toThrow(/string/);
  });
});
