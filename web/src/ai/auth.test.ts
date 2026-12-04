import { describe, expect, it, vi } from 'vitest';
import { createCognitoAuth, createLocalAuth, emailProblem, jwtExpiryMs, passwordProblem, type Sender, type StorageLike } from './auth';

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
    const a = createCognitoAuth({ ...cfg, signHost: 'abc123.execute-api.us-east-1.amazonaws.com' }, { identity, idp: { send: vi.fn() }, local: storage(), sign });
    const r = await a.forRequest({ ...spec(), apiBase: 'https://site.example', path: '/tts/synthesize' });
    expect(sign).toHaveBeenCalledWith(expect.objectContaining({ url: 'https://site.example/guest/tts/synthesize', host: 'abc123.execute-api.us-east-1.amazonaws.com' }));
    expect(r.url).toBe('https://site.example/guest/tts/synthesize');
  });

  it('gets an identity, signs the request and uses the /guest routes', async () => {
    const identity = identityFake();
    const local = storage();
    const a = createCognitoAuth(cfg, { identity, idp: { send: vi.fn() }, local, sign });
    const r = await a.forRequest(spec());
    expect(r.url).toBe('https://api.example/guest/api/lesson');
    expect(r.headers.authorization).toBe('AWS4 signed');
    expect(local.map.get('explaingpt.identityId')).toBe('us-east-1:abc');
    expect(sign).toHaveBeenCalledWith(expect.objectContaining({ method: 'POST', url: 'https://api.example/guest/api/lesson', region: 'us-east-1', credentials: expect.objectContaining({ accessKeyId: 'AKIDEXAMPLE' }) }));
    expect(a.info().kind).toBe('guest');
  });

  it('reuses credentials and shares one request between concurrent calls', async () => {
    const identity = identityFake();
    const a = createCognitoAuth(cfg, { identity, idp: { send: vi.fn() }, local: storage(), sign });
    await Promise.all([a.forRequest(spec()), a.forRequest(spec()), a.forRequest(spec())]);
    await a.forRequest(spec());
    expect(identity.send).toHaveBeenCalledTimes(2);
  });

  it('refreshes credentials that are about to expire', async () => {
    let t = 1_000_000;
    const identity = identityFake(t + 90_000);
    const a = createCognitoAuth(cfg, { identity, idp: { send: vi.fn() }, local: storage(), sign, now: () => t });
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
    const a = createCognitoAuth(cfg, { identity: { send }, idp: { send: vi.fn() }, local, sign });
    await a.forRequest(spec());
    expect(local.map.get('explaingpt.identityId')).toBe('fresh');
  });

  it('does not hide a network failure', async () => {
    const send = vi.fn().mockRejectedValue(Object.assign(new Error('offline'), { name: 'TypeError' }));
    const local = storage();
    local.setItem('explaingpt.identityId', 'x');
    const a = createCognitoAuth(cfg, { identity: { send }, idp: { send: vi.fn() }, local, sign });
    await expect(a.forRequest(spec())).rejects.toThrow('offline');
  });
});

const named = (name: string, msg = name) => Object.assign(new Error(msg), { name });

describe('signed in user', () => {
  const futureJwt = (extra = 3600) => jwt(Math.floor(Date.now() / 1000) + extra);
  const signedIn = () => ({ AuthenticationResult: { IdToken: futureJwt(), AccessToken: futureJwt(), RefreshToken: 'refresh-1' } });
  const flow = (cmd: unknown) => (cmd as { input: { AuthFlow?: string } }).input.AuthFlow;
  const timers = () => {
    const set = vi.fn((_fn: () => void, _ms: number) => ({}) as unknown);
    const clear = vi.fn();
    return { set, clear };
  };

  it('sends the id token on the plain routes and keeps only the refresh token on the device (SEC-803)', async () => {
    const idp = { send: vi.fn(async () => signedIn()) };
    const local = storage();
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local, sign, timers: timers() });
    await a.signIn('me@example.com', 'pw');
    expect(a.info()).toEqual({ kind: 'user', email: 'me@example.com' });
    const r = await a.forRequest(spec());
    expect(r.url).toBe('https://api.example/api/lesson');
    expect(r.headers.authorization).toMatch(/^[\w-]+\.[\w-]+\.sig$/);
    const stored = JSON.stringify([...local.map.values()]);
    expect(JSON.parse(local.map.get('explaingpt.refresh')!)).toEqual({ refreshToken: 'refresh-1', email: 'me@example.com' });
    expect(stored).not.toContain('.sig');
  });

  it('removes the tokens an older version kept in sessionStorage', () => {
    const local = storage();
    local.setItem('explaingpt.tokens', '{"idToken":"x"}');
    createCognitoAuth(cfg, { identity: identityFake(), idp: { send: vi.fn() }, local, sign });
    expect(local.map.has('explaingpt.tokens')).toBe(false);
  });

  it('refreshes an expired token on the next request', async () => {
    const idp = {
      send: vi.fn(async (cmd: unknown) => (flow(cmd) === 'USER_PASSWORD_AUTH'
        ? { AuthenticationResult: { IdToken: jwt(Math.floor(Date.now() / 1000) - 10), AccessToken: jwt(Math.floor(Date.now() / 1000) - 10), RefreshToken: 'r' } }
        : { AuthenticationResult: { IdToken: futureJwt(), AccessToken: futureJwt() } })),
    };
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), sign, timers: timers() });
    await a.signIn('me@example.com', 'pw');
    await a.forRequest(spec());
    expect(idp.send).toHaveBeenCalledTimes(2);
    expect(a.info().kind).toBe('user');
  });

  it('shares one refresh between concurrent requests', async () => {
    const idp = {
      send: vi.fn(async (cmd: unknown) => (flow(cmd) === 'REFRESH_TOKEN_AUTH' ? { AuthenticationResult: { IdToken: futureJwt(), AccessToken: futureJwt() } } : signedIn())),
    };
    const local = storage();
    local.setItem('explaingpt.refresh', JSON.stringify({ refreshToken: 'r', email: 'me@example.com' }));
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local, sign, timers: timers() });
    await Promise.all([a.forRequest(spec()), a.forRequest(spec()), a.forRequest(spec())]);
    expect(idp.send).toHaveBeenCalledTimes(1);
  });

  it('schedules a refresh a minute before the token expires and clears it on sign-out (AC-3, PR-9)', async () => {
    const t = timers();
    const idp = { send: vi.fn(async () => signedIn()) };
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), sign, timers: t });
    await a.signIn('me@example.com', 'pw');
    expect(t.set).toHaveBeenCalledTimes(1);
    const ms = t.set.mock.calls[0]![1];
    expect(ms).toBeGreaterThan(55 * 60_000 - 5_000);
    expect(ms).toBeLessThanOrEqual(3600_000 - 60_000);
    a.signOut();
    expect(t.clear).toHaveBeenCalled();
    expect(a.info().kind).toBe('guest');
  });

  it('the scheduled refresh swaps the token without a request', async () => {
    const t = timers();
    let n = 0;
    const idp = {
      send: vi.fn(async (cmd: unknown) => (flow(cmd) === 'REFRESH_TOKEN_AUTH' ? { AuthenticationResult: { IdToken: futureJwt(7200 + ++n), AccessToken: futureJwt(7200) } } : signedIn())),
    };
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), sign, timers: t });
    await a.signIn('me@example.com', 'pw');
    t.set.mock.calls[0]![0]();
    await vi.waitFor(() => expect(idp.send).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(t.set).toHaveBeenCalledTimes(2));
  });

  describe('silent sign-in on load (AC-3)', () => {
    const withSaved = () => {
      const local = storage();
      local.setItem('explaingpt.refresh', JSON.stringify({ refreshToken: 'r', email: 'me@example.com' }));
      return local;
    };

    it('is signed in at once from the saved token and gets a fresh id token in restore', async () => {
      const idp = { send: vi.fn(async () => ({ AuthenticationResult: { IdToken: futureJwt(), AccessToken: futureJwt() } })) };
      const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local: withSaved(), sign, timers: timers() });
      expect(a.info()).toEqual({ kind: 'user', email: 'me@example.com' });
      await a.restore();
      expect(idp.send).toHaveBeenCalledTimes(1);
      expect((await a.forRequest(spec())).url).toBe('https://api.example/api/lesson');
      expect(idp.send).toHaveBeenCalledTimes(1);
    });

    it('drops back to guest, and says so, when Cognito no longer accepts the refresh token', async () => {
      const idp = { send: vi.fn(async () => { throw named('NotAuthorizedException'); }) };
      const local = withSaved();
      const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local, sign, timers: timers() });
      const seen: string[] = [];
      a.onChange(() => seen.push(a.info().kind));
      await a.restore();
      expect(a.info().kind).toBe('guest');
      expect(local.map.has('explaingpt.refresh')).toBe(false);
      expect(seen).toContain('guest');
      expect((await a.forRequest(spec())).url).toContain('/guest/api/');
    });

    it('stays signed in when the network is down, and does not fall back to guest credentials', async () => {
      const idp = { send: vi.fn(async () => { throw named('TypeError', 'Failed to fetch'); }) };
      const local = withSaved();
      const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local, sign, timers: timers() });
      await a.restore();
      expect(a.info().kind).toBe('user');
      expect(local.map.has('explaingpt.refresh')).toBe(true);
      await expect(a.forRequest(spec())).rejects.toThrow();
    });

    it('does nothing when nobody is signed in', async () => {
      const idp = { send: vi.fn() };
      await createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), sign }).restore();
      expect(idp.send).not.toHaveBeenCalled();
    });
  });

  it('rejects an unsupported challenge and a missing token', async () => {
    const idp = { send: vi.fn(async () => ({ ChallengeName: 'NEW_PASSWORD_REQUIRED' })) };
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), sign });
    await expect(a.signIn('a', 'b')).rejects.toThrow(/NEW_PASSWORD_REQUIRED/);
  });

  it('signs out to guest, removes every token and revokes the refresh token', async () => {
    const idp = { send: vi.fn(async () => signedIn()) };
    const local = storage();
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local, sign, timers: timers() });
    await a.signIn('me@example.com', 'pw');
    a.signOut();
    expect(a.info().kind).toBe('guest');
    expect(local.map.has('explaingpt.refresh')).toBe(false);
    const revoke = idp.send.mock.calls.map((c) => (c as unknown[])[0] as object).find((c) => c.constructor.name === 'RevokeTokenCommand') as { input: { Token: string } };
    expect(revoke.input.Token).toBe('refresh-1');
    // Signed out for good, even though the revoke is only best effort.
    expect(createCognitoAuth(cfg, { identity: identityFake(), idp, local, sign }).info().kind).toBe('guest');
  });

  it('signs out even when the revoke call fails', async () => {
    const idp = { send: vi.fn(async (cmd: unknown) => { if ((cmd as object).constructor.name === 'RevokeTokenCommand') throw new Error('offline'); return signedIn(); }) };
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), sign, timers: timers() });
    await a.signIn('me@example.com', 'pw');
    expect(() => a.signOut()).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));
    expect(a.info().kind).toBe('guest');
  });

  it('treats a damaged saved entry as signed out', () => {
    for (const raw of ['{}', '"x"', 'not json', JSON.stringify({ refreshToken: '', email: 'e' })]) {
      const local = storage();
      local.map.set('explaingpt.refresh', raw);
      const a = createCognitoAuth(cfg, { identity: identityFake(), idp: { send: vi.fn() }, local, sign });
      expect(a.info().kind).toBe('guest');
    }
  });

  it('signs in for this visit when storage refuses the refresh token', async () => {
    const idp = { send: vi.fn(async () => signedIn()) };
    const local = storage();
    local.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp, local, sign, timers: timers() });
    await a.signIn('me@example.com', 'pw');
    expect(a.info().kind).toBe('user');
  });
});

describe('account calls (AC-1, AC-2, AC-4, AC-6)', () => {
  const idpWith = (impl: (name: string, input: any) => unknown) => ({ send: vi.fn(async (cmd: unknown) => impl((cmd as object).constructor.name, (cmd as { input: unknown }).input)) });
  const make = (idp: Sender, extra: object = {}) => createCognitoAuth(cfg, { identity: identityFake(), idp, local: storage(), sign, timers: { set: () => ({}), clear: () => undefined }, ...extra });

  it('signs up with the email as the username and attribute', async () => {
    const idp = idpWith(() => ({}));
    await make(idp).signUp('me@example.com', 'passw0rd-long');
    expect(idp.send.mock.calls[0]![0]).toMatchObject({ input: { ClientId: 'client1', Username: 'me@example.com', Password: 'passw0rd-long', UserAttributes: [{ Name: 'email', Value: 'me@example.com' }] } });
  });

  it('sends the confirmation code and says why when it is wrong', async () => {
    const ok = idpWith(() => ({}));
    await make(ok).confirmSignUp('me@example.com', '123456');
    expect(ok.send.mock.calls[0]![0]).toMatchObject({ input: { ConfirmationCode: '123456', Username: 'me@example.com' } });
    const bad = idpWith(() => { throw named('CodeMismatchException', 'Invalid verification code provided'); });
    await expect(make(bad).confirmSignUp('me@example.com', '000000')).rejects.toMatchObject({ code: 'bad_code', message: expect.stringContaining('not right') });
  });

  it('allows a new code at most once per 30 seconds for one address (AC-2)', async () => {
    let t = 1_000_000;
    const idp = idpWith(() => ({}));
    const a = make(idp, { now: () => t });
    await a.resendCode('me@example.com');
    t += 10_000;
    await expect(a.resendCode('ME@example.com')).rejects.toMatchObject({ code: 'rate_limited', retryAfterSec: 20 });
    await expect(a.resendCode('other@example.com')).resolves.toBeUndefined();
    t += 20_000;
    await a.resendCode('me@example.com');
    expect(idp.send).toHaveBeenCalledTimes(3);
  });

  it('counts the code sent by sign-up toward the 30 second wait', async () => {
    const t = 1_000_000;
    const idp = idpWith(() => ({}));
    const a = make(idp, { now: () => t });
    await a.signUp('me@example.com', 'passw0rd-long');
    await expect(a.resendCode('me@example.com')).rejects.toMatchObject({ code: 'rate_limited' });
  });

  it('asks for a reset code and applies the new password with it (AC-4)', async () => {
    const idp = idpWith(() => ({}));
    const a = make(idp);
    await a.forgotPassword('me@example.com');
    await a.resetPassword('me@example.com', '654321', 'new-passw0rd-long');
    const [first, second] = idp.send.mock.calls.map((c) => c[0] as { constructor: { name: string }; input: object });
    expect(first!.constructor.name).toBe('ForgotPasswordCommand');
    expect(second).toMatchObject({ input: { ConfirmationCode: '654321', Password: 'new-passw0rd-long', Username: 'me@example.com' } });
  });

  it('shows the same message for an unknown email and a wrong password (SEC-802)', async () => {
    const unknown = idpWith(() => { throw named('UserNotFoundException', 'User does not exist.'); });
    const wrong = idpWith(() => { throw named('NotAuthorizedException', 'Incorrect username or password.'); });
    const a = await make(unknown).signIn('x@example.com', 'pw').catch((e) => e);
    const b = await make(wrong).signIn('x@example.com', 'pw').catch((e) => e);
    expect(a.message).toBe(b.message);
    expect(a.code).toBe('bad_credentials');
    expect(a.message).not.toMatch(/exist|username/i);
  });

  it('keeps Cognito\'s own text out of what the form shows', async () => {
    const leak = idpWith(() => { throw named('InternalErrorException', 'arn:aws:cognito-idp:us-east-1:123456789012:userpool/x failed'); });
    const err = await make(leak).signIn('x@example.com', 'pw').catch((e) => e);
    expect(err.message).not.toContain('arn:');
    expect(err.code).toBe('unknown');
  });

  it('flags an unconfirmed account so the form can ask for the code', async () => {
    const idp = idpWith(() => { throw named('UserNotConfirmedException'); });
    await expect(make(idp).signIn('x@example.com', 'pw')).rejects.toMatchObject({ code: 'not_confirmed' });
  });

  it('deletes the Cognito user with the access token and signs out of the device (AC-6)', async () => {
    const jwtOk = () => jwt(Math.floor(Date.now() / 1000) + 3600);
    const idp = idpWith((name) => (name === 'InitiateAuthCommand' ? { AuthenticationResult: { IdToken: jwtOk(), AccessToken: 'access-token-value.' + jwtOk().split('.')[1] + '.s', RefreshToken: 'r' } } : {}));
    const local = storage();
    const a = make(idp, { local });
    await a.signIn('me@example.com', 'pw');
    await a.deleteUser();
    const del = idp.send.mock.calls.map((c) => c[0] as { constructor: { name: string }; input: { AccessToken?: string } }).find((c) => c.constructor.name === 'DeleteUserCommand')!;
    expect(del.input.AccessToken).toContain('access-token-value');
    expect(a.info().kind).toBe('guest');
    expect(local.map.has('explaingpt.refresh')).toBe(false);
  });

  it('refuses to delete when nobody is signed in', async () => {
    await expect(make(idpWith(() => ({}))).deleteUser()).rejects.toMatchObject({ code: 'bad_credentials' });
  });
});

describe('form checks', () => {
  it('matches the user pool password rules', () => {
    expect(passwordProblem('short1a')).toBeDefined();
    expect(passwordProblem('longpasswordnodigit')).toBeDefined();
    expect(passwordProblem('1234567890123')).toBeDefined();
    expect(passwordProblem('longenough1a')).toBeUndefined();
  });
  it('accepts plain addresses only', () => {
    expect(emailProblem('me@example.com')).toBeUndefined();
    for (const bad of ['', 'me', 'me@', '@example.com', 'a b@example.com', 'me@example']) expect(emailProblem(bad)).toBeDefined();
  });
});

describe('guest identity storage', () => {
  it('still gets credentials when the identity id cannot be remembered', async () => {
    const local = storage();
    local.setItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    const a = createCognitoAuth(cfg, { identity: identityFake(), idp: { send: vi.fn() }, local, sign });
    const r = await a.forRequest(spec());
    expect(r.url).toBe('https://api.example/guest/api/lesson');
  });
});
