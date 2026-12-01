import { describe, expect, it } from 'vitest';
import { findEnvFile, loadEnvFile } from './lib/dotenv';
import { generateLesson } from './lib/generate';
import { createCascade } from './providers/cascade';

// Real provider call. Skipped unless RUN_LIVE=1, and it prints provider, model and timing only.
describe.skipIf(!process.env.RUN_LIVE)('live smoke', () => {
  it('plans a lesson through the cascade', async () => {
    const file = findEnvFile(process.cwd());
    if (file) loadEnvFile(file);
    const cascade = createCascade({ env: process.env });
    const started = Date.now();
    const { lesson, meta } = await generateLesson(cascade, { topic: 'how the water cycle works' });
    console.log(`live: ${meta.provider} / ${meta.model} answered in ${meta.latencyMs} ms (wall ${Date.now() - started} ms), tokens ${meta.usage.totalTokens ?? 'n/a'}`);
    console.log(`live: fallbacks ${JSON.stringify(meta.fallbackFrom)}`);
    console.log(`live: "${lesson.title}", ${lesson.beats.length} beats, layouts ${lesson.beats.map((b) => b.slide.layout).join(',')}`);
    expect(lesson.beats.length).toBeGreaterThanOrEqual(4);
  }, 60_000);
});
