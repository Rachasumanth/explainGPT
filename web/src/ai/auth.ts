import {
  CognitoIdentityClient,
  GetCredentialsForIdentityCommand,
  GetIdCommand,
} from '@aws-sdk/client-cognito-identity';
import {
  CognitoIdentityProviderClient,
  ConfirmSignUpCommand,
  InitiateAuthCommand,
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
  signOut(): void;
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
  /** Survives a reload: the identity id only. */
  local?: StorageLike;
  /** Cleared when the tab closes: tokens. */
  session?: StorageLike;
  now?: () => number;
  sign?: typeof signRequest;
}

const ID_KEY = 'explaingpt.identityId';
const TOKENS_KEY = 'explaingpt.tokens';
// Refresh a little early so a token does not expire between signing and arriving.
const SKEW_MS = 60_000;

// The tokens come back out of sessionStorage, which any script on the page can write, so they are checked like any input.
const tokensSchema = z.object({
  idToken: z.string().min(1),
  refreshToken: z.string().min(1),
  email: z.string().min(1),
  expiresAt: z.number().finite(),
});
type Tokens = z.infer<typeof tokensSchema>;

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
    signOut: () => undefined,
  };
}

export function createCognitoAuth(cfg: CognitoConfig, deps: AuthDeps = {}): Auth {
  const identity: Sender = deps.identity ?? new CognitoIdentityClient({ region: cfg.region });
  const idp: Sender = deps.idp ?? new CognitoIdentityProviderClient({ region: cfg.region });
  const local = deps.local ?? safeStorage('localStorage') ?? memoryStorage();
  const session = deps.session ?? safeStorage('sessionStorage') ?? memoryStorage();
  const now = deps.now ?? (() => Date.now());
  const sign = deps.sign ?? signRequest;

  let creds: GuestCreds | undefined;
  let pendingCreds: Promise<GuestCreds> | undefined;
  let tokens: Tokens | undefined = readTokens();

  function readTokens(): Tokens | undefined {
    try {
      const raw = session.getItem(TOKENS_KEY);
      if (!raw) return undefined;
      const parsed = tokensSchema.safeParse(JSON.parse(raw));
      // A damaged entry means signed out. Showing a user with no email and failing every refresh would be worse.
      return parsed.success ? parsed.data : undefined;
    } catch {
      // Blocked storage or text that is not JSON: signed out.
      return undefined;
    }
  }

  function saveTokens(t: Tokens | undefined) {
    tokens = t;
    try {
      if (t) session.setItem(TOKENS_KEY, JSON.stringify(t));
      else session.removeItem(TOKENS_KEY);
    } catch {
      // Full or blocked storage. The tokens stay in memory, so this visit works and a reload signs out.
    }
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

  async function idToken(): Promise<string | undefined> {
    if (!tokens) return undefined;
    if (tokens.expiresAt - SKEW_MS > now()) return tokens.idToken;
    try {
      const out = (await idp.send(
        new InitiateAuthCommand({
          AuthFlow: 'REFRESH_TOKEN_AUTH',
          ClientId: cfg.userPoolClientId,
          AuthParameters: { REFRESH_TOKEN: tokens.refreshToken },
        }),
      )) as { AuthenticationResult?: { IdToken?: string } };
      const fresh = out.AuthenticationResult?.IdToken;
      if (!fresh) throw new Error('refresh failed');
      saveTokens({ ...tokens, idToken: fresh, expiresAt: jwtExpiryMs(fresh) ?? now() + 55 * 60_000 });
      return fresh;
    } catch {
      // Expired or revoked refresh token: continue as a guest instead of failing every request.
      saveTokens(undefined);
      return undefined;
    }
  }

  return {
    info: () => (tokens ? { kind: 'user', email: tokens.email } : { kind: 'guest' }),

    async forRequest({ method, apiBase, path, body }) {
      const token = await idToken();
      // API Gateway's JWT authorizer checks `aud`, which only the ID token carries.
      if (token) return { url: `${apiBase}${path}`, headers: { authorization: token } };
      const c = await guestCreds();
      const url = `${apiBase}/guest${path}`;
      const headers = await sign({ method, url, body, credentials: c, region: cfg.region, host: cfg.signHost });
      return { url, headers };
    },

    async signIn(email, password) {
      const out = (await idp.send(
        new InitiateAuthCommand({
          AuthFlow: 'USER_PASSWORD_AUTH',
          ClientId: cfg.userPoolClientId,
          AuthParameters: { USERNAME: email, PASSWORD: password },
        }),
      )) as { AuthenticationResult?: { IdToken?: string; RefreshToken?: string }; ChallengeName?: string };
      const r = out.AuthenticationResult;
      if (!r?.IdToken || !r.RefreshToken) {
        throw new Error(out.ChallengeName ? `Sign-in needs a step this app does not support (${out.ChallengeName}).` : 'Sign-in failed.');
      }
      saveTokens({ idToken: r.IdToken, refreshToken: r.RefreshToken, email, expiresAt: jwtExpiryMs(r.IdToken) ?? now() + 55 * 60_000 });
    },

    async signUp(email, password) {
      await idp.send(
        new SignUpCommand({
          ClientId: cfg.userPoolClientId,
          Username: email,
          Password: password,
          UserAttributes: [{ Name: 'email', Value: email }],
        }),
      );
    },

    async confirmSignUp(email, code) {
      await idp.send(new ConfirmSignUpCommand({ ClientId: cfg.userPoolClientId, Username: email, ConfirmationCode: code }));
    },

    signOut() {
      saveTokens(undefined);
    },
  };
}
