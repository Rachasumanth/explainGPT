import { isIP } from 'node:net';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { clientIp, parseViewerIp } from './client-ip';
import type { ApiEvent } from './http';

const SECRET = 'k3J9xQ2mV7pL5wN8tR4yB6hD1sF0aZcE';

const ev = (headers: Record<string, string>, sourceIp: string) =>
  ({ headers, requestContext: { requestId: 'r', http: { sourceIp } } }) as unknown as ApiEvent;

describe('client ip invariants', () => {
  it('round trips any IPv4 and IPv6 address', () => {
    fc.assert(fc.property(fc.oneof(fc.ipV4(), fc.ipV6()), (ip) => {
      expect(parseViewerIp(ip)).toBe(ip.toLowerCase());
    }));
  });

  it('never throws on any string and only returns text that is an address', () => {
    fc.assert(fc.property(fc.string({ maxLength: 120 }), (raw) => {
      const out = parseViewerIp(raw);
      expect(out === undefined || isIP(out) !== 0).toBe(true);
    }));
  });

  it('without the right secret header, the viewer address never changes the result', () => {
    fc.assert(fc.property(fc.string({ maxLength: 80 }), fc.string({ maxLength: 80 }), fc.ipV4(), (sent, viewer, edge) => {
      fc.pre(sent !== SECRET);
      expect(clientIp(ev({ 'x-origin-verify': sent, 'x-viewer-ip': viewer }, edge), SECRET)).toBe(edge);
    }));
  });

  it('gives two viewers behind one edge IP separate budgets, and one viewer behind two edges the same one', () => {
    fc.assert(fc.property(fc.ipV4(), fc.ipV4(), fc.ipV4(), fc.ipV4(), (a, b, edge1, edge2) => {
      fc.pre(a !== b);
      const via = (viewer: string, edge: string) =>
        clientIp(ev({ 'x-origin-verify': SECRET, 'x-viewer-ip': viewer }, edge), SECRET);
      expect(via(a, edge1)).not.toBe(via(b, edge1));
      expect(via(a, edge1)).toBe(via(a, edge2));
    }));
  });
});
