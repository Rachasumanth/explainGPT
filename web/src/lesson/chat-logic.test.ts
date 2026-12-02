import { describe, expect, it } from 'vitest';
import { CAMERA_SHOTS, ChatReplySchema, LIGHTING_MOODS } from '../lib/schema';
import { afterAnswer, afterBeat, afterLesson, starterChips } from './suggestions';
import { LIBRARY_SUBJECTS, libraryGroups, libraryLesson } from './library';
import { isLessonRequest, lessonTopic } from './request-kind';
import { CHAT_OFFLINE_REPLY, localStarterReply, STARTERS } from './starters';
import { LIGHTING, easeExposure } from './lighting-moods';
import { EMOTIONS } from '../lib/schema';
import { templateById } from './templates';

describe('starter cards', () => {
  it('lists the five labels from the spec in order', () => {
    expect(STARTERS.map((s) => s.label)).toEqual([
      'Dance & celebrate in 3D',
      'Say hi & tell a fun joke',
      'Zoom closeup & switch to cozy lights',
      'Explain the water cycle',
      'How does a microscope focus?',
    ]);
  });

  it('answers the three chat starters locally with an action', () => {
    expect(localStarterReply('Dance & celebrate in 3D')?.action).toMatchObject({ bodyQuery: 'dance', hold: true });
    const joke = localStarterReply('Say hi & tell a fun joke');
    expect(joke?.text).toContain('Ms. Nova');
    expect(joke?.action?.bodyQuery).toBe('wave hello');
    expect(localStarterReply('Zoom closeup & switch to cozy lights')?.action).toMatchObject({ camera: 'face_closeup', lighting: 'cozy' });
  });

  it('does not answer the lesson starters or other text locally', () => {
    expect(localStarterReply('Explain the water cycle')).toBeUndefined();
    expect(localStarterReply('How does a microscope focus?')).toBeUndefined();
    expect(localStarterReply('what is the capital of france')).toBeUndefined();
    // "switch" contains the letters "hi" but is not the word.
    expect(localStarterReply('switch seats')).toBeUndefined();
  });

  it('picks the lighting named in the message and a different joke each time', () => {
    expect(localStarterReply('make the lights bright')?.action).toMatchObject({ lighting: 'bright' });
    expect(localStarterReply('make the lights bright')?.action?.camera).toBeUndefined();
    expect(localStarterReply('zoom in closer')?.action).toMatchObject({ camera: 'face_closeup' });
    expect(localStarterReply('zoom in closer')?.action?.lighting).toBeUndefined();
    expect(localStarterReply('tell me a joke', 0)?.text).not.toBe(localStarterReply('tell me a joke', 1)?.text);
  });

  it('only returns values the chat schema accepts, so a local reply is as safe as a server one', () => {
    for (const label of ['Dance & celebrate in 3D', 'Say hi & tell a fun joke', 'Zoom closeup & switch to cozy lights', 'Switch to bright lights', 'dim the lights']) {
      const r = localStarterReply(label)!;
      const parsed = ChatReplySchema.parse(r);
      expect(parsed.text).toBe(r.text);
      expect(parsed.action).toEqual(JSON.parse(JSON.stringify(r.action)));
    }
    expect(ChatReplySchema.parse(CHAT_OFFLINE_REPLY).action).toEqual(CHAT_OFFLINE_REPLY.action);
  });

  it('every suggestion offered after a local reply is itself understood or a lesson', () => {
    for (const label of STARTERS.map((s) => s.label)) {
      for (const s of localStarterReply(label)?.suggestions ?? []) {
        expect(localStarterReply(s) !== undefined || isLessonRequest(s) || STARTERS.some((x) => x.label === s)).toBe(true);
      }
    }
  });
});

describe('lesson request detection', () => {
  it.each([
    'Explain the water cycle',
    'explain photosynthesis',
    'Can you explain how a rainbow forms',
    'Please teach me fractions',
    'teach us about gravity',
    'Tell me about black holes',
    'How does a microscope focus?',
    'how do vaccines work',
    'walk me through the circuit',
    'lesson on volcanoes',
  ])('treats "%s" as a lesson', (t) => expect(isLessonRequest(t)).toBe(true));

  it.each(['Dance & celebrate in 3D', 'Say hi & tell a fun joke', 'hello', 'how are you', 'how do you do?', 'how is it going', 'what is your name', '', '   ', 'thanks!'])(
    'treats "%s" as chat',
    (t) => expect(isLessonRequest(t)).toBe(false),
  );
});

describe('lesson topic', () => {
  it('drops the request words and keeps the topic', () => {
    expect(lessonTopic('Explain the water cycle')).toBe('the water cycle');
    expect(lessonTopic('Can you please explain how rainbows form?')).toBe('how rainbows form');
    expect(lessonTopic('Tell me about black holes')).toBe('black holes');
    expect(lessonTopic('teach me about fractions')).toBe('fractions');
    expect(lessonTopic('How does a microscope focus?')).toBe('How does a microscope focus?');
    expect(lessonTopic('explain')).toBe('explain');
  });
});

describe('follow-up chips', () => {
  const lesson = templateById('gravity')!;

  it('gives two or three short chips for a beat, ending with a quiz on the last one', () => {
    for (let i = 0; i < lesson.beats.length; i++) {
      const chips = afterBeat(lesson, i);
      expect(chips.length).toBeGreaterThanOrEqual(2);
      expect(chips.length).toBeLessThanOrEqual(3);
      for (const c of chips) expect(c.length).toBeLessThanOrEqual(80);
    }
    expect(afterBeat(lesson, lesson.beats.length - 1).at(-1)).toContain('Quiz me');
    expect(afterBeat(lesson, 99)).toEqual([]);
  });

  it('has chips for answers, the end of a lesson and the idle chat', () => {
    expect(afterAnswer()).toHaveLength(3);
    expect(afterLesson(lesson)[0]).toContain(lesson.title);
    expect(starterChips('Dance & celebrate in 3D')).toHaveLength(3);
    expect(starterChips('Dance & celebrate in 3D')).not.toContain('Dance & celebrate in 3D');
  });
});

describe('lesson library', () => {
  it('groups every template under one of the seven subjects, in order', () => {
    const groups = libraryGroups();
    expect(groups.map((g) => g.subject)).toEqual([...LIBRARY_SUBJECTS]);
    const ids = groups.flatMap((g) => g.items.map((i) => i.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain('water-cycle');
    for (const id of ids) expect(libraryLesson(id)?.beats.length).toBeGreaterThanOrEqual(4);
  });
});

describe('lighting moods', () => {
  it('defines every mood the chat route may return, with real emotions and sane exposure', () => {
    for (const mood of LIGHTING_MOODS) {
      expect(EMOTIONS).toContain(LIGHTING[mood].tintFrom);
      expect(LIGHTING[mood].exposure).toBeGreaterThan(0.5);
      expect(LIGHTING[mood].exposure).toBeLessThan(1.3);
    }
    expect(LIGHTING.cozy.exposure).toBeLessThan(LIGHTING.neutral.exposure);
    expect(LIGHTING.bright.exposure).toBeGreaterThan(LIGHTING.neutral.exposure);
  });

  it('eases toward the target and lands on it', () => {
    let v = 1;
    for (let i = 0; i < 400; i++) v = easeExposure(v, 0.78, 1 / 60);
    expect(v).toBe(0.78);
    expect(easeExposure(1, 0.78, 1 / 60)).toBeLessThan(1);
    expect(easeExposure(1, 0.78, 1 / 60)).toBeGreaterThan(0.78);
  });

  it('knows every camera shot the chat route may return', async () => {
    const { SHOTS } = await import('../scene/camera');
    for (const shot of CAMERA_SHOTS) expect(SHOTS).toContain(shot);
  });
});
