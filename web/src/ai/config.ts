export interface CognitoConfig {
  region: string;
  identityPoolId: string;
  userPoolClientId: string;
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
    return { apiBase, cognito: { region, identityPoolId, userPoolClientId } };
  }
  return { apiBase };
}
