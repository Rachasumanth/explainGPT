// Which resolved addresses the backend may connect to for a user supplied host (SEC-702).
// Written as an allow list for IPv6 (global unicast only) and a deny list for IPv4, so a range nobody thought of
// does not become reachable by being missing from a table.

export function parseIPv4(text: string): number | undefined {
  const parts = text.split('.');
  if (parts.length !== 4) return undefined;
  let n = 0;
  for (const p of parts) {
    // Strict dotted decimal. Octal, hex and short forms are not what a resolver returns, so they are refused here too.
    if (!/^(0|[1-9][0-9]{0,2})$/.test(p)) return undefined;
    const v = Number(p);
    if (v > 255) return undefined;
    n = n * 256 + v;
  }
  return n;
}

// [network, prefix length]. Source: the IANA special-purpose registry, plus multicast and reserved space.
const BLOCKED_V4: ReadonlyArray<readonly [string, number]> = [
  ['0.0.0.0', 8], // "this network"
  ['10.0.0.0', 8],
  ['100.64.0.0', 10], // carrier grade NAT
  ['127.0.0.0', 8],
  ['169.254.0.0', 16], // link local, includes the instance metadata address 169.254.169.254
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved and broadcast
];

const BLOCKED_V4_NUMERIC = BLOCKED_V4.map(([net, bits]) => {
  const base = parseIPv4(net)!;
  const size = 2 ** (32 - bits);
  return [base, base + size - 1] as const;
});

export function isPublicIPv4(n: number): boolean {
  return !BLOCKED_V4_NUMERIC.some(([lo, hi]) => n >= lo && n <= hi);
}

/** Eight 16 bit groups, or undefined when the text is not an IPv6 address. Zone ids ("%eth0") are refused. */
export function parseIPv6(text: string): number[] | undefined {
  if (!text.includes(':') || text.includes('%')) return undefined;
  let body = text;
  // An embedded dotted IPv4 tail (::ffff:127.0.0.1) is two groups. Writing it as hex first keeps the rest uniform.
  const lastColon = body.lastIndexOf(':');
  const dotted = body.slice(lastColon + 1);
  if (dotted.includes('.')) {
    const v4 = parseIPv4(dotted);
    if (v4 === undefined) return undefined;
    body = `${body.slice(0, lastColon + 1)}${Math.floor(v4 / 65536).toString(16)}:${(v4 % 65536).toString(16)}`;
  }
  const halves = body.split('::');
  if (halves.length > 2) return undefined;
  const groups = (s: string) => (s === '' ? [] : s.split(':'));
  const toNum = (g: string) => (/^[0-9a-fA-F]{1,4}$/.test(g) ? parseInt(g, 16) : NaN);
  const left = groups(halves[0]!).map(toNum);
  const right = halves.length === 2 ? groups(halves[1]!).map(toNum) : [];
  if ([...left, ...right].some(Number.isNaN)) return undefined;
  if (halves.length === 1) return left.length === 8 ? left : undefined;
  // "::" stands for at least one group of zeros.
  const fill = 8 - left.length - right.length;
  if (fill < 1) return undefined;
  return [...left, ...Array<number>(fill).fill(0), ...right];
}

export function isPublicIPv6(w: number[]): boolean {
  // Only 2000::/3 is global unicast. This drops ::, ::1, ::ffff:0:0/96 (mapped IPv4), 64:ff9b::/96 (NAT64), fc00::/7,
  // fe80::/10 and ff00::/8 in one rule.
  if ((w[0]! & 0xe000) !== 0x2000) return false;
  if (w[0] === 0x2001 && w[1]! < 0x0200) return false; // 2001::/23: Teredo, benchmarking, ORCHID, protocol assignments
  if (w[0] === 0x2001 && w[1] === 0x0db8) return false; // documentation
  if (w[0] === 0x2002) return false; // 6to4 carries an IPv4 address, which could be a private one
  if (w[0] === 0x3fff && w[1]! < 0x1000) return false; // documentation, 3fff::/20
  return true;
}

/** True only for an address text that parses and is publicly routable. Anything else is refused, never guessed at. */
export function isPublicAddress(text: string): boolean {
  const v4 = parseIPv4(text);
  if (v4 !== undefined) return isPublicIPv4(v4);
  const v6 = parseIPv6(text);
  if (v6) return isPublicIPv6(v6);
  return false;
}
