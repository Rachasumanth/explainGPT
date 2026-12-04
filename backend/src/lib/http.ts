import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import type { ZodType } from 'zod';
import { redactCurrent } from './redact';

export const MAX_BODY_BYTES = 64 * 1024;

export type ApiEvent = APIGatewayProxyEventV2 & { requestContext: APIGatewayProxyEventV2['requestContext'] & { authorizer?: unknown } };
export type ApiResult = APIGatewayProxyStructuredResultV2;

export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, message?: string, readonly extra?: Record<string, unknown>, readonly headers?: Record<string, string>) {
    super(message ?? code);
    this.name = 'HttpError';
  }
}

// CORS headers come from API Gateway in the cloud. Responses only carry what the browser must not cache or sniff.
const BASE_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

export function json(status: number, body: unknown, headers: Record<string, string> = {}): ApiResult {
  return { statusCode: status, headers: { ...BASE_HEADERS, ...headers }, body: JSON.stringify(body) };
}

export function errorResponse(err: unknown): ApiResult {
  if (err instanceof HttpError) return json(err.status, { error: err.code, message: err.message, ...err.extra }, err.headers);
  // Anything else is a bug or an AWS failure. Details stay in the logs.
  return json(500, { error: 'internal_error', message: 'Something went wrong.' });
}

export function readJsonBody<T>(event: ApiEvent, schema: ZodType<T>): T {
  const raw = event.body ?? '';
  const bytes = event.isBase64Encoded ? Math.floor((raw.length * 3) / 4) : Buffer.byteLength(raw, 'utf8');
  if (bytes > MAX_BODY_BYTES) throw new HttpError(413, 'body_too_large', 'Request body is over 64 KB.');
  if (!raw) throw new HttpError(400, 'invalid_json', 'Request body is empty.');

  const contentType = headerValue(event, 'content-type');
  if (contentType && !/^application\/json\b/i.test(contentType)) {
    throw new HttpError(415, 'unsupported_media_type', 'Content-Type must be application/json.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(event.isBase64Encoded ? Buffer.from(raw, 'base64').toString('utf8') : raw);
  } catch {
    throw new HttpError(400, 'invalid_json', 'Request body is not valid JSON.');
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    const issues = result.error.issues.slice(0, 5).map((i) => ({ path: i.path.join('.'), message: i.message }));
    throw new HttpError(400, 'invalid_request', 'Request failed validation.', { issues });
  }
  return result.data;
}

export function headerValue(event: ApiEvent, name: string): string | undefined {
  const headers = event.headers ?? {};
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name);
  return key ? headers[key] : undefined;
}

// Same handlers serve the JWT routes and the IAM guest routes under /guest.
function rawRoutePath(event: ApiEvent): string {
  return event.requestContext.http.path || event.rawPath || '/';
}

export function isGuestPath(event: ApiEvent): boolean {
  return /^\/guest\//.test(rawRoutePath(event));
}

export function normalizedPath(event: ApiEvent): string {
  return rawRoutePath(event).replace(/^\/guest(?=\/)/, '').replace(/\/+$/, '') || '/';
}

export function logEvent(event: string, fields: Record<string, string | number | boolean | undefined>): void {
  // Only whitelisted scalar fields are passed in. Callers never hand over prompts, bodies or keys.
  // A request that carries the student's own key also has it registered, and the line is scrubbed as a last guard (SEC-701).
  console.log(redactCurrent(JSON.stringify({ event, ...fields })));
}
