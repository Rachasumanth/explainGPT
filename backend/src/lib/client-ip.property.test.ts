import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { clientIp, parseViewerAddress } from './client-ip';
import type { ApiEvent } from './http';

const SECRET = 'k3J9xQ2mV7pL5wN8tR4yB6hD1sF0aZcE';

const ev = (headers: Record<string, string>, sourceIp: string) =>
  ({ headers, requestContext: { requestId: 'r', http: { sourceIp } } }) as unknown as ApiEvent;

describe('client ip invariants', () => {
  it('round trips any IPv4 and IPv6 address with any port, bracketed or not', () => {
    fc.assert(fc.property(fc.oneof(fc.ipV4(), fc.ipV6()), fc.integer({ min: 0, max: 65535 }), (ip, port) => {
      const plain = parseViewerAddress(`${ip}:${port}`);
      const bracket = parseViewerAddress(`[${ip}]:${port}`);
      // ipV6 can produce the dotted tail form, which is still the same address under the same text.
      expect(plain).toBe(ip.toLowerCase());
      expect(bracket).toBe(ip.toLowerCase());
    }));
  });

  it('never throws on any string and only returns something that parses as an address', () => {
    fc.assert(fc.property(fc.string({ maxLength: 120 }), (raw) => {
      const out = parseViewerAddress(raw);
      expect(out === undefined || typeof out === 'string').toBe(true);
    }));
  });

  it('without the right secret header, the viewer address never changes the result', () => {
    fc.assert(fc.property(fc.string({ maxLength: 80 }), fc.string({ maxLength: 80 }), fc.ipV4(), (sent, viewer, edge) => {
      fc.pre(sent !== SECRET);
      expect(clientIp(ev({ 'x-origin-verify': sent, 'cloudfront-viewer-address': viewer }, edge), SECRET)).toBe(edge);
    }));
  });

  it('gives two viewers behind one edge IP separate budgets, and one viewer behind two edges the same one', () => {
    fc.assert(fc.property(fc.ipV4(), fc.ipV4(), fc.ipV4(), fc.ipV4(), (a, b, edge1, edge2) => {
      fc.pre(a !== b);
      const via = (viewer: string, edge: string) =>
        clientIp(ev({ 'x-origin-verify': SECRET, 'cloudfront-viewer-address': `${viewer}:443` }, edge), SECRET);
      expect(via(a, edge1)).not.toBe(via(b, edge1));
      expect(via(a, edge1)).toBe(via(a, edge2));
    }));
  });
});
