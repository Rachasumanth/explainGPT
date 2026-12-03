import { Sha256 } from '@aws-crypto/sha256-browser';
import { HttpRequest } from '@smithy/protocol-http';
import { SignatureV4 } from '@smithy/signature-v4';

export interface AwsCredentials {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
}

export interface SignInput {
  method: string;
  url: string;
  body?: string;
  credentials: AwsCredentials;
  region: string;
  /** Sign for this host instead of the URL's. See `CognitoConfig.signHost`. */
  host?: string;
  /** For tests, so the signature is stable. */
  date?: Date;
}

// The guest routes use an IAM authorizer (execute-api), so every request needs a SigV4 signature.
export async function signRequest(input: SignInput): Promise<Record<string, string>> {
  const url = new URL(input.url);
  const query: Record<string, string> = {};
  url.searchParams.forEach((v, k) => (query[k] = v));
  const request = new HttpRequest({
    method: input.method,
    protocol: url.protocol,
    hostname: input.host ?? url.hostname,
    port: input.host ? undefined : url.port ? Number(url.port) : undefined,
    path: url.pathname,
    query,
    headers: { host: input.host ?? url.host, ...(input.body ? { 'content-type': 'application/json' } : {}) },
    body: input.body,
  });
  const signer = new SignatureV4({
    service: 'execute-api',
    region: input.region,
    credentials: input.credentials,
    sha256: Sha256,
  });
  const signed = await signer.sign(request, input.date ? { signingDate: input.date } : undefined);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(signed.headers)) {
    // fetch sets Host itself and refuses to take it from us.
    if (k.toLowerCase() !== 'host') out[k] = v;
  }
  return out;
}
