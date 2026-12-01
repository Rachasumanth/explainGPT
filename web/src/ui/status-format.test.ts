import { describe, expect, it } from 'vitest';
import { statusFromFailure, statusFromMeta } from '../lesson/status';
import { formatStatus, statusTone } from './status-format';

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
