import { HttpError, type ApiEvent } from './http';

export interface Identity {
  userId: string;
  kind: 'user' | 'guest';
  ip: string;
}

const SAFE_ID = /^[A-Za-z0-9:_.\-|]{3,200}$/;

// The id comes only from what API Gateway verified. Nothing in the request body or headers is used.
export function identityFrom(event: ApiEvent): Identity {
  const ip = event.requestContext.http.sourceIp || 'unknown';
  const auth = event.requestContext.authorizer as
    | { jwt?: { claims?: Record<string, unknown> }; iam?: { cognitoIdentity?: { identityId?: string; amr?: string[] | string } } }
    | undefined;

  const sub = auth?.jwt?.claims?.sub;
  if (typeof sub === 'string' && SAFE_ID.test(sub)) return { userId: `user:${sub}`, kind: 'user', ip };

  const identityId = auth?.iam?.cognitoIdentity?.identityId;
  if (typeof identityId === 'string' && SAFE_ID.test(identityId)) return { userId: `guest:${identityId}`, kind: 'guest', ip };

  throw new HttpError(401, 'unauthorized', 'Sign in or start a guest session first.');
}
