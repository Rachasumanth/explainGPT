import { isIPv4, isIPv6 } from 'node:net';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isPublicAddress, parseIPv4, parseIPv6 } from './ip-policy';

// The reference is written as CIDR strings and BigInt masks, not as the numeric table the implementation uses.
const BLOCKED_CIDRS = [
  '0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16', '172.16.0.0/12', '192.0.0.0/24',
  '192.0.2.0/24', '192.88.99.0/24', '192.168.0.0/16', '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24',
  '224.0.0.0/4', '240.0.0.0/4',
];

function toBig(a: number, b: number, c: number, d: number): bigint {
  return (BigInt(a) << 24n) | (BigInt(b) << 16n) | (BigInt(c) << 8n) | BigInt(d);
}

function inCidr(n: bigint, cidr: string): boolean {
  const [net, bits] = cidr.split('/') as [string, string];
  const [a, b, c, d] = net.split('.').map(Number) as [number, number, number, number];
  const shift = BigInt(32 - Number(bits));
  return n >> shift === toBig(a, b, c, d) >> shift;
}

const referenceBlockedV4 = (n: bigint) => BLOCKED_CIDRS.some((c) => inCidr(n, c));
const text = (n: bigint) => [24n, 16n, 8n, 0n].map((s) => Number((n >> s) & 255n)).join('.');

describe('IPv4 classification (INV-BY-1)', () => {
  it('agrees with the reference table for any address', () => {
    fc.assert(
      fc.property(fc.bigInt({ min: 0n, max: 0xffffffffn }), (n) => {
        expect(isPublicAddress(text(n))).toBe(!referenceBlockedV4(n));
      }),
      { numRuns: 3000 },
    );
  });

  it('refuses the first and last address of every blocked range and accepts the neighbours that are not blocked', () => {
    for (const cidr of BLOCKED_CIDRS) {
      const [net, bits] = cidr.split('/') as [string, string];
      const [a, b, c, d] = net.split('.').map(Number) as [number, number, number, number];
      const first = toBig(a, b, c, d);
      const last = first + (1n << BigInt(32 - Number(bits))) - 1n;
      expect(isPublicAddress(text(first)), cidr).toBe(false);
      expect(isPublicAddress(text(last)), cidr).toBe(false);
      for (const edge of [first - 1n, last + 1n]) {
        if (edge < 0n || edge > 0xffffffffn) continue;
        expect(isPublicAddress(text(edge))).toBe(!referenceBlockedV4(edge));
      }
    }
  });

  it('refuses the instance metadata address and the usual loopback and private examples', () => {
    for (const ip of ['169.254.169.254', '127.0.0.1', '0.0.0.0', '10.1.2.3', '172.31.255.255', '192.168.1.1', '100.100.100.200', '255.255.255.255']) {
      expect(isPublicAddress(ip), ip).toBe(false);
    }
    for (const ip of ['8.8.8.8', '1.1.1.1', '172.32.0.1', '172.15.255.255', '100.63.255.255', '100.128.0.1', '93.184.216.34']) {
      expect(isPublicAddress(ip), ip).toBe(true);
    }
  });

  it('parses only strict dotted decimal, and agrees with node on what is an IPv4 address', () => {
    const alphabet = fc.constantFrom(...'0123456789.xabcdefABCDEF'.split(''));
    fc.assert(
      fc.property(fc.array(alphabet, { maxLength: 18 }).map((a) => a.join('')), (s) => {
        expect(parseIPv4(s) !== undefined).toBe(isIPv4(s));
      }),
      { numRuns: 2000 },
    );
  });
});

const word = fc.integer({ min: 0, max: 0xffff });
const words8 = fc.array(word, { minLength: 8, maxLength: 8 });

function format(w: number[], compress: boolean, upper: boolean): string {
  const hex = w.map((x) => (upper ? x.toString(16).toUpperCase() : x.toString(16)));
  if (!compress) return hex.join(':');
  let bestAt = -1;
  let bestLen = 0;
  for (let i = 0; i < 8; ) {
    if (w[i] !== 0) { i++; continue; }
    let j = i;
    while (j < 8 && w[j] === 0) j++;
    if (j - i > bestLen) { bestAt = i; bestLen = j - i; }
    i = j;
  }
  if (bestLen < 2) return hex.join(':');
  return `${hex.slice(0, bestAt).join(':')}::${hex.slice(bestAt + bestLen).join(':')}`;
}

function referencePublicV6(w: number[]): boolean {
  const top = BigInt(w[0]!) << 112n | BigInt(w[1]!) << 96n;
  const inside = (prefix: bigint, bits: bigint) => (top >> (128n - bits)) === (prefix >> (128n - bits));
  const p = (a: number, b = 0) => BigInt(a) << 112n | BigInt(b) << 96n;
  if (!inside(p(0x2000), 3n)) return false;
  if (inside(p(0x2001, 0), 23n)) return false;
  if (inside(p(0x2001, 0x0db8), 32n)) return false;
  if (inside(p(0x2002), 16n)) return false;
  if (inside(p(0x3fff), 20n)) return false;
  return true;
}

describe('IPv6 classification (INV-BY-1)', () => {
  it('parses what it formats, in full, compressed and upper case forms', () => {
    fc.assert(
      fc.property(words8, fc.boolean(), fc.boolean(), (w, compress, upper) => {
        const s = format(w, compress, upper);
        expect(isIPv6(s)).toBe(true);
        expect(parseIPv6(s)).toEqual(w);
      }),
      { numRuns: 2000 },
    );
  });

  it('agrees with node on what is an IPv6 address, apart from zone ids', () => {
    const alphabet = fc.constantFrom(...'0123456789abcdefABCDEF::::.'.split(''));
    fc.assert(
      fc.property(fc.array(alphabet, { maxLength: 40 }).map((a) => a.join('')), (s) => {
        expect(parseIPv6(s) !== undefined).toBe(isIPv6(s));
      }),
      { numRuns: 4000 },
    );
  });

  it('agrees with the reference for any address, including ones near the special ranges', () => {
    const near = fc.oneof(
      words8,
      fc.tuple(fc.constantFrom(0x2000, 0x2001, 0x2002, 0x3fff, 0x3ffe, 0x4000, 0x1fff, 0xfe80, 0xfc00, 0xfd00, 0xff02, 0x0064, 0), fc.constantFrom(0, 1, 0x1ff, 0x200, 0xdb8, 0xdb7, 0xdb9, 0xfff, 0x1000, 0xffff), fc.array(word, { minLength: 6, maxLength: 6 })).map(([a, b, rest]) => [a, b, ...rest]),
    );
    fc.assert(
      fc.property(near, fc.boolean(), (w, compress) => {
        expect(isPublicAddress(format(w, compress, false)), format(w, compress, false)).toBe(referencePublicV6(w));
      }),
      { numRuns: 4000 },
    );
  });

  it('never treats an IPv4-mapped, IPv4-compatible or NAT64 form of any IPv4 address as public', () => {
    fc.assert(
      fc.property(fc.bigInt({ min: 0n, max: 0xffffffffn }), (n) => {
        const v4 = text(n);
        const hi = Number(n >> 16n).toString(16);
        const lo = Number(n & 0xffffn).toString(16);
        for (const s of [`::ffff:${v4}`, `::ffff:${hi}:${lo}`, `0:0:0:0:0:ffff:${hi}:${lo}`, `::${v4}`, `64:ff9b::${v4}`, `64:ff9b::${hi}:${lo}`, `::ffff:0:${v4}`]) {
          expect(isPublicAddress(s), s).toBe(false);
        }
      }),
      { numRuns: 1000 },
    );
  });

  it('refuses loopback, unspecified, unique local, link local and multicast, and accepts ordinary global addresses', () => {
    for (const ip of ['::1', '::', 'fe80::1', 'fd00:ec2::254', 'fc00::1', 'ff02::1', '2001:db8::1', '2002:7f00:1::', '2001::1', 'fe80::1%eth0']) {
      expect(isPublicAddress(ip), ip).toBe(false);
    }
    for (const ip of ['2606:4700:4700::1111', '2a00:1450:4001:81b::200e', '2607:f8b0:4005:80a::200e']) {
      expect(isPublicAddress(ip), ip).toBe(true);
    }
  });

  it('refuses text that is not an address at all', () => {
    fc.assert(fc.property(fc.string(), (s) => {
      if (isIPv4(s) || isIPv6(s)) return;
      expect(isPublicAddress(s)).toBe(false);
    }));
  });
});
