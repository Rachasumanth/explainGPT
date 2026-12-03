import { describe, expect, it, vi } from 'vitest';
import { FakeAudioContext, fakeVoiceFetch } from '../audio/fake-audio';
import { createLocalEngine } from '../audio/local-engine';
import { createCognitoAuth, type Sender, type StorageLike } from './auth';
import { createAuthedFetch } from './authed-fetch';
import { readConfig } from './config';
import { signRequest } from './sigv4';

// The Amplify build: the site is on amplifyapp.com and the browser calls API Gateway directly. This is what
// tools/deploy/write-env.mjs writes for it, and none of the CloudFront assumptions (same origin, signing for another
// host) hold.
const API = 'https://abc123xyz0.execute-api.us-east-1.amazonaws.com';
const env = {
  VITE_API_URL: API,
  VITE_AWS_REGION: 'us-east-1',
  VITE_IDENTITY_POOL_ID: 'us-east-1:pool',
  VITE_USER_POOL_CLIENT_ID: 'client1',
};

function storage(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

const identity = {
  send: vi.fn(async (cmd: unknown) => {
    const name = (cmd as object).constructor.name;
    if (name === 'GetIdCommand') return { IdentityId: 'us-east-1:abc' };
    return { Credentials: { AccessKeyId: 'AKIDEXAMPLE', SecretKey: 'secret', SessionToken: 'tok', Expiration: new Date(Date.now() + 3_600_000) } };
  }),
} satisfies Sender;

function guestSetup() {
  const config = readConfig(env);
  const signed: Array<{ url: string; host?: string }> = [];
  const auth = createCognitoAuth(config.cognito!, {
    identity,
    idp: { send: vi.fn() },
    local: storage(),
    session: storage(),
    // The real signer, so the headers are the ones a browser would send. Only the inputs are recorded.
    sign: async (input) => (signed.push({ url: input.url, host: input.host }), signRequest(input)),
  });
  return { config, auth, signed };
}

describe('amplify build, cross origin', () => {
  it('uses the API Gateway URL as the base and signs for the host it calls', () => {
    const { config } = guestSetup();
    expect(config.apiBase).toBe(API);
    expect(config.cognito?.signHost).toBeUndefined();
  });

  it('sends guest AI calls to the /guest route on the API host, signed for that host', async () => {
    const { config, auth, signed } = guestSetup();
    const r = await auth.forRequest({ method: 'POST', apiBase: config.apiBase, path: '/api/lesson/outline', body: '{}' });
    expect(r.url).toBe(`${API}/guest/api/lesson/outline`);
    expect(signed).toEqual([{ url: r.url, host: undefined }]);
    expect(r.headers.authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/\d{8}\/us-east-1\/execute-api\/aws4_request, SignedHeaders=[^,]*\bhost\b/);
    // Only headers a CORS preflight allows (infra/lib/api.ts) may leave the browser, apart from the safelisted ones.
    const allowed = new Set(['content-type', 'authorization', 'x-amz-date', 'x-amz-security-token', 'x-amz-content-sha256']);
    for (const h of Object.keys(r.headers)) expect(allowed.has(h.toLowerCase()), h).toBe(true);
  });

  it('reaches the voice at the API URL plus /guest/tts, never at the site origin', async () => {
    const { config, auth } = guestSetup();
    const net = fakeVoiceFetch(() => ({ ms: 1000, wordTimes: '[[0,0],[6,350]]' }));
    const ctx = new FakeAudioContext({});
    const engine = createLocalEngine({
      fetch: createAuthedFetch(auth, config.apiBase, net.fetch),
      createContext: () => ctx,
      gestureTarget: null,
    });

    expect(await engine.ping()).toBe(true);
    const line = engine.speak('Water moves.');
    await vi.waitFor(() => expect(net.requests.length).toBeGreaterThan(1));
    line.cancel();

    const urls = net.requests.map((r) => r.url);
    expect(urls[0]).toBe(`${API}/guest/tts/health`);
    expect(urls[1]).toBe(`${API}/guest/tts/synthesize`);
    for (const u of urls) expect(new URL(u).origin).toBe(API);
  });
});
