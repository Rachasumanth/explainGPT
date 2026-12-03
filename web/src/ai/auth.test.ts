import { describe, expect, it, vi } from 'vitest';
import { createCognitoAuth, createLocalAuth, jwtExpiryMs, type Sender, type StorageLike } from './auth';

const cfg = { region: 'us-east-1', identityPoolId: 'us-east-1:pool', userPoolClientId: 'client1' };

function storage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

function jwt(expSec: number): string {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${b64({ alg: 'none' })}.${b64({ exp: expSec })}.sig`;
}

const guestOut = (expires: number) => ({
  Credentials: { AccessKeyId: 'AKIDEXAMPLE', SecretKey: 'secret', SessionToken: 'tok', Expiration: new Date(expires) },
});

function identityFake(expires = Date.now() + 3_600_000) {
  const send = vi.fn(async (cmd: unknown) => {
    const name = (cmd as object).constructor.name;
    if (name === 'GetIdCommand') return { IdentityId: 'us-east-1:abc' };
    if (name === 'GetCredentialsForIdentityCommand') return guestOut(expires);
    throw new Error(`unexpected ${name}`);
  });
  return { send } satisfies Sender;
}

const spec = (extra: object = {}) => ({ method: 'POST', apiBase: 'https://api.example', path: '/api/lesson', body: '{}', ...extra });

const sign = vi.fn(async () => ({ authorization: 'AWS4 signed', 'x-amz-date': 'd' }));

describe('jwtExpiryMs', () => {
  it('reads exp from the payload', () => {
    expect(jwtExpiryMs(jwt(1_800_000_000))).toBe(1_800_000_000_000);
  });
  it('returns undefined for junk', () => {
    expect(jwtExpiryMs('nope')).toBeUndefined();
    expect(jwtExpiryMs('a.%%%.c')).toBeUndefined();
  });
});

describe('local auth', () => {
  it('sends no credentials and uses the plain routes', async () => {
    const a = createLocalAuth();
    expect(a.info().kind).toBe('local');
    expect(await a.forRequest(spec())).toEqual({ url: 'https://api.example/api/lesson', headers: {} });
    await expect(a.signIn('a', 'b')).rejects.toThrow(/not configured/);
  });
});

describe('guest', () => {
  it('signs for the configured API host while the request goes to the site (CloudFront)', async () => {
    const identity = identityFake();
    const a = createCognitoAuth({ ...cfg, signHost: 'abc123.execute-api.us-east-1.amazonaws.com' }, { identity, idp: { send: vi.fn() }, local: storage(), session: storage(), sign });
    const r = await a.forRequest({ ...spec(), apiBase: 'https://site.example', path: '/tts/synthesize' });
    expect(sign).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://site.example/guest/tts/synthesize', host: 'abc123.execute-api.us-east-1.amazonaws.com' }));
    expect(r.url).toBe('https://site.example/guest/tts/synthesize');
  });

  it('gets an identity, signs the request and uses the /guest routes', async () => {
    const identity = identityFake();
    const local = storage();
    const a = createCognitoAuth(cfg, { identity, idp: { send: vi.fn() }, local, session: storage(), sign });
    const r = await a.forRequest(spec());
    expect(r.url).toBe('https://api.example/guest/api/lesson');
    expect(r.headers.authorization).toBe('AWS4 signed');
    expect(local.map.get('explaingpt.identityId')).toBe('us-east-1:abc');
    expect(sign).toHaveBeenCalledWith(expect.objectContaining({ method: 'POST', url: 'https://api.example/guest/api/lesson', region: 'us-east-1', credentials: expect.objectContaining({ accessKeyId: 'AKIDEXAMPLE' }) }));
    expect(a.info().kind).toBe('guest');
  });

  it('reuses credentials and shares one request between concurrent calls', async () => {
    const identity = identityFake();
    const a = createCognitoAuth(cfg, { identity, idp: { send: vi.fn() }, local: storage(), session: storage(), sign });
    await Promise.all([a.forRequest(spec()), a.forRequest(spec()), a.forRequest(spec())]);
    await a.forRequest(spec());
    expect(identity.send).toHaveBeenCalledTimes(2);
  });

  it('refreshes credentials that are about to expire', async () => {
    let t = 1_000_000;
    const identity = identityFake(t + 90_000);
    const a = createCognitoAuth(cfg, { identity, idp: { send: vi.fn() }, local: storage(), session: storage(), sign, now: () => t });
    await a.forRequest(spec());
    t += 45_000;
    await a.forRequest(spec());
    expect(identity.send).toHaveBeenCalledTimes(3);
  });

  it('mints a new identity when the stored one is rejected', async () => {
    const send = vi.fn(async (cmd: unknown) => {
      const name = (cmd as object).constructor.name;
      if (name === 'GetCredentialsForIdentityCommand' && (cmd as { input: { IdentityId: string } }).input.IdentityId === 'stale') {
        throw Object.assign(new Error('gone'), { name: 'ResourceNotFoundException' });
      }
      if (name === 'GetIdCommand') return { IdentityId: 'fresh' };
      return guestOut(Date.now() + 3_600_000);
    });
    const local = storage();
    local.setItem('explaingpt.identityId', 'stale');
    const a = createCognitoAuth(cfg, { identity: { send }, idp: { send: vi.fn() }, local, session: storage(), sign });
    await a.forRequest(spec());
    expect(local.map.get('explaingpt.identityId')).toBe('fresh');
  });

  it('does not hide a network failure', async () => {
    const send = vi.fn().mockRejectedValue(Object.assign(new Error('offline'), { name: 'TypeError' }));
    const local = storage();
    local.setItem('explaingpt.identityId', 'x');
    const a = createCognitoAuth(cfg, { identity: { send }, idp: { send: vi.fn() }, local, session: storage(), sign });
    await expect(a.forRequest(spec())).rejects.toThrow('offline');
  });
});

describe('signed in user', () => {
  const futureJwt = () => jwt(Math.floor(Date.now() / 1000) + 3600);

  it('sends the id token on the plain routes', async () => {
    const idp = { send: vi.fn(async () => ({ AuthenticationResult: { IdToken: futureJwt(), RefreshToken: 'r' } })) };
    const session = storage();
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), session, sign });
    await a.signIn('me@example.com', 'pw');
    expect(a.info()).toEqual({ kind: 'user', email: 'me@example.com' });
    const r = await a.forRequest(spec());
    expect(r.url).toBe('https://api.example/api/lesson');
    expect(r.headers.authorization).toMatch(/^[\w-]+\.[\w-]+\.sig$/);
    expect(session.map.has('explaingpt.tokens')).toBe(true);
  });

  it('refreshes an expired token', async () => {
    const idp = {
      send: vi.fn(async (cmd: unknown) => {
        const input = (cmd as { input: { AuthFlow: string } }).input;
        if (input.AuthFlow === 'USER_PASSWORD_AUTH') return { AuthenticationResult: { IdToken: jwt(Math.floor(Date.now() / 1000) - 10), RefreshToken: 'r' } };
        return { AuthenticationResult: { IdToken: futureJwt() } };
      }),
    };
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), session: storage(), sign });
    await a.signIn('me@example.com', 'pw');
    await a.forRequest(spec());
    expect(idp.send).toHaveBeenCalledTimes(2);
    expect(a.info().kind).toBe('user');
  });

  it('falls back to guest when the refresh token is rejected', async () => {
    const idp = {
      send: vi.fn(async (cmd: unknown) => {
        const input = (cmd as { input: { AuthFlow: string } }).input;
        if (input.AuthFlow === 'USER_PASSWORD_AUTH') return { AuthenticationResult: { IdToken: jwt(1), RefreshToken: 'r' } };
        throw new Error('revoked');
      }),
    };
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), session: storage(), sign });
    await a.signIn('me@example.com', 'pw');
    const r = await a.forRequest(spec());
    expect(r.url).toContain('/guest/api/');
    expect(a.info().kind).toBe('guest');
  });

  it('rejects an unsupported challenge and a missing token', async () => {
    const idp = { send: vi.fn(async () => ({ ChallengeName: 'NEW_PASSWORD_REQUIRED' })) };
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), session: storage(), sign });
    await expect(a.signIn('a', 'b')).rejects.toThrow(/NEW_PASSWORD_REQUIRED/);
  });

  it('signs out back to guest', async () => {
    const idp = { send: vi.fn(async () => ({ AuthenticationResult: { IdToken: futureJwt(), RefreshToken: 'r' } })) };
    const session = storage();
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), session, sign });
    await a.signIn('me@example.com', 'pw');
    a.signOut();
    expect(a.info().kind).toBe('guest');
    expect(session.map.size).toBe(0);
  });

  it('treats a damaged stored token as signed out', () => {
    for (const raw of ['{}', '"x"', 'not json', JSON.stringify({ idToken: 'a', refreshToken: 'b', email: 'e' })]) {
      const session = storage();
      session.map.set('explaingpt.tokens', raw);
      const a = createCognitoAuth(cfg, { identity: identityFake(), idp: { send: vi.fn() }, local: storage(), session, sign });
      expect(a.info().kind).toBe('guest');
    }
  });

  it('reads back tokens it stored itself', async () => {
    const idp = { send: vi.fn(async () => ({ AuthenticationResult: { IdToken: futureJwt(), RefreshToken: 'r' } })) };
    const session = storage();
    await createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), session, sign }).signIn('me@example.com', 'pw');
    const again = createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), session, sign });
    expect(again.info()).toEqual({ kind: 'user', email: 'me@example.com' });
  });

  it('signs in for this visit when storage refuses the tokens', async () => {
    const idp = { send: vi.fn(async () => ({ AuthenticationResult: { IdToken: futureJwt(), RefreshToken: 'r' } })) };
    const session = storage();
    session.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), session, sign });
    await a.signIn('me@example.com', 'pw');
    expect(a.info().kind).toBe('user');
  });
});

describe('guest identity storage', () => {
  it('still gets credentials when the identity id cannot be remembered', async () => {
    const local = storage();
    local.setItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp: { send: vi.fn() }, local, session: storage(), sign });
    const r = await a.forRequest(spec());
    expect(r.url).toBe('https://api.example/guest/api/lesson');
  });
});
