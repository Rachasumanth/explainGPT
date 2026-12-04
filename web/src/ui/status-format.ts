import type { StatusInfo } from '../lesson/status';

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** Parts of the status strip, in display order. Each is plain text, the DOM layer sets it with textContent. */
export function formatStatus(info: StatusInfo): string[] {
  switch (info.kind) {
    case 'none':
      return ['no lesson yet'];
    case 'pending':
      return [info.what === 'lesson' ? 'asking the AI for a lesson' : 'asking the AI'];
    case 'local':
      return [info.label, info.reason];
    case 'ai': {
      const parts = [...(info.byok ? ['Using your key'] : []), info.provider, info.model, `${info.latencyMs} ms`];
      if (info.totalTokens !== undefined) parts.push(`${info.totalTokens.toLocaleString('en-US')} tokens`);
      parts.push(
        info.fallbackFrom.length
          ? `fallback from ${info.fallbackFrom.map((f) => `${f.provider} (${f.reason})`).join(', ')}`
          : 'no fallback',
      );
      if (info.firstWordMs !== undefined) parts.push(`first word ${seconds(info.firstWordMs)}`);
      return parts;
    }
    case 'offline': {
      const parts: string[] = [info.label, info.reason];
      if (info.fallbackFrom.length) parts.push(`tried ${info.fallbackFrom.map((f) => `${f.provider} (${f.reason})`).join(', ')}`);
      if (info.firstWordMs !== undefined) parts.push(`first word ${seconds(info.firstWordMs)}`);
      return parts;
    }
  }
}

export function statusTone(info: StatusInfo): 'ok' | 'warn' | 'idle' {
  if (info.kind === 'offline' || info.kind === 'local') return 'warn';
  if (info.kind === 'ai') return info.fallbackFrom.length ? 'warn' : 'ok';
  return 'idle';
}

/** The compact line under the app name, for example `groq | 2334ms | 1953 tok | no fallback`. */
export function formatTelemetry(info: StatusInfo): string {
  switch (info.kind) {
    case 'none':
      return 'no requests yet';
    case 'pending':
      return 'asking the AI...';
    case 'ai': {
      const parts: string[] = [info.byok ? `${info.provider} (your key)` : info.provider, `${info.latencyMs}ms`];
      if (info.totalTokens !== undefined) parts.push(`${info.totalTokens} tok`);
      parts.push(
        info.fallbackFrom.length ? `fallback from ${info.fallbackFrom.map((f) => f.provider).join(', ')}` : 'no fallback',
      );
      if (info.firstWordMs !== undefined) parts.push(`first word ${seconds(info.firstWordMs)}`);
      return parts.join(' | ');
    }
    case 'offline':
    case 'local': {
      const parts = [info.label, info.reason];
      if (info.firstWordMs !== undefined) parts.push(`first word ${seconds(info.firstWordMs)}`);
      return parts.join(' | ');
    }
  }
}
