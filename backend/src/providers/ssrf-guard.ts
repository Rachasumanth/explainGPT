// The only way the backend talks to an address the student named (SEC-702, SEC-703, SEC-704).
// It checks the URL text, resolves the host once, refuses the request if any answer is not public, connects to the
// address it checked and to nothing else, and never follows a redirect.
import { lookup as dnsLookup } from 'node:dns/promises';
import { request as httpsRequest } from 'node:https';
import { isPublicAddress, parseIPv4 } from '../lib/ip-policy';
import { checkHttpsUrl } from '../lib/url-policy';
import { ProviderHttpError, type FetchFn } from './types';

// SEC-704: a provider answer is read up to this size and no further.
export const MAX_RESPONSE_BYTES = 256 * 1024;
// Full request URLs are longer than a base URL, because the path names an endpoint.
const MAX_FETCH_URL_CHARS = 600;

/** The request was refused before or instead of reaching the host. The cascade reports it as a fixed category. */
export class GuardError extends ProviderHttpError {
  constructor(reason: 'address not allowed' | 'redirect refused') {
    super(0, reason);
    this.name = 'GuardError';
  }
}

export interface ResolvedAddress {
  address: string;
  family: 4 | 6;
}
export type LookupFn = (host: string) => Promise<ResolvedAddress[]>;

export interface TransportRequest {
  /** The address that was checked. The transport connects here and does not resolve anything. */
  ip: string;
  family: 4 | 6;
  /** Host name for the Host header and for TLS (SNI and certificate check). */
  host: string;
  path: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
  maxBytes: number;
}
export interface TransportResponse {
  status: number;
  headers: Record<string, string>;
  body: Uint8Array;
}
export type Transport = (req: TransportRequest) => Promise<TransportResponse>;

// getaddrinfo with every answer, in the order the system returned them.
const systemLookup: LookupFn = async (host) => {
  const all = await dnsLookup(host, { all: true, verbatim: true });
  return all.map((a) => ({ address: a.address, family: a.family === 6 ? 6 : 4 }));
};

export interface HttpsTransportOptions {
  // Tests connect to a local server. The guard itself always asks for 443.
  port?: number;
  ca?: string;
}

export function httpsTransport(opts: HttpsTransportOptions = {}): Transport {
  return (req) =>
    new Promise((resolve, reject) => {
      const payload = req.body === undefined ? undefined : Buffer.from(req.body, 'utf8');
      const headers: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.headers)) if (k.toLowerCase() !== 'host' && k.toLowerCase() !== 'content-length') headers[k] = v;
      headers.host = req.host;
      if (payload) headers['content-length'] = String(payload.length);

      const r = httpsRequest(
        {
          // An IP literal means no name lookup happens on this socket.
          host: req.ip,
          family: req.family,
          port: opts.port ?? 443,
          servername: req.host,
          method: req.method,
          path: req.path,
          headers,
          agent: false,
          ca: opts.ca,
          signal: req.signal,
        },
        (res) => {
          const chunks: Buffer[] = [];
          let size = 0;
          res.on('data', (c: Buffer) => {
            size += c.length;
            if (size > req.maxBytes) {
              // Stop reading. The rest of an oversized answer is never buffered.
              reject(new ProviderHttpError(502, 'output too large'));
              r.destroy();
              return;
            }
            chunks.push(c);
          });
          res.on('end', () => {
            const out: Record<string, string> = {};
            for (const [k, v] of Object.entries(res.headers)) if (typeof v === 'string') out[k] = v;
            resolve({ status: res.statusCode ?? 0, headers: out, body: Buffer.concat(chunks) });
          });
          res.on('error', () => reject(new ProviderHttpError(0, 'network error')));
        },
      );
      r.on('error', () => reject(new ProviderHttpError(0, 'network error')));
      r.end(payload);
    });
}

export interface GuardOptions {
  lookup?: LookupFn;
  transport?: Transport;
  /** When set, only these host names may be called. Known providers pass their one fixed host (SEC-703). */
  allowedHosts?: readonly string[];
  maxBytes?: number;
}

function raceAbort<T>(work: Promise<T>, signal: AbortSignal | null | undefined): Promise<T> {
  if (!signal) return work;
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new ProviderHttpError(0, 'timeout'));
    if (signal.aborted) return onAbort();
    signal.addEventListener('abort', onAbort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

// Statuses that must not carry a body in a Response.
const NULL_BODY = new Set([101, 204, 205, 304]);

export function createGuardedFetch(opts: GuardOptions = {}): FetchFn {
  const lookup = opts.lookup ?? systemLookup;
  const transport = opts.transport ?? httpsTransport();
  const maxBytes = opts.maxBytes ?? MAX_RESPONSE_BYTES;

  return async (input, init) => {
    const text = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const checked = checkHttpsUrl(text, MAX_FETCH_URL_CHARS);
    if (!checked.ok) throw new GuardError('address not allowed');
    if (opts.allowedHosts && !opts.allowedHosts.includes(checked.host)) throw new GuardError('address not allowed');

    let answers: ResolvedAddress[];
    try {
      answers = await raceAbort(lookup(checked.host), init?.signal);
    } catch (err) {
      if (err instanceof ProviderHttpError) throw err;
      throw new ProviderHttpError(0, 'network error');
    }
    // Every answer has to be public. A name that returns one public and one private address is how rebinding tricks start.
    if (!answers.length || !answers.every((a) => isPublicAddress(a.address))) throw new GuardError('address not allowed');
    // IPv4 first: Lambda has no IPv6 route out by default.
    const pick = answers.find((a) => parseIPv4(a.address) !== undefined) ?? answers[0]!;

    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((v, k) => (headers[k] = v));
    const body = typeof init?.body === 'string' ? init.body : undefined;
    const res = await raceAbort(
      transport({
        ip: pick.address,
        family: pick.family,
        host: checked.host,
        path: checked.path,
        method: (init?.method ?? 'GET').toUpperCase(),
        headers,
        body,
        signal: init?.signal ?? undefined,
        maxBytes,
      }),
      init?.signal,
    );
    if (res.status >= 300 && res.status < 400) throw new GuardError('redirect refused');
    return new Response(NULL_BODY.has(res.status) ? null : res.body, { status: res.status, headers: res.headers });
  };
}
