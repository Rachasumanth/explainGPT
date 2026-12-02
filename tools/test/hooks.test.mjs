import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findSecrets } from '../lib/secret-patterns.mjs';
import { judge } from '../subagent-gate.mjs';
import { changedWorkspaces } from '../spec-task-audit.mjs';
import { checkEars, checkReferences, checkSpecs } from '../spec-drift-check.mjs';

const fakeKey = 'gsk_' + 'a1B2c3D4'.repeat(4);

describe('secret patterns', () => {
  it('flags a key-shaped string and ignores ordinary text', () => {
    expect(findSecrets(`token=${fakeKey}`)).not.toHaveLength(0);
    expect(findSecrets('GROQ_API_KEYS=')).toHaveLength(0);
  });
});

describe('subagent gate', () => {
  it('blocks empty, secret-bearing and untested reports', () => {
    expect(judge('')).toBeTruthy();
    expect(judge(`done, key was ${fakeKey} and everything is fine`)).toBeTruthy();
    expect(judge('Changed the parser. Tests were not run because of time.')).toBeTruthy();
  });
  it('lets a normal report through', () => {
    expect(judge('Fixed the parser in json-repair.ts, typecheck and 57 tests pass.')).toBeNull();
  });
});

describe('spec task audit', () => {
  it('maps changed paths to workspaces', () => {
    const porcelain = ' M backend/src/a.ts\n?? web/src/b.ts\n M README.md\n M .kiro/steering/x.md';
    expect(changedWorkspaces(porcelain).sort()).toEqual(['backend', 'web']);
  });
});

describe('spec drift check', () => {
  function repo(files) {
    const root = mkdtempSync(join(tmpdir(), 'drift-'));
    for (const [path, body] of Object.entries(files)) {
      mkdirSync(join(root, path, '..'), { recursive: true });
      writeFileSync(join(root, path), body);
    }
    return root;
  }
  it('reports missing lifecycle files, bad references and non-EARS lines', () => {
    const root = repo({
      '.kiro/specs/a/requirements.md': '- **A-1** The system is nice.\n- **A-2** WHEN x THE SYSTEM SHALL y.\n',
      '.kiro/steering/s.md': '---\ninclusion: always\n---\n#[[file:nope.txt]]\n',
    });
    expect(checkSpecs(root)).toEqual(['spec a is missing design.md', 'spec a is missing tasks.md']);
    expect(checkReferences(root)).toEqual(['steering s.md references missing file nope.txt']);
    expect(checkEars(root)).toEqual(['a/requirements.md:1 is not in EARS form']);
  });
});
