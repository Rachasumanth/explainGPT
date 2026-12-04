import { isIP } from 'node:net';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { checkHttpsUrl } from './url-policy';

// INV-BY-1 (SEC-702): a base URL is accepted only if it is https on 443 with a public name. Every notation of a
// private, loopback or link-local address has to be refused, whatever the WHATWG parser would make of it.

const octet = fc.integer({ min: 0, max: 255 });

// Addresses the guard must never reach, as four octets.
const badV4 = fc.oneof(
  fc.tuple(fc.constant(127), octet, octet, octet),
  fc.tuple(fc.constant(10), octet, octet, octet),
  fc.tuple(fc.constant(169), fc.constant(254), octet, octet),
  fc.tuple(fc.constant(192), fc.constant(168), octet, octet),
  fc.tuple(fc.constant(172), fc.integer({ min: 16, max: 31 }), octet, octet),
  fc.tuple(fc.constant(100), fc.integer({ min: 64, max: 127 }), octet, octet),
  fc.tuple(fc.constant(0), octet, octet, octet),
  fc.constantFrom<[number, number, number, number]>([169, 254, 169, 254], [127, 0, 0, 1], [0, 0, 0, 0], [255, 255, 255, 255]),
);

const value = ([a, b, c, d]: number[]) => ((a! * 256 + b!) * 256 + c!) * 256 + d!;

function v4Forms([a, b, c, d]: [number, number, number, number]): string[] {
  const n = value([a, b, c, d]);
  const oct = (x: number) => (x === 0 ? '0' : `0${x.toString(8)}`);
  return [
    `${a}.${b}.${c}.${d}`,
    String(n), // decimal integer
    `0x${n.toString(16)}`, // hex integer
    `0${n.toString(8)}`, // octal integer
    `${oct(a)}.${oct(b)}.${oct(c)}.${oct(d)}`, // octal dotted
    `0x${a.toString(16)}.0x${b.toString(16)}.0x${c.toString(16)}.0x${d.toString(16)}`, // hex dotted
    `${a}.${b}.${c * 256 + d}`, // three part
    `${a}.${b * 65536 + c * 256 + d}`, // two part
    `${a}.${b}.${c}.${d}.`, // trailing dot
    `0000${a}.${b}.${c}.${d}`, // leading zeros
    `${a}。${b}。${c}。${d}`, // ideographic full stop
    `${a}．${b}．${c}．${d}`, // full-width full stop
    `${a}｡${b}｡${c}｡${d}`, // half-width ideographic full stop
    `${a}.${b}.${c}.${d}`.replace(/\d/g, (x) => String.fromCharCode(0xff10 + Number(x))), // full-width digits
    ...[...`${a}.${b}.${c}.${d}`].map((_, i) => i).slice(0, 1).map(() => `${a}.${b}.${c}.${d}`.replace(/\./g, '%2e')),
    `${a}.${b}.${c}.${d}`.replace(/\d/g, (x) => `%3${x}`), // percent-encoded digits
  ];
}

function v6Forms(): string[] {
  return [
    '[::1]', '[::]', '[0:0:0:0:0:0:0:1]', '[::ffff:127.0.0.1]', '[::ffff:7f00:1]', '[0:0:0:0:0:ffff:7f00:1]',
    '[::ffff:169.254.169.254]', '[::ffff:a9fe:a9fe]', '[fe80::1]', '[fd00::1]', '[fc00::1]', '[64:ff9b::7f00:1]',
    '[2002:7f00:1::]', '[::127.0.0.1]', '[0::1]', '[ff02::1]', '[::1%25eth0]', '[::ffff:10.0.0.1]', '[fd00:ec2::254]',
  ];
}

const schemes = ['https://'];

describe('checkHttpsUrl refuses every notation of a private address (INV-BY-1)', () => {
  it('refuses IPv4 in decimal, octal, hex, short, trailing dot, unicode dot and percent forms', () => {
    fc.assert(
      fc.property(badV4, fc.constantFrom(...schemes), fc.constantFrom('', '/', '/v1', '/v1/chat/completions', ':443/v1'), (octets, scheme, tail) => {
        for (const form of v4Forms(octets as [number, number, number, number])) {
          const url = `${scheme}${form}${tail}`;
          expect(checkHttpsUrl(url).ok, url).toBe(false);
        }
      }),
      { numRuns: 400 },
    );
  });

  it('refuses IPv6 literals, including mapped and embedded IPv4', () => {
    for (const form of v6Forms()) {
      for (const tail of ['', '/', '/v1', ':443/v1']) {
        expect(checkHttpsUrl(`https://${form}${tail}`).ok, form).toBe(false);
      }
    }
  });

  it('refuses a good looking host with the bad address hidden in userinfo, backslash, fragment or query', () => {
    fc.assert(
      fc.property(badV4, (octets) => {
        const ip = octets.join('.');
        for (const url of [
          `https://api.example.com@${ip}/`,
          `https://${ip}@api.example.com/`,
          `https://api.example.com:pw@${ip}/`,
          `https://api.example.com\\@${ip}/`,
          `https://api.example.com#@${ip}/`,
          `https://api.example.com?@${ip}/`,
          `https://api.example.com%2f@${ip}/`,
          `https://api.example.com\t.${ip}/`,
          `https://${ip}\n.example.com/`,
          `https://api.example.com/\n@${ip}`,
          `https:///${ip}/`,
          `https:/\\${ip}/`,
          `https:\\\\${ip}/`,
          ` https://${ip}/`,
          `https://${ip}/ `,
        ]) {
          expect(checkHttpsUrl(url).ok, JSON.stringify(url)).toBe(false);
        }
      }),
    );
  });

  it('refuses a trailing dot, single label names and internal suffixes', () => {
    for (const url of [
      'https://example.com./', 'https://localhost/', 'https://localhost:443/', 'https://LOCALHOST/', 'https://metadata/',
      'https://metadata.google.internal/', 'https://foo.local/', 'https://foo.localhost/', 'https://printer.lan/',
      'https://1.0.0.127.in-addr.arpa/', 'https://app.corp/', 'https://api.example.com..evil.com/',
    ]) {
      expect(checkHttpsUrl(url).ok, url).toBe(false);
    }
  });

  // Found by the accepts-generated-names property: the URL parser throws on this host, so the policy must refuse it too.
  it('refuses a punycode label that does not decode', () => {
    for (const url of ['https://xn--0.0.a0/', 'https://xn--.example.com/', 'https://xn--a.xn--b.com/v1']) expect(checkHttpsUrl(url).ok, url).toBe(false);
    expect(checkHttpsUrl('https://xn--bcher-kva.example.com/v1').ok).toBe(true);
  });

  it('refuses http, other ports, other schemes and empty or oversize text', () => {
    for (const url of [
      'http://api.example.com/', 'https://api.example.com:80/', 'https://api.example.com:8443/', 'https://api.example.com:/',
      'https://api.example.com:0443/', 'https://api.example.com:4430/', 'ftp://api.example.com/', 'file:///etc/passwd',
      'gopher://api.example.com/', '//api.example.com/', 'api.example.com', '', 'https://', 'https://:443/',
      `https://${'a'.repeat(300)}.com/`,
    ]) {
      expect(checkHttpsUrl(url).ok, url).toBe(false);
    }
    expect(checkHttpsUrl(undefined).ok).toBe(false);
    expect(checkHttpsUrl(443 as unknown).ok).toBe(false);
  });

  it('refuses names with non-ASCII characters of any kind', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary', minLength: 1, maxLength: 12 }).filter((s) => /[^\x00-\x7f]/.test(s)), fc.nat(10), (s, at) => {
        const base = 'https://api.example.com/v1';
        const i = at % base.length;
        expect(checkHttpsUrl(base.slice(0, i) + s + base.slice(i)).ok).toBe(false);
      }),
    );
  });
});

describe('what checkHttpsUrl accepts is a plain public name (INV-BY-1)', () => {
  // Labels that start with xn-- are punycode and have their own example above: most random ones do not decode.
  const label = fc.stringMatching(/^[a-z0-9]([a-z0-9-]{0,10}[a-z0-9])?$/).filter((l) => !l.startsWith('xn--'));
  const tld = fc.stringMatching(/^[a-z][a-z0-9]{1,8}$/).filter((t) => !['localhost', 'local', 'internal', 'localdomain', 'lan', 'home', 'corp', 'intranet', 'private', 'arpa', 'test', 'invalid', 'example'].includes(t));
  const host = fc.tuple(fc.array(label, { minLength: 1, maxLength: 3 }), tld).map(([ls, t]) => [...ls, t].join('.'));
  const path = fc.array(fc.stringMatching(/^[A-Za-z0-9._~-]{0,8}$/).filter((s) => s !== '.' && s !== '..'), { maxLength: 4 }).map((p) => (p.length ? `/${p.join('/')}` : ''));

  it('accepts generated public names, with or without :443 and a path, and reports the host the parser sees', () => {
    fc.assert(
      fc.property(host, fc.constantFrom('', ':443'), path, fc.boolean(), (h, port, p, upper) => {
        const url = `https://${upper ? h.toUpperCase() : h}${port}${p}`;
        const out = checkHttpsUrl(url);
        expect(out.ok, url).toBe(true);
        if (!out.ok) return;
        const parsed = new URL(out.href);
        expect(parsed.protocol).toBe('https:');
        expect(parsed.hostname).toBe(out.host);
        expect(parsed.port).toBe('');
        expect(parsed.username + parsed.password).toBe('');
      }),
      { numRuns: 500 },
    );
  });

  it('whatever it accepts is https, port 443, no userinfo and a host that is not an IP in any form', () => {
    const alphabet = fc.constantFrom(...'abcxyz019.-:/@#?%\\[] \t'.split(''), '。', '．', 'é', '0x', ':443');
    const wild = fc.array(alphabet, { maxLength: 24 }).map((parts) => `https://${parts.join('')}`);
    fc.assert(
      fc.property(fc.oneof(wild, fc.string({ maxLength: 40 }), host.map((h) => `https://${h}/v1`)), fc.nat(40), fc.constantFrom('', '.', '@', '\\', '%2e', '。', ':', '[', '0x7f', '\n'), (url, at, junk) => {
        // Mutations of valid and invalid inputs: one inserted piece at a random position.
        const i = at % (url.length + 1);
        for (const candidate of [url, url.slice(0, i) + junk + url.slice(i)]) {
          const out = checkHttpsUrl(candidate);
          if (!out.ok) continue;
          const parsed = new URL(out.href);
          expect(parsed.protocol).toBe('https:');
          expect(parsed.port).toBe('');
          expect(parsed.username).toBe('');
          expect(parsed.password).toBe('');
          expect(isIP(parsed.hostname.replace(/^\[|\]$/g, ''))).toBe(0);
          expect(parsed.hostname).toMatch(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/);
          expect(parsed.hostname).toBe(out.host);
          // The last label is not numeric in any notation, so the parser cannot read the host as an IPv4 address.
          expect(parsed.hostname.split('.').pop()).toMatch(/^[a-z]/);
        }
      }),
      { numRuns: 1500 },
    );
  });

  it('takes linear time on long hostile input', () => {
    const start = Date.now();
    checkHttpsUrl(`https://${'a-'.repeat(140)}`);
    checkHttpsUrl(`https://${'a.'.repeat(140)}`);
    checkHttpsUrl(`https://${'-'.repeat(299)}`);
    expect(Date.now() - start).toBeLessThan(200);
  });
});
