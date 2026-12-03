import { describe, expect, it } from 'vitest';
import { buildChatRequest, buildDoubtRequest } from './prompts';
import { buildDoubtDirectionRequest } from '../director/prompts';

describe('chat prompt', () => {
  it('starts a lesson on a clearly misspelled topic instead of asking', () => {
    const system = buildChatRequest({ message: 'roket' }).system;
    expect(system).toContain('correct spelling is clear');
    expect(system).toContain('Ask only when two different topics are equally likely');
  });
});

describe('prompts with emoji in the narration', () => {
  it('does not cut an emoji in half where the spoken part ends', () => {
    const body = { question: 'why', topic: 't', beat: { index: 0, title: 'x', narration: 'a\u{1F600}b' }, spokenChars: 2 };
    for (const content of [buildDoubtRequest(body).messages[0]!.content, buildDoubtDirectionRequest(body).messages[0]!.content]) {
      const data = JSON.parse(content);
      const said = (data.current_beat ?? data.current_beat).already_said as string;
      expect(said).toBe('a');
    }
  });
});
