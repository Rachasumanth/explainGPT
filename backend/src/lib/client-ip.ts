import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { headerValue, logEvent, type ApiEvent } from './http';

// Behind CloudFront, API Gateway's `sourceIp` is the edge server, so the per-IP budget would be shared by every visitor
// who lands on it. CloudFront adds the real viewer address in `CloudFront-Viewer-Address`, but anyone who calls the
// API Gateway URL directly can send that header too. It is only believed when the request also carries the secret
// origin header, which CloudFront adds to every request it forwards (infra/lib/web.ts).
export const ORIGIN_VERIFY_HEADER = 'x-origin-verify';
export const VIEWER_ADDRESS_HEADER = 'cloudfront-viewer-address';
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

// The header is `ip:port`, and IPv6 comes either as `[ip]:port` or as `ip:port` with no brackets, so the port is
// always what follows the last colon.
export function parseViewerAddress(raw: string): string | undefined {
  const value = raw.trim();
  if (value.length === 0 || value.length > 64) return undefined;
  let ip: string;
  let port: string;
  if (value.startsWith('[')) {
    const m = /^\[([^\]]+)\]:(\d{1,5})$/.exec(value);
    if (!m) return undefined;
    [, ip, port] = m as unknown as [string, string, string];
  } else {
    const at = value.lastIndexOf(':');
    if (at < 1) return undefined;
    ip = value.slice(0, at);
    port = value.slice(at + 1);
  }
  if (!/^\d{1,5}$/.test(port) || Number(port) > 65535) return undefined;
  return isIP(ip) ? ip.toLowerCase() : undefined;
}

export function clientIp(event: ApiEvent, originSecret: string | undefined): string {
  const apiGatewayIp = event.requestContext.http.sourceIp || 'unknown';
  const viewer = headerValue(event, VIEWER_ADDRESS_HEADER);
  const sent = headerValue(event, ORIGIN_VERIFY_HEADER);
  // Neither header: a direct call, which is how local development and tests reach the handlers.
  if (!viewer && !sent) return apiGatewayIp;
  if (!secretMatches(sent, originSecret)) {
    // A set secret with a wrong header is either a probe or a secret that no longer matches CloudFront. The second
    // would put everyone back on the edge IP budget, so it should be visible.
    if (sent && originSecret) logEvent('origin_verify_mismatch', { requestId: event.requestContext.requestId });
    return apiGatewayIp;
  }
  return (viewer && parseViewerAddress(viewer)) || apiGatewayIp;
}
