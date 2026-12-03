export interface CognitoConfig {
  region: string;
  identityPoolId: string;
  userPoolClientId: string;
  /**
   * Host API Gateway sees when the site reaches it through CloudFront. Guest requests are signed for this host, because
   * CloudFront replaces the Host header with the API origin's. Empty when the browser calls the API directly.
   */
  signHost?: string;
}

export interface AiConfig {
  /** Origin of the HTTP API, no trailing slash. Empty means same origin, which the Vite proxy sends to the dev server. */
  apiBase: string;
  /** Present when the cloud stack is configured. Without it the client talks to the local dev server unauthenticated. */
  cognito?: CognitoConfig;
}

export const API_TIMEOUT_MS = 12_000;

type Env = Record<string, string | undefined>;

// These are public identifiers (pool ids, API url), not secrets, so they may live in the bundle.
export function readConfig(env: Env): AiConfig {
  const apiBase = (env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');
  const region = env.VITE_AWS_REGION?.trim();
  const identityPoolId = env.VITE_IDENTITY_POOL_ID?.trim();
  const userPoolClientId = env.VITE_USER_POOL_CLIENT_ID?.trim();
  if (apiBase && region && identityPoolId && userPoolClientId) {
    const signHost = env.VITE_API_SIGN_HOST?.trim();
    return { apiBase, cognito: { region, identityPoolId, userPoolClientId, ...(signHost ? { signHost } : {}) } };
  }
  return { apiBase };
}
