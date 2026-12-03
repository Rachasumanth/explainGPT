import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { describe, expect, it } from 'vitest';
import { Voice } from '../lib/voice';

function synth(buildDir: string) {
  const stack = new Stack(new App(), 'T');
  const voice = new Voice(stack, 'Voice', { repoRoot: '/nonexistent', buildDir });
  return { voice, fn: Object.values(Template.fromStack(stack).toJSON().Resources as Record<string, any>).find((r) => r.Type === 'AWS::Lambda::Function') };
}

describe('voice package', () => {
  it('ships a 503 stub when the package was not built, so synth works on a fresh checkout', () => {
    const { voice, fn } = synth(join(tmpdir(), 'no-such-voice-build'));
    expect(voice.packaged).toBe(false);
    expect(fn.Properties.Code.ZipFile).toContain('503');
    expect(fn.Properties.Handler).toBe('index.handler');
    // The first synth in a process loads the CDK libraries, which takes several seconds on a busy machine.
  }, 60_000);

  it('uses the built directory and the real handler once the package exists', () => {
    const dir = mkdtempSync(join(tmpdir(), 'voice-build-'));
    mkdirSync(join(dir, 'voice_service'));
    mkdirSync(join(dir, 'models'));
    writeFileSync(join(dir, 'voice_service', 'lambda_handler.py'), 'def handler(e, c): pass\n');
    const { voice, fn } = synth(dir);
    expect(voice.packaged).toBe(true);
    expect(fn.Properties.Handler).toBe('voice_service.lambda_handler.handler');
    expect(fn.Properties.Code.S3Key).toBeDefined();
    expect(fn.Properties.Code.ZipFile).toBeUndefined();
  }, 60_000);
});
