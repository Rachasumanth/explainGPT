import { ProviderHttpError, type CallContext } from './types';

// Provider error bodies can echo request content, so only the status code reaches logs and clients.
export async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  ctx: CallContext,
): Promise<unknown> {
  const res = await ctx.fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: ctx.signal,
  });
  if (!res.ok) {
    // Drain the body so the connection can be reused.
    await res.arrayBuffer().catch(() => undefined);
    throw new ProviderHttpError(res.status, `http ${res.status}`);
  }
  try {
    return await res.json();
  } catch {
    throw new ProviderHttpError(502, 'bad response body');
  }
}

export function pickString(...candidates: unknown[]): string {
  for (const c of candidates) if (typeof c === 'string') return c;
  return '';
}

export function pickNumber(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : undefined;
}
