import { describe, expect, it } from 'vitest';
import { buildChatRequest } from './prompts';

describe('chat prompt', () => {
  it('starts a lesson on a clearly misspelled topic instead of asking', () => {
    const system = buildChatRequest({ message: 'roket' }).system;
    expect(system).toContain('correct spelling is clear');
    expect(system).toContain('Ask only when two different topics are equally likely');
  });
});
