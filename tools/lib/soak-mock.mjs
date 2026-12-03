// Canned backend and voice service for the soak test, so a run needs no provider keys and takes the same path every time.
// The shapes follow backend/src/director/api.ts and backend/src/lib/schema.ts. If the web app refuses one of them it falls
// back to a template lesson, and the soak reports that as a failed run instead of passing quietly.

export const MOCK_PROVIDER = 'soak-mock';

const META = {
  provider: MOCK_PROVIDER,
  model: 'canned',
  latencyMs: 12,
  totalMs: 12,
  usage: { totalTokens: 100 },
  fallbackFrom: [],
  agents: [],
  usedRules: false,
};

// One object per topic keyword, all with a hero action the director can cue.
const OBJECTS = [
  { match: /rocket/i, id: 'rocket', action: 'ignite', part: 'part_pad' },
  { match: /volcano/i, id: 'volcano', action: 'erupt', part: 'part_terrain' },
  { match: /heart/i, id: 'heart', action: 'beat', part: 'part_left_atrium' },
  { match: /batter/i, id: 'battery', action: 'discharge', part: 'part_can' },
];

const BEAT_TITLES = ['The big idea', 'How it works inside', 'Seen up close', 'Putting it together'];

function objectFor(topic) {
  return OBJECTS.find((o) => o.match.test(topic)) ?? OBJECTS[0];
}

export function outlineFor(topic) {
  const obj = objectFor(topic);
  return {
    title: `Soak lesson: ${topic.slice(0, 60)}`,
    summary: 'A canned lesson for the soak test.',
    beats: BEAT_TITLES.map((title, i) => ({
      title,
      goal: `Explain part ${i + 1} of ${topic.slice(0, 40)}.`,
      keyPoints: ['First point', 'Second point'],
      visual: i === 2 ? 'image' : 'object',
      objectQuery: obj.id,
      imageQuery: i === 2 ? 'rocket launch' : undefined,
    })),
  };
}

export function beatFor(topic, index) {
  const obj = objectFor(topic);
  const withObject = index !== 2;
  const lines = [
    { text: `Part ${index + 1} of the ${obj.id} lesson starts here, so look at the board.`, emotion: 'curious', gesture: 'point_board', look: 'board', highlight: 0, equipment: [] },
    {
      text: 'Now watch the model on the table closely.',
      emotion: 'amazed',
      gesture: 'point_equipment',
      look: 'equipment',
      equipment: withObject ? [{ action: obj.action }, { action: 'highlight', part: obj.part }] : [],
    },
  ];
  return {
    index,
    direction: {
      title: BEAT_TITLES[index] ?? `Beat ${index + 1}`,
      lighting: ['presentation', 'lab_cool', 'dramatic_reveal', 'warm_welcome'][index % 4],
      slide: { layout: 'bullets', title: BEAT_TITLES[index] ?? 'Beat', bullets: ['First point', 'Second point', 'Third point'] },
      objectId: withObject ? obj.id : undefined,
      image: index === 2 ? { query: 'rocket launch', caption: 'A launch' } : undefined,
      lines,
    },
    image:
      index === 2
        ? {
            url: 'https://images.unsplash.com/soak-test.png',
            width: 64,
            height: 48,
            alt: 'a test card',
            author: 'Soak Test',
            authorUrl: 'https://unsplash.com/@soak?utm_source=explaingpt&utm_medium=referral',
            sourceUrl: 'https://unsplash.com/photos/soak?utm_source=explaingpt&utm_medium=referral',
            provider: 'unsplash',
          }
        : null,
    meta: META,
  };
}

export function doubtFor() {
  return {
    direction: {
      lines: [{ text: 'Good question, the short answer is pressure.', emotion: 'happy', gesture: 'explain', equipment: [] }],
    },
    meta: META,
  };
}

export function chatFor() {
  return { reply: { text: 'Hello there, ask me anything.', suggestions: ['Explain the water cycle'] }, meta: META };
}

/** A 64x48 png, enough for the board to draw and for the allowed host check to matter. */
export const TEST_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAADYYG7QAAAAJ0lEQVR4nO3BAQ0AAADCoPdPbQ43oAAAAAAAAAAAAAAAAAAAAAAAAPwZRQAAAfq3YxoAAAAASUVORK5CYII=',
  'base64',
);

/** Silent mono 22.05 kHz wav of `seconds`, with a faint tone so the amplitude reader has something to read. */
export function wav(seconds) {
  const rate = 22050;
  const n = Math.max(1, Math.round(seconds * rate));
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 220) * 3000), 44 + i * 2);
  return buf;
}

export function wordTimes(text, seconds) {
  const out = [];
  const words = [...text.matchAll(/\S+/g)];
  for (const [i, m] of words.entries()) out.push([m.index, Math.round((i / Math.max(1, words.length)) * seconds * 1000)]);
  return out;
}

/**
 * Answers one intercepted request. `log` collects what was served and when, so the run can show that an answer for an
 * abandoned lesson really arrived late. Returns null for a url the mock does not handle.
 */
export function route({ url, method, body }, { delays, log, now }) {
  const u = new URL(url);
  const path = u.pathname;
  const json = (status, data, delayMs = 0) => ({ status, delayMs, contentType: 'application/json', body: Buffer.from(JSON.stringify(data)) });
  const note = (what, extra = {}) => log.push({ at: Math.round(now()), what, ...extra });

  if (path === '/health') return json(200, { ok: true });
  if (path === '/tts/health') return json(200, { ok: true });
  if (path === '/tts/synthesize') {
    const req = JSON.parse(body || '{}');
    const words = String(req.text ?? '').split(/\s+/).filter(Boolean).length;
    const seconds = Math.max(0.8, (words * 0.3) / Math.max(0.5, Number(req.speed) || 1));
    return {
      status: 200,
      delayMs: 40,
      contentType: 'audio/wav',
      headers: { 'x-word-times': JSON.stringify(wordTimes(String(req.text ?? ''), seconds)) },
      body: wav(seconds),
    };
  }
  if (path === '/api/lesson/outline') {
    const req = JSON.parse(body || '{}');
    note('outline', { topic: req.topic });
    return json(200, { outline: outlineFor(req.topic ?? ''), meta: META }, delays.outline);
  }
  if (path === '/api/lesson/beat') {
    const req = JSON.parse(body || '{}');
    note('beat', { topic: req.topic, index: req.index });
    // Beat 1 comes quickly, the others slowly, so a stop or a new topic lands while they are still out.
    return json(200, beatFor(req.topic ?? '', req.index ?? 0), req.index === 0 ? delays.firstBeat : delays.laterBeat);
  }
  if (path === '/api/doubt') {
    note('doubt');
    return json(200, doubtFor(), delays.doubt);
  }
  if (path === '/api/chat') {
    note('chat');
    return json(200, chatFor(), delays.chat);
  }
  if (path.startsWith('/api/sessions/')) return json(200, { updatedAt: Date.now() });
  return null;
}
