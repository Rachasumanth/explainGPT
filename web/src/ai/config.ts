export interface CognitoConfig {
  region: string;
  identityPoolId: string;
  userPoolClientId: string;
  /**
   * Host API Gateway sees when the site reaches it through CloudFront. Guest requests are signed for this host, because
   * CloudFront replaces the Host header with the API origin's. Empty when the browser calls the API directly.
   */
  signHost?: string;
  /** Only for local checks against a stand-in service. Never set in a production build, see `readConfig`. */
  endpoint?: string;
}

export interface AiConfig {
  /** Origin of the HTTP API, no trailing slash. Empty means same origin, which the Vite proxy sends to the dev server. */
  apiBase: string;
  /** Present when the cloud stack is configured. Without it the client talks to the local dev server unauthenticated. */
  cognito?: CognitoConfig;
}

export const API_TIMEOUT_MS = 12_000;

type Env = Record<string, string | undefined>;

// Accounts are sent to this address, so a build could redirect them anywhere. Only a loopback address is accepted,
// which is what the fake Cognito in tools/ listens on.
function localEndpoint(raw: string | undefined): string | undefined {
  try {
    const u = new URL(raw ?? '');
    return u.protocol === 'http:' && (u.hostname === '127.0.0.1' || u.hostname === 'localhost') ? u.origin : undefined;
  } catch {
    // Not set, or not a URL.
    return undefined;
  }
}

// These are public identifiers (pool ids, API url), not secrets, so they may live in the bundle.
export function readConfig(env: Env): AiConfig {
  const apiBase = (env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');
  const region = env.VITE_AWS_REGION?.trim();
  const identityPoolId = env.VITE_IDENTITY_POOL_ID?.trim();
  const userPoolClientId = env.VITE_USER_POOL_CLIENT_ID?.trim();
  if (apiBase && region && identityPoolId && userPoolClientId) {
    const signHost = env.VITE_API_SIGN_HOST?.trim();
    const endpoint = localEndpoint(env.VITE_COGNITO_ENDPOINT);
    return { apiBase, cognito: { region, identityPoolId, userPoolClientId, ...(signHost ? { signHost } : {}), ...(endpoint ? { endpoint } : {}) } };
  }
  return { apiBase };
}
