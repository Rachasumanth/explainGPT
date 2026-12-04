import {
  CognitoIdentityClient,
  GetCredentialsForIdentityCommand,
  GetIdCommand,
} from '@aws-sdk/client-cognito-identity';
import {
  CognitoIdentityProviderClient,
  ConfirmForgotPasswordCommand,
  ConfirmSignUpCommand,
  DeleteUserCommand,
  ForgotPasswordCommand,
  InitiateAuthCommand,
  ResendConfirmationCodeCommand,
  RevokeTokenCommand,
  SignUpCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { z } from 'zod';
import type { CognitoConfig } from './config';
import { signRequest, type AwsCredentials } from './sigv4';

export type AuthKind = 'local' | 'guest' | 'user';

export interface AuthInfo {
  kind: AuthKind;
  email?: string;
}

export interface AuthedRequest {
  /** Full URL. Anonymous visitors use the `/guest` twin of each route, so only the auth layer knows the final path. */
  url: string;
  headers: Record<string, string>;
}

export interface RequestSpec {
  method: string;
  apiBase: string;
  path: string;
  body?: string;
}

export interface Auth {
  info(): AuthInfo;
  /** Final URL and auth headers for one request. Throws when credentials cannot be obtained. */
  forRequest(spec: RequestSpec): Promise<AuthedRequest>;
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  confirmSignUp(email: string, code: string): Promise<void>;
  /** At most once per 30 s for one address (AC-2). Rejects with `rate_limited` and the seconds left. */
  resendCode(email: string): Promise<void>;
  forgotPassword(email: string): Promise<void>;
  resetPassword(email: string, code: string, newPassword: string): Promise<void>;
  /** Deletes the Cognito user of the signed-in account. The caller removes the account's data first (AC-6). */
  deleteUser(): Promise<void>;
  /** Signs in again from the refresh token kept on this device (AC-3). Safe to call when nobody is signed in. */
  restore(): Promise<void>;
  signOut(): void;
  /** Called after every change of who is signed in, including a refresh token that stopped working. */
  onChange(fn: () => void): () => void;
}

export type AuthErrorCode =
  | 'bad_credentials'
  | 'not_confirmed'
  | 'bad_code'
  | 'expired_code'
  | 'weak_password'
  | 'exists'
  | 'rate_limited'
  | 'network'
  | 'unknown';

/** What the account modal shows. The message never carries Cognito's own text, which can name internals. */
export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode, message: string, readonly retryAfterSec?: number) {
    super(message);
    this.name = 'AuthError';
  }
}

const PASSWORD_HINT = 'Use 10 or more characters with a lowercase letter and a digit.';

// Unknown email and wrong password get the same words (SEC-802), and Cognito already answers both with NotAuthorized.
export function explainAuthError(err: unknown): AuthError {
  if (err instanceof AuthError) return err;
  const name = err instanceof Error ? err.name : '';
  switch (name) {
    case 'NotAuthorizedException':
    case 'UserNotFoundException':
      return new AuthError('bad_credentials', 'Email or password is incorrect.');
    case 'UserNotConfirmedException':
      return new AuthError('not_confirmed', 'This account is not confirmed yet. Enter the code from your email.');
    case 'PasswordResetRequiredException':
      return new AuthError('bad_credentials', 'This password needs a reset. Choose Forgot password.');
    case 'UsernameExistsException':
      return new AuthError('exists', 'An account with this email already exists. Sign in, or ask for a new code if you never confirmed it.');
    case 'CodeMismatchException':
      return new AuthError('bad_code', 'That code is not right. Check the email and try again.');
    case 'ExpiredCodeException':
      return new AuthError('expired_code', 'That code has expired. Ask for a new one.');
    case 'InvalidPasswordException':
    case 'InvalidParameterException':
      return new AuthError('weak_password', `That password or email is not accepted. ${PASSWORD_HINT}`);
    case 'LimitExceededException':
    case 'TooManyRequestsException':
    case 'TooManyFailedAttemptsException':
      return new AuthError('rate_limited', 'Too many attempts. Wait a few minutes and try again.');
    case 'TypeError':
    case 'NetworkError':
    case 'TimeoutError':
      return new AuthError('network', 'Could not reach the sign-in service. Check your connection and try again.');
    default:
      return new AuthError('unknown', 'Something went wrong. Try again.');
  }
}

/** The same rules as the user pool (AC-1), so the form can say what is wrong before a round trip. */
export function passwordProblem(password: string): string | undefined {
  if (password.length < 10 || !/[a-z]/.test(password) || !/[0-9]/.test(password)) return PASSWORD_HINT;
  return undefined;
}

export function emailProblem(email: string): string | undefined {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 ? undefined : 'Enter a valid email address.';
}

// Slice of the SDK clients we use, so tests can pass fakes.
export interface Sender {
  send(command: unknown): Promise<unknown>;
}

export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export interface AuthDeps {
  identity?: Sender;
  idp?: Sender;
  /** Survives a reload: the guest identity id and the refresh token. */
  local?: StorageLike;
  now?: () => number;
  sign?: typeof signRequest;
  /** Timers for the early refresh, so tests can run without waiting. */
  timers?: { set(fn: () => void, ms: number): unknown; clear(handle: unknown): void };
}

const ID_KEY = 'explaingpt.identityId';
// Only the refresh token and the address live on the device (SEC-803). The id and access tokens stay in memory.
const SESSION_KEY = 'explaingpt.refresh';
// The previous version kept both tokens in sessionStorage. Nothing reads it now, so it is cleared.
const OLD_TOKENS_KEY = 'explaingpt.tokens';
// Refresh a little early so a token does not expire between signing and arriving.
const SKEW_MS = 60_000;
const RETRY_MS = 30_000;
export const RESEND_COOLDOWN_MS = 30_000;

// What comes back out of localStorage is checked like any input, since any script on the page can write it.
const savedSchema = z.object({ refreshToken: z.string().min(1), email: z.string().min(1) });

interface Tokens {
  idToken: string;
  accessToken: string;
  expiresAt: number;
}

interface GuestCreds extends AwsCredentials {
  expiresAt: number;
}

export function jwtExpiryMs(token: string): number | undefined {
  const part = token.split('.')[1];
  if (!part) return undefined;
  try {
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === 'number' ? exp * 1000 : undefined;
  } catch {
    // Not base64 or not JSON: the caller falls back to a default lifetime.
    return undefined;
  }
}

function safeStorage(kind: 'localStorage' | 'sessionStorage'): StorageLike | undefined {
  try {
    return typeof window !== 'undefined' ? window[kind] : undefined;
  } catch {
    // Blocked storage (privacy modes) throws on access.
    return undefined;
  }
}

function memoryStorage(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

/** No Cognito configured: the local dev server fakes the authorizer. */
export function createLocalAuth(): Auth {
  const no = () => Promise.reject(new Error('Sign-in needs the cloud stack, which is not configured.'));
  return {
    info: () => ({ kind: 'local' }),
    forRequest: async (r) => ({ url: `${r.apiBase}${r.path}`, headers: {} }),
    signIn: no,
    signUp: no,
    confirmSignUp: no,
    resendCode: no,
    forgotPassword: no,
    resetPassword: no,
    deleteUser: no,
    restore: async () => undefined,
    signOut: () => undefined,
    onChange: () => () => undefined,
  };
}

export function createCognitoAuth(cfg: CognitoConfig, deps: AuthDeps = {}): Auth {
  const clientConfig = { region: cfg.region, ...(cfg.endpoint ? { endpoint: cfg.endpoint } : {}) };
  const identity: Sender = deps.identity ?? new CognitoIdentityClient(clientConfig);
  const idp: Sender = deps.idp ?? new CognitoIdentityProviderClient(clientConfig);
  const local = deps.local ?? safeStorage('localStorage') ?? memoryStorage();
  const now = deps.now ?? (() => Date.now());
  const sign = deps.sign ?? signRequest;
  const timers = deps.timers ?? { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) };

  let creds: GuestCreds | undefined;
  let pendingCreds: Promise<GuestCreds> | undefined;
  let saved = readSaved();
  let tokens: Tokens | undefined;
  let pendingRefresh: Promise<Tokens | undefined> | undefined;
  let refreshTimer: unknown;
  const listeners = new Set<() => void>();
  const lastSent = new Map<string, number>();

  try {
    local.removeItem(OLD_TOKENS_KEY);
  } catch {
    // Blocked storage. There is nothing stored to clear.
  }

  const changed = () => {
    for (const fn of listeners) fn();
  };

  function readSaved(): z.infer<typeof savedSchema> | undefined {
    try {
      const raw = local.getItem(SESSION_KEY);
      if (!raw) return undefined;
      const parsed = savedSchema.safeParse(JSON.parse(raw));
      // A damaged entry means signed out. Showing a user with no email and failing every refresh would be worse.
      return parsed.success ? parsed.data : undefined;
    } catch {
      // Blocked storage or text that is not JSON: signed out.
      return undefined;
    }
  }

  function writeSaved(next: typeof saved) {
    saved = next;
    try {
      if (next) local.setItem(SESSION_KEY, JSON.stringify(next));
      else local.removeItem(SESSION_KEY);
    } catch {
      // Full or blocked storage. This visit works and a reload signs out.
    }
  }

  function clearSession() {
    writeSaved(undefined);
    tokens = undefined;
    pendingRefresh = undefined;
    timers.clear(refreshTimer);
    refreshTimer = undefined;
  }

  function schedule(ms: number) {
    timers.clear(refreshTimer);
    // At most one timer exists, and sign-out clears it, so nothing keeps running after the visit ends (PR-9).
    refreshTimer = timers.set(() => void refresh().catch(() => undefined), Math.max(5_000, ms));
  }

  function take(r: { IdToken?: string; AccessToken?: string }, fallback?: Tokens): Tokens {
    const idToken = r.IdToken ?? fallback?.idToken;
    const accessToken = r.AccessToken ?? fallback?.accessToken;
    if (!idToken || !accessToken) throw new Error('refresh failed');
    const expiresAt = Math.min(jwtExpiryMs(idToken) ?? Infinity, jwtExpiryMs(accessToken) ?? Infinity);
    const t = { idToken, accessToken, expiresAt: Number.isFinite(expiresAt) ? expiresAt : now() + 55 * 60_000 };
    schedule(t.expiresAt - SKEW_MS - now());
    return t;
  }

  // One refresh in flight, so a burst of calls shares it. A refresh token that Cognito no longer accepts ends the
  // sign-in. Any other failure (offline, a timeout) keeps it, so a flaky connection does not sign anyone out for 30 days.
  function refresh(): Promise<Tokens | undefined> {
    const mine = saved;
    if (!mine) return Promise.resolve(undefined);
    pendingRefresh ??= (async () => {
      try {
        const out = (await idp.send(
          new InitiateAuthCommand({ AuthFlow: 'REFRESH_TOKEN_AUTH', ClientId: cfg.userPoolClientId, AuthParameters: { REFRESH_TOKEN: mine.refreshToken } }),
        )) as { AuthenticationResult?: { IdToken?: string; AccessToken?: string } };
        if (saved !== mine) return undefined; // signed out or in as someone else while the call was out
        tokens = take(out.AuthenticationResult ?? {});
        return tokens;
      } catch (err) {
        if (saved !== mine) return undefined;
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAuthorizedException' || name === 'UserNotFoundException' || (err instanceof Error && err.message === 'refresh failed')) {
          clearSession();
          changed();
          return undefined;
        }
        schedule(RETRY_MS);
        throw err;
      } finally {
        pendingRefresh = undefined;
      }
    })();
    return pendingRefresh;
  }

  async function validTokens(): Promise<Tokens | undefined> {
    if (!saved) return undefined;
    if (tokens && tokens.expiresAt - SKEW_MS > now()) return tokens;
    return refresh();
  }

  async function fetchGuestCreds(): Promise<GuestCreds> {
    const get = async (identityId: string) => {
      const out = (await identity.send(new GetCredentialsForIdentityCommand({ IdentityId: identityId }))) as {
        Credentials?: { AccessKeyId?: string; SecretKey?: string; SessionToken?: string; Expiration?: Date };
      };
      const c = out.Credentials;
      if (!c?.AccessKeyId || !c.SecretKey || !c.SessionToken) throw new Error('Guest credentials were not issued.');
      return {
        accessKeyId: c.AccessKeyId,
        secretAccessKey: c.SecretKey,
        sessionToken: c.SessionToken,
        expiresAt: c.Expiration ? new Date(c.Expiration).getTime() : now() + 15 * 60_000,
      };
    };
    const newId = async () => {
      const out = (await identity.send(new GetIdCommand({ IdentityPoolId: cfg.identityPoolId }))) as { IdentityId?: string };
      if (!out.IdentityId) throw new Error('No guest identity was issued.');
      try {
        local.setItem(ID_KEY, out.IdentityId);
      } catch {
        // Not remembered across reloads. The identity still works for this visit.
      }
      return out.IdentityId;
    };
    const cached = local.getItem(ID_KEY);
    if (cached) {
      try {
        return await get(cached);
      } catch (err) {
        // A deleted or foreign identity id is the common cause. Network errors would fail again below and surface there.
        const name = err instanceof Error ? err.name : '';
        if (!/ResourceNotFound|NotAuthorized|InvalidParameter/.test(name)) throw err;
      }
    }
    return get(await newId());
  }

  function guestCreds(): Promise<GuestCreds> {
    if (creds && creds.expiresAt - SKEW_MS > now()) return Promise.resolve(creds);
    // One request in flight, so a burst of API calls does not mint several identities.
    pendingCreds ??= fetchGuestCreds()
      .then((c) => (creds = c))
      .finally(() => (pendingCreds = undefined));
    return pendingCreds;
  }

  // Every Cognito call goes through here, so each one fails with a message that is safe to show.
  async function call<T>(cmd: unknown): Promise<T> {
    try {
      return (await idp.send(cmd)) as T;
    } catch (err) {
      throw explainAuthError(err);
    }
  }

  function throttled(kind: string, email: string) {
    const key = `${kind}|${email.toLowerCase()}`;
    const last = lastSent.get(key);
    if (last !== undefined && now() - last < RESEND_COOLDOWN_MS) {
      const wait = Math.ceil((RESEND_COOLDOWN_MS - (now() - last)) / 1000);
      throw new AuthError('rate_limited', `Wait ${wait} seconds before asking for another code.`, wait);
    }
    lastSent.set(key, now());
  }

  return {
    info: () => (saved ? { kind: 'user', email: saved.email } : { kind: 'guest' }),

    async forRequest({ method, apiBase, path, body }) {
      // API Gateway's JWT authorizer checks `aud`, which only the ID token carries.
      // A signed-in visitor whose token cannot be refreshed right now gets an error. Falling back to guest credentials
      // would save their threads under the guest identity.
      const t = await validTokens();
      if (t) return { url: `${apiBase}${path}`, headers: { authorization: t.idToken } };
      if (saved) throw new Error('Could not refresh the sign-in.');
      const c = await guestCreds();
      const url = `${apiBase}/guest${path}`;
      const headers = await sign({ method, url, body, credentials: c, region: cfg.region, host: cfg.signHost });
      return { url, headers };
    },

    async signIn(email, password) {
      const out = await call<{ AuthenticationResult?: { IdToken?: string; AccessToken?: string; RefreshToken?: string }; ChallengeName?: string }>(
        new InitiateAuthCommand({ AuthFlow: 'USER_PASSWORD_AUTH', ClientId: cfg.userPoolClientId, AuthParameters: { USERNAME: email, PASSWORD: password } }),
      );
      const r = out.AuthenticationResult;
      if (!r?.IdToken || !r.AccessToken || !r.RefreshToken) {
        throw new AuthError('unknown', out.ChallengeName ? `Sign-in needs a step this app does not support (${out.ChallengeName}).` : 'Sign-in failed.');
      }
      writeSaved({ refreshToken: r.RefreshToken, email });
      tokens = take(r);
      changed();
    },

    async signUp(email, password) {
      await call(
        new SignUpCommand({ ClientId: cfg.userPoolClientId, Username: email, Password: password, UserAttributes: [{ Name: 'email', Value: email }] }),
      );
      lastSent.set(`confirm|${email.toLowerCase()}`, now());
    },

    async confirmSignUp(email, code) {
      await call(new ConfirmSignUpCommand({ ClientId: cfg.userPoolClientId, Username: email, ConfirmationCode: code }));
    },

    async resendCode(email) {
      throttled('confirm', email);
      await call(new ResendConfirmationCodeCommand({ ClientId: cfg.userPoolClientId, Username: email }));
    },

    async forgotPassword(email) {
      throttled('reset', email);
      // With preventUserExistenceErrors an unknown address looks like success, so the caller says "if an account exists".
      await call(new ForgotPasswordCommand({ ClientId: cfg.userPoolClientId, Username: email }));
    },

    async resetPassword(email, code, newPassword) {
      await call(new ConfirmForgotPasswordCommand({ ClientId: cfg.userPoolClientId, Username: email, ConfirmationCode: code, Password: newPassword }));
    },

    async deleteUser() {
      const t = await validTokens();
      if (!t) throw new AuthError('bad_credentials', 'Sign in again to delete your account.');
      await call(new DeleteUserCommand({ AccessToken: t.accessToken }));
      clearSession();
      changed();
    },

    async restore() {
      if (!saved) return;
      try {
        await refresh();
      } catch {
        // Offline right now. The refresh token stays and the first request tries again.
      }
      changed();
    },

    signOut() {
      const refreshToken = saved?.refreshToken;
      clearSession();
      if (refreshToken) {
        // Best effort: the token is gone from this device either way, and an unreachable service leaves it valid until it expires.
        void idp.send(new RevokeTokenCommand({ ClientId: cfg.userPoolClientId, Token: refreshToken })).catch(() => undefined);
      }
      changed();
    },

    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
