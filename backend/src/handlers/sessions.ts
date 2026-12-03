import { identityFrom } from '../lib/auth';
import type { Deps } from '../lib/deps';
import { HttpError, json, readJsonBody, type ApiEvent } from '../lib/http';
import { enforceRate, limitsFrom } from '../lib/rate-limit';
import { SessionBodySchema } from '../lib/schema';
import { SESSION_ID_RE } from '../lib/session-store';

function sessionId(id: string | undefined): string {
  if (!id || !SESSION_ID_RE.test(id)) throw new HttpError(400, 'invalid_session_id', 'Session id must be 8 to 64 letters, digits, - or _.');
  return id;
}

async function who(deps: Deps, event: ApiEvent) {
  const identity = identityFrom(event, deps.env.ORIGIN_VERIFY_SECRET);
  // Saving a session is cheap, so the limit is higher than for AI calls.
  await enforceRate(deps.counter, 'sessions', identity, limitsFrom(deps.env, identity.kind, 5), deps.now());
  return identity;
}

export async function getSession(deps: Deps, event: ApiEvent, id: string | undefined) {
  const identity = await who(deps, event);
  const found = await deps.sessions.get(identity.userId, sessionId(id), deps.now());
  if (!found) throw new HttpError(404, 'not_found', 'No such session.');
  return json(200, found);
}

export async function putSession(deps: Deps, event: ApiEvent, id: string | undefined) {
  const identity = await who(deps, event);
  const sid = sessionId(id);
  const body = readJsonBody(event, SessionBodySchema);
  const saved = await deps.sessions.put(identity.userId, sid, body, deps.now());
  return json(200, { sessionId: saved.sessionId, updatedAt: saved.updatedAt });
}
