import { identityFrom, type Identity } from '../lib/auth';
import type { Deps } from '../lib/deps';
import { HttpError, json, readJsonBody, type ApiEvent } from '../lib/http';
import { enforceRate, limitsFrom } from '../lib/rate-limit';
import { SessionBodySchema, stripHtml, type SessionBody } from '../lib/schema';
import { SESSION_ID_RE, StoreError } from '../lib/session-store';
import { ListQuerySchema, PrefsBodySchema } from '../lib/threads-schema';

function sessionId(id: string | undefined): string {
  if (!id || !SESSION_ID_RE.test(id)) throw new HttpError(400, 'invalid_session_id', 'Session id must be 8 to 64 letters, digits, - or _.');
  return id;
}

// Saving a session is cheap, so the limit is higher than for AI calls.
async function who(deps: Deps, event: ApiEvent, scope = 'sessions', scale = 5): Promise<Identity> {
  const identity = identityFrom(event, deps.env.ORIGIN_VERIFY_SECRET);
  await enforceRate(deps.counter, scope, identity, limitsFrom(deps.env, identity.kind, scale), deps.now());
  return identity;
}

// The identity decides whether items expire. Signed-in data stays until the user deletes it (AC-7), guest data lasts 30 days (AC-8).
const permanent = (identity: Identity) => identity.kind === 'user';

// Turns keep their paragraph breaks, which the web app uses to rebuild a lesson message, so markup is stripped per paragraph (SEC-805).
function cleanText(text: string): string {
  return text.split('\n\n').map(stripHtml).filter(Boolean).join('\n\n');
}

function cleanBody(body: SessionBody): SessionBody {
  return { ...body, topic: stripHtml(body.topic), turns: body.turns.map((t) => ({ ...t, text: cleanText(t.text) })) };
}

function storeFailure(err: unknown): never {
  if (err instanceof StoreError) {
    if (err.code === 'thread_limit') throw new HttpError(409, 'thread_limit', 'You have 200 saved chats. Delete an old chat to save a new one.');
    if (err.code === 'exists') throw new HttpError(409, 'exists', 'A chat with this id is already saved.');
    throw new HttpError(400, 'invalid_cursor', 'The page cursor is not valid.');
  }
  throw err;
}

export async function getSession(deps: Deps, event: ApiEvent, id: string | undefined) {
  const identity = await who(deps, event);
  const found = await deps.sessions.get(identity.userId, sessionId(id), deps.now());
  // Missing and someone else's look the same (SEM-005, SEC-801): the key is built from the caller's identity only.
  if (!found) throw new HttpError(404, 'not_found', 'No such session.');
  return json(200, found);
}

export async function putSession(deps: Deps, event: ApiEvent, id: string | undefined) {
  const identity = await who(deps, event);
  const sid = sessionId(id);
  const body = cleanBody(readJsonBody(event, SessionBodySchema));
  const createOnly = event.queryStringParameters?.create === '1';
  const saved = await deps.sessions.put(identity.userId, sid, body, deps.now(), { permanent: permanent(identity), createOnly }).catch(storeFailure);
  return json(200, { sessionId: saved.sessionId, updatedAt: saved.updatedAt });
}

export async function deleteSession(deps: Deps, event: ApiEvent, id: string | undefined) {
  const identity = await who(deps, event);
  if (!(await deps.sessions.remove(identity.userId, sessionId(id)))) throw new HttpError(404, 'not_found', 'No such session.');
  return json(200, { ok: true });
}

export async function listThreads(deps: Deps, event: ApiEvent) {
  const identity = await who(deps, event);
  const query = ListQuerySchema.safeParse(event.queryStringParameters ?? {});
  if (!query.success) throw new HttpError(400, 'invalid_request', 'Request failed validation.');
  const page = await deps.sessions.list(identity.userId, { ...query.data, nowMs: deps.now(), permanent: permanent(identity) }).catch(storeFailure);
  return json(200, page);
}

// A purge is an account deletion step, so it is counted harder than a save and never offered to guests.
export async function purgeThreads(deps: Deps, event: ApiEvent) {
  const identity = await who(deps, event, 'purge', 0.25);
  if (identity.kind !== 'user') throw new HttpError(403, 'forbidden', 'Only a signed-in account can be deleted.');
  return json(200, await deps.sessions.purge(identity.userId));
}

export async function getPrefs(deps: Deps, event: ApiEvent) {
  const identity = await who(deps, event, 'prefs', 2);
  const found = await deps.sessions.getPrefs(identity.userId, deps.now());
  if (!found) throw new HttpError(404, 'not_found', 'No saved preferences.');
  return json(200, found);
}

export async function putPrefs(deps: Deps, event: ApiEvent) {
  const identity = await who(deps, event, 'prefs', 2);
  const prefs = readJsonBody(event, PrefsBodySchema);
  return json(200, await deps.sessions.putPrefs(identity.userId, prefs, deps.now(), { permanent: permanent(identity) }));
}
