import { clientIp } from './client-ip';
import { HttpError, isGuestPath, type ApiEvent } from './http';

export interface Identity {
  userId: string;
  kind: 'user' | 'guest';
  ip: string;
}

const SAFE_ID = /^[A-Za-z0-9:_.\-|]{3,200}$/;

// The id comes only from what API Gateway verified. Nothing in the request body or headers is used.
// API Gateway puts the JWT authorizer on /api/* and the IAM authorizer on /guest/api/*. The two are also checked
// against each other here (SEM-003), so a route wired to the wrong authorizer cannot hand a guest the signed-in
// routes or the other way round.
// `originSecret` is what CloudFront adds to every forwarded request. Without a match the IP is API Gateway's own.
export function identityFrom(event: ApiEvent, originSecret?: string): Identity {
  const ip = clientIp(event, originSecret);
  const auth = event.requestContext.authorizer as
    | { jwt?: { claims?: Record<string, unknown> }; iam?: { cognitoIdentity?: { identityId?: string; amr?: string[] | string } } }
    | undefined;

  const sub = auth?.jwt?.claims?.sub;
  const guestPath = isGuestPath(event);
  if (typeof sub === 'string' && SAFE_ID.test(sub)) {
    if (guestPath) throw new HttpError(403, 'forbidden', 'This route is for guests.');
    return { userId: `user:${sub}`, kind: 'user', ip };
  }

  const identityId = auth?.iam?.cognitoIdentity?.identityId;
  if (typeof identityId === 'string' && SAFE_ID.test(identityId)) {
    if (!guestPath) throw new HttpError(403, 'forbidden', 'Guests use the /guest routes.');
    return { userId: `guest:${identityId}`, kind: 'guest', ip };
  }

  throw new HttpError(401, 'unauthorized', 'Sign in or start a guest session first.');
}
