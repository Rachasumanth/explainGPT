import { json, type ApiEvent } from '../lib/http';

export async function health(_event: ApiEvent) {
  // Public route, so it says nothing about providers, keys or versions.
  return json(200, { ok: true });
}
