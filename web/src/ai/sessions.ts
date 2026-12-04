import { z } from 'zod';
import { SessionBodySchema, type SessionBody } from '../lib/schema';
import type { AiClient } from './client';

export type SessionMode = 'remote' | 'local';

export interface SessionSync {
  readonly id: string;
  /** Where the last save ended up. */
  mode(): SessionMode;
  /** Latest wins. If a save is still in flight, the newest body is sent right after it. */
  save(body: SessionBody): Promise<SessionMode>;
  /** Server copy if reachable, else the local copy. */
  load(): Promise<SessionBody | undefined>;
}

export function newSessionId(): string {
  // The backend wants 8 to 64 letters, digits, - or _. A UUID fits.
  return crypto.randomUUID();
}

export function createSessionSync(client: Pick<AiClient, 'putSession' | 'getSession'>, id = newSessionId()): SessionSync {
  // Only used when the API cannot be reached. The server copy is the source of truth otherwise.
  let memory: SessionBody | undefined;
  let mode: SessionMode = 'remote';
  let inFlight: Promise<SessionMode> | undefined;
  let queued: SessionBody | undefined;

  async function send(body: SessionBody): Promise<SessionMode> {
    const r = await client.putSession(id, body);
    mode = r.ok ? 'remote' : 'local';
    return mode;
  }

  return {
    id,
    mode: () => mode,

    save(body) {
      memory = body;
      if (inFlight) {
        queued = body;
        return inFlight;
      }
      const run = async (b: SessionBody): Promise<SessionMode> => {
        try {
          let result = await send(b);
          while (queued) {
            const next = queued;
            queued = undefined;
            result = await send(next);
          }
          return result;
        } finally {
          inFlight = undefined;
        }
      };
      inFlight = run(body);
      return inFlight;
    },

    async load() {
      const r = await client.getSession(id);
      if (r.ok) return r.session;
      return memory;
    },
  };
}

export * from './threads';
