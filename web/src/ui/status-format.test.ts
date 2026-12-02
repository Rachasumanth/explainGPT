import { describe, expect, it } from 'vitest';
import type { StatusInfo } from '../lesson/status';
import { statusFromFailure, statusFromLocal, statusFromMeta } from '../lesson/status';
import { formatStatus, formatTelemetry, statusTone } from './status-format';

const meta = { provider: 'groq', model: 'openai/gpt-oss-120b', latencyMs: 842, totalMs: 900, usage: { totalTokens: 1204 }, fallbackFrom: [] };

describe('status strip text', () => {
  it('shows provider, model, latency, tokens and that no fallback happened', () => {
    const s = statusFromMeta(meta);
    expect(formatStatus(s)).toEqual(['groq', 'openai/gpt-oss-120b', '842 ms', '1,204 tokens', 'no fallback']);
    expect(statusTone(s)).toBe('ok');
  });

  it('names the providers that failed first', () => {
    const s = statusFromMeta({ ...meta, provider: 'google', fallbackFrom: [{ provider: 'groq', reason: 'http 429' }, { provider: 'mistral', reason: 'timeout' }] });
    expect(formatStatus(s).at(-1)).toBe('fallback from groq (http 429), mistral (timeout)');
    expect(statusTone(s)).toBe('warn');
  });

  it('leaves tokens out when the provider did not report them', () => {
    const s = statusFromMeta({ ...meta, usage: {} });
    expect(formatStatus(s).join(' ')).not.toContain('tokens');
  });

  it('adds input and output when there is no total', () => {
    const s = statusFromMeta({ ...meta, usage: { inputTokens: 100, outputTokens: 50 } });
    expect(formatStatus(s)).toContain('150 tokens');
  });

  it('labels the offline template and says why', () => {
    const s = statusFromFailure({ kind: 'all_providers_failed', message: 'x', fallbackFrom: [{ provider: 'groq', reason: 'timeout' }] });
    expect(formatStatus(s)).toEqual(['offline template', 'every AI provider failed', 'tried groq (timeout)']);
    expect(statusTone(s)).toBe('warn');
  });

  it('covers the states before an answer', () => {
    expect(formatStatus({ kind: 'none' })).toEqual(['no lesson yet']);
    expect(formatStatus({ kind: 'pending', what: 'lesson' })[0]).toContain('lesson');
    expect(statusTone({ kind: 'pending', what: 'doubt' })).toBe('idle');
  });
});

describe('telemetry line', () => {
  it('reads provider, latency, tokens and fallback state', () => {
    expect(formatTelemetry(statusFromMeta({ ...meta, latencyMs: 2334, usage: { totalTokens: 1953 } }))).toBe('groq | 2334ms | 1953 tok | no fallback');
  });

  it('names the providers that failed before the answer', () => {
    const s = statusFromMeta({ ...meta, provider: 'google', fallbackFrom: [{ provider: 'groq', reason: 'http 429' }] });
    expect(formatTelemetry(s)).toBe('google | 842ms | 1204 tok | fallback from groq');
  });

  it('adds the time to the first word when it is known', () => {
    const s = { ...(statusFromMeta({ ...meta, latencyMs: 2334, usage: { totalTokens: 1953 } }) as Extract<StatusInfo, { kind: 'ai' }>), firstWordMs: 3240 };
    expect(formatTelemetry(s)).toBe('groq | 2334ms | 1953 tok | no fallback | first word 3.2s');
    expect(formatTelemetry({ ...(statusFromFailure({ kind: 'network', message: 'x' }) as Extract<StatusInfo, { kind: 'offline' }>), firstWordMs: 900 })).toBe('offline template | the AI service could not be reached | first word 0.9s');
  });

  it('says honestly when nothing from the AI is on screen', () => {
    expect(formatTelemetry({ kind: 'none' })).toBe('no requests yet');
    expect(formatTelemetry(statusFromFailure({ kind: 'network', message: 'x' }))).toBe('offline template | the AI service could not be reached');
    const local = statusFromLocal({ kind: 'http', message: 'x', status: 404 });
    expect(formatTelemetry(local)).toBe('built-in reply | the AI service returned an error');
    expect(statusTone(local)).toBe('warn');
  });
});
