// Recorded lesson directions for the promo capture. They have the shape the backend returns, and the web app parses them
// with its own schemas, so the footage plays the same director code as a live lesson and is the same on every run.
// `tools/test/video.test.mjs` checks each one against the backend contract.

const slide = (title, bullets, extra = {}) => ({ layout: 'bullets', title, bullets, ...extra });
const line = (text, emotion, gesture, look, extra = {}) => ({ text, emotion, gesture, look, equipment: [], ...extra });

// Honest label: the telemetry line in the app says these answers were recorded, not that a provider wrote them.
export const META = {
  provider: 'recorded',
  model: 'promo fixture',
  latencyMs: 0,
  totalMs: 0,
  usage: {},
  fallbackFrom: [],
  agents: [],
  usedRules: false,
};

const rocket = {
  match: /rocket/i,
  outline: {
    title: 'How a rocket reaches space',
    summary: 'A rocket pushes gas down to go up, and drops its empty tanks on the way.',
    beats: [
      { title: 'Push against gravity', goal: 'Hot gas out of the engines pushes the rocket up.', keyPoints: ['Gravity pulls down', 'Engines throw gas down', 'The rocket goes up'], visual: 'object', objectQuery: 'rocket' },
      { title: 'Drop the weight', goal: 'Empty tanks are dead weight, so stages let them go.', keyPoints: ['Empty tanks are dead weight', 'Stages drop them mid-flight'], visual: 'object', objectQuery: 'rocket' },
      { title: 'Going sideways', goal: 'Orbit needs speed sideways, not only height.', keyPoints: ['Up is not enough', 'Sideways speed keeps you falling around Earth'], visual: 'none' },
      { title: 'Reaching orbit', goal: 'The second stage finishes the job and releases the satellite.', keyPoints: ['The second stage burns last', 'The satellite is released'], visual: 'object', objectQuery: 'rocket' },
    ],
  },
  beats: [
    {
      title: 'Push against gravity',
      lighting: 'warm_welcome',
      objectId: 'rocket',
      slide: slide('Reaching space', ['Gravity pulls everything down', 'Engines throw hot gas down', 'So the rocket goes up']),
      lines: [
        line('Hi! Great question. Gravity pulls everything toward the ground, so a rocket has to push harder than that pull.', 'warm_welcome', 'wave_greet', 'student', { highlight: 0 }),
        line('Here is one on the table. Its engines throw hot gas down, so the rocket goes up. Three, two, one, ignite!', 'enthusiastic', 'point_equipment', 'equipment', { shot: 'ots_tool', highlight: 1, equipment: [{ action: 'ignite' }] }),
        // The excited line gets a close-up on her face. The camera operator holds a key moment over the next line too.
        line('Look at that!', 'amazed', 'explain', 'student', { shot: 'face_closeup', highlight: 2 }),
        line('Most of a rocket is just fuel tanks.', 'happy', 'explain', 'student'),
      ],
    },
    {
      title: 'Drop the weight',
      lighting: 'dramatic_reveal',
      objectId: 'rocket',
      slide: slide('Why stages?', ['Empty tanks are dead weight', 'Stages drop them mid-flight', 'A lighter rocket speeds up']),
      lines: [
        line('That is called staging. Once it lifts off, the first stage separates and falls away.', 'focused', 'point_equipment', 'equipment', { shot: 'ots_tool', equipment: [{ action: 'liftoff' }, { action: 'separate_stage' }] }),
        line('Every empty tank we drop makes the rest of the rocket lighter.', 'happy', 'explain', 'student', { shot: 'ots_tool' }),
      ],
    },
    {
      title: 'Going sideways',
      lighting: 'presentation',
      slide: slide('Up is not enough', ['Orbit needs speed sideways', 'Sideways speed keeps you falling around Earth']),
      lines: [line('Getting high is the easy part. To stay up, the rocket also has to go very fast sideways.', 'curious', 'explain', 'student')],
    },
    {
      title: 'Reaching orbit',
      lighting: 'classroom_day',
      objectId: 'rocket',
      slide: slide('Orbit', ['The second stage burns last', 'The satellite is released']),
      lines: [line('The second stage burns last, and then the satellite is set free.', 'happy', 'point_equipment', 'equipment', { equipment: [{ action: 'deploy_satellite' }] })],
    },
  ],
  doubt: {
    lines: [
      line('Good question! Fuel is heavy, and an empty tank is weight you would carry for nothing.', 'happy', 'explain', 'student'),
      line('So the rocket drops it mid-flight, and everything left speeds up much faster.', 'focused', 'point_equipment', 'equipment', { equipment: [{ action: 'highlight', part: 'first_stage' }] }),
    ],
  },
};

const heart = {
  match: /heart/i,
  outline: {
    title: 'How the heart beats',
    summary: 'Four chambers squeeze in turn and valves keep the blood moving one way.',
    beats: [
      { title: 'The pump', goal: 'The heart squeezes blood around the body.', keyPoints: ['Four chambers', 'It squeezes about once a second'], visual: 'object', objectQuery: 'heart' },
      { title: 'Valves', goal: 'Valves keep blood from flowing backwards.', keyPoints: ['Four valves', 'One way only'], visual: 'object', objectQuery: 'heart' },
      { title: 'Two loops', goal: 'One loop to the lungs, one to the body.', keyPoints: ['Lungs pick up oxygen', 'The body uses it'], visual: 'none' },
    ],
  },
  beats: [
    {
      title: 'The pump',
      lighting: 'dramatic_reveal',
      objectId: 'heart',
      slide: slide('The heart is a pump', ['Four chambers', 'About one squeeze a second']),
      lines: [
        line('Watch the heart squeeze, one chamber after the other. Now I will cut it open.', 'amazed', 'point_equipment', 'equipment', { shot: 'object_closeup', equipment: [{ action: 'beat' }, { action: 'cutaway' }] }),
        line('Inside, four valves keep the blood going one way.', 'focused', 'demonstrate', 'equipment'),
      ],
    },
    { title: 'Valves', lighting: 'lab_cool', objectId: 'heart', slide: slide('Valves', ['Four valves', 'Blood goes one way']), lines: [line('Each valve is a little door that only opens one way.', 'curious', 'explain', 'equipment')] },
    { title: 'Two loops', lighting: 'presentation', slide: slide('Two loops', ['Lungs pick up oxygen', 'The body uses it']), lines: [line('The blood makes two trips: one to the lungs, and one around the body.', 'happy', 'explain', 'student')] },
  ],
};

const volcano = {
  match: /volcano/i,
  outline: {
    title: 'How a volcano erupts',
    summary: 'Magma rises through the rock, and pressure pushes it out of the crater.',
    beats: [
      { title: 'Magma below', goal: 'Hot rock collects in a chamber under the mountain.', keyPoints: ['Magma chamber', 'A long tube to the top'], visual: 'object', objectQuery: 'volcano' },
      { title: 'Pressure', goal: 'Gas and pressure push the magma up.', keyPoints: ['Gas expands', 'Pressure builds'], visual: 'object', objectQuery: 'volcano' },
      { title: 'After the eruption', goal: 'Lava and ash build new land.', keyPoints: ['Lava cools to rock', 'Ash falls far away'], visual: 'none' },
    ],
  },
  beats: [
    {
      title: 'Magma below',
      lighting: 'dramatic_reveal',
      objectId: 'volcano',
      slide: slide('Inside a volcano', ['Magma chamber', 'A long tube to the top']),
      lines: [
        line('Let me cut the volcano open. Hot magma waits in a chamber, and when the pressure gets too big, it erupts!', 'amazed', 'point_equipment', 'equipment', { shot: 'ots_tool', equipment: [{ action: 'cutaway' }, { action: 'erupt' }] }),
        line('Gas in the magma expands, like the bubbles in a shaken bottle.', 'curious', 'explain', 'equipment'),
      ],
    },
    { title: 'Pressure', lighting: 'dramatic_reveal', objectId: 'volcano', slide: slide('Pressure', ['Gas expands', 'Pressure builds']), lines: [line('Gas in the magma expands, like the bubbles in a shaken bottle.', 'curious', 'explain', 'equipment')] },
    { title: 'After the eruption', lighting: 'classroom_day', slide: slide('New land', ['Lava cools to rock', 'Ash falls far away']), lines: [line('Cooled lava becomes new rock, and that is how islands are born.', 'happy', 'explain', 'student')] },
  ],
};

const water = {
  match: /water cycle/i,
  outline: {
    title: 'The water cycle',
    summary: 'Water rises as vapour, forms clouds and falls again as rain.',
    beats: [
      { title: 'The sun lifts the water', goal: 'Evaporation turns ocean water into vapour.', keyPoints: ['The sun heats the ocean', 'Vapour rises'], visual: 'object', objectQuery: 'water cycle' },
      { title: 'Clouds and rain', goal: 'Vapour cools into clouds and falls as rain.', keyPoints: ['Air cools as it rises', 'Rain falls on land'], visual: 'object', objectQuery: 'water cycle' },
      { title: 'Back to the sea', goal: 'Rivers carry the water home.', keyPoints: ['Rivers return it to the sea'], visual: 'none' },
    ],
  },
  beats: [
    {
      title: 'The sun lifts the water',
      lighting: 'classroom_day',
      objectId: 'water_cycle',
      slide: slide('The water cycle', ['The sun heats the ocean', 'Vapour rises', 'Clouds make rain']),
      lines: [
        line('The sun warms the ocean all day long, and the water rises into the air as vapour.', 'curious', 'point_equipment', 'equipment', { shot: 'lab_bench', equipment: [{ action: 'evaporate' }] }),
        line('High up it cools into clouds, and then it falls again as rain.', 'happy', 'demonstrate', 'equipment', { equipment: [{ action: 'precipitate' }] }),
      ],
    },
    { title: 'Clouds and rain', lighting: 'presentation', objectId: 'water_cycle', slide: slide('Clouds and rain', ['Air cools as it rises', 'Rain falls on land']), lines: [line('Cold air cannot hold as much vapour, so it turns back into drops.', 'curious', 'explain', 'equipment')] },
    { title: 'Back to the sea', lighting: 'presentation', slide: slide('Back to the sea', ['Rivers return it to the sea']), lines: [line('Rivers carry the rain home to the sea, and the cycle starts again.', 'happy', 'explain', 'student')] },
  ],
};

export const LESSONS = { rocket, heart, volcano, water };

/** The lesson a topic belongs to. */
export function lessonFor(topic) {
  const t = String(topic ?? '');
  return [water, rocket, heart, volcano].find((l) => l.match.test(t));
}

/** Wire answers for the routes the app calls during a lesson. */
export function answerFor(path, body) {
  const lesson = lessonFor(body?.topic ?? body?.outline?.title ?? body?.lessonTitle);
  if (path === '/api/lesson/outline') return lesson ? { outline: lesson.outline, meta: META } : undefined;
  if (path === '/api/lesson/beat') {
    const index = Number(body?.index ?? 0);
    return lesson?.beats[index] ? { index, direction: lesson.beats[index], image: null, meta: META } : undefined;
  }
  if (path === '/api/doubt') {
    const doubt = (lesson ?? rocket).doubt ?? rocket.doubt;
    return { direction: doubt, meta: META };
  }
  return undefined;
}
