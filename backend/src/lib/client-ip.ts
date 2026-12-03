import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { headerValue, logEvent, type ApiEvent } from './http';

// Behind CloudFront, API Gateway's `sourceIp` is the edge server, so the per-IP budget would be shared by every visitor
// who lands on it. A CloudFront Function copies the viewer address into `x-viewer-ip` (infra/lib/web.ts). Anyone who
// calls the API Gateway URL directly can send that header too, so it is only believed when the request also carries the
// secret origin header, which CloudFront adds to every request it forwards to the API.
export const ORIGIN_VERIFY_HEADER = 'x-origin-verify';
export const VIEWER_IP_HEADER = 'x-viewer-ip';
// A short or empty value would be a guessable key, so a misconfigured secret trusts nothing.
export const MIN_ORIGIN_SECRET_LENGTH = 16;

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

// Hashing first gives timingSafeEqual two buffers of the same length whatever the caller sent.
function secretMatches(sent: string | undefined, secret: string | undefined): boolean {
  if (!sent || !secret || secret.length < MIN_ORIGIN_SECRET_LENGTH) return false;
  return timingSafeEqual(digest(sent), digest(secret));
}

// One address and nothing else. A list (`a, b`) or a port is not what the function writes, so it is not accepted.
export function parseViewerIp(raw: string): string | undefined {
  const value = raw.trim();
  return value.length <= 45 && isIP(value) ? value.toLowerCase() : undefined;
}

export function clientIp(event: ApiEvent, originSecret: string | undefined): string {
  const apiGatewayIp = event.requestContext.http.sourceIp || 'unknown';
  const viewer = headerValue(event, VIEWER_IP_HEADER);
  const sent = headerValue(event, ORIGIN_VERIFY_HEADER);
  // Neither header: a direct call, which is how local development and tests reach the handlers.
  if (!viewer && !sent) return apiGatewayIp;
  if (!secretMatches(sent, originSecret)) {
    // A set secret with a wrong header is either a probe or a secret that no longer matches CloudFront. The second
    // would put everyone back on the edge IP budget, so it should be visible.
    if (sent && originSecret) logEvent('origin_verify_mismatch', { requestId: event.requestContext.requestId });
    return apiGatewayIp;
  }
  return (viewer && parseViewerIp(viewer)) || apiGatewayIp;
}
