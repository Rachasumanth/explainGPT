// A directed lesson as the backend would return it, for tests and for headless runs while no live model is wanted.
// Everything goes through the contract schemas, so a fixture that drifts from the contract fails loudly.
import { BeatDirectionSchema, BoardImageSchema, OutlineSchema, type BeatDirection, type BoardImage, type Outline } from '../lib/direction';

export const WATER_OUTLINE: Outline = OutlineSchema.parse({
  title: 'The water cycle',
  summary: 'How water moves between the ocean, the air and the land.',
  beats: [
    { title: 'Water never leaves', goal: 'Show that the same water keeps moving around the planet.', keyPoints: ['Water is used again and again', 'The cycle has no start'], visual: 'none' },
    { title: 'The sun lifts the water', goal: 'Evaporation: heat turns liquid into vapour.', keyPoints: ['Sun heats the ocean', 'Vapour rises'], visual: 'object', objectQuery: 'water cycle' },
    { title: 'Clouds form', goal: 'Condensation turns vapour back into drops.', keyPoints: ['Air cools as it rises', 'Vapour condenses on dust'], visual: 'image', imageQuery: 'clouds' },
    { title: 'Rain and rivers', goal: 'Precipitation and collection close the loop.', keyPoints: ['Rain falls on land', 'Rivers return it to the sea'], visual: 'object', objectQuery: 'water cycle' },
    { title: 'Why it matters', goal: 'Tie the cycle to drinking water and weather.', keyPoints: ['Fresh water comes from rain', 'Weather is the cycle at work'], visual: 'none' },
  ],
});

const slide = (title: string, bullets: string[], extra: Record<string, unknown> = {}) => ({ layout: 'bullets', title, bullets, ...extra });

export const WATER_BEATS: BeatDirection[] = [
  {
    title: 'Water never leaves',
    lighting: 'warm_welcome',
    slide: slide('Water never leaves', ['The same water is used again and again', 'The cycle has no start and no end']),
    lines: [
      { text: 'Here is something strange: the water you drank today is very old.', emotion: 'curious', gesture: 'open_welcome', look: 'student', equipment: [] },
      { text: 'It has been rain, ocean, and cloud many times before it reached your glass.', emotion: 'amazed', gesture: 'explain', look: 'student', equipment: [] },
      { text: 'Let me show you how one drop travels around the world.', emotion: 'enthusiastic', gesture: 'point_board', look: 'board', highlight: 1, equipment: [] },
    ],
  },
  {
    title: 'The sun lifts the water',
    lighting: 'lab_cool',
    objectId: 'water_cycle-showcase',
    slide: slide('Evaporation', ['Sun heats the ocean', 'Liquid water turns into vapour', 'Vapour rises into the air'], { highlightIndex: 0 }),
    lines: [
      { text: 'Look at the ocean on the table. The sun warms the surface all day long.', emotion: 'focused', gesture: 'point_equipment', look: 'equipment', zone: 'table_center', equipment: [{ action: 'highlight', part: 'ocean' }] },
      { text: 'Warm water escapes into the air as invisible vapour, which we call evaporation.', emotion: 'curious', gesture: 'demonstrate', look: 'equipment', equipment: [{ action: 'highlight', part: 'evaporation' }] },
      { text: 'Watch how the vapour rises, carried by warm air.', emotion: 'amazed', gesture: 'explain', look: 'equipment', equipment: [{ action: 'explode' }] },
    ],
  },
  {
    title: 'Clouds form',
    lighting: 'presentation',
    slide: slide('Condensation', ['Air cools as it rises', 'Vapour condenses on dust'], { layout: 'image' }),
    image: { query: 'clouds', caption: 'Clouds are billions of tiny drops' },
    lines: [
      { text: 'High up, the air is cold, and the vapour turns back into tiny drops.', emotion: 'curious', gesture: 'explain', look: 'student', equipment: [] },
      { text: 'Billions of those drops together make a cloud like this one.', emotion: 'enthusiastic', gesture: 'point_board', look: 'board', equipment: [] },
    ],
  },
  {
    title: 'Rain and rivers',
    lighting: 'dramatic_reveal',
    objectId: 'water_cycle-showcase',
    slide: slide('Precipitation and collection', ['Rain falls on land', 'Rivers return it to the sea']),
    lines: [
      { text: 'When the drops get heavy, they fall as rain.', emotion: 'happy', gesture: 'demonstrate', look: 'equipment', equipment: [{ action: 'highlight', part: 'cloud_rain' }] },
      { text: 'The rain runs down the mountain into rivers, and the rivers carry it home to the sea.', emotion: 'focused', gesture: 'point_equipment', look: 'equipment', equipment: [{ action: 'highlight', part: 'river' }] },
    ],
  },
  {
    title: 'Why it matters',
    lighting: 'cozy_evening',
    slide: slide('Why it matters', ['Fresh water comes from rain', 'Weather is the cycle at work']),
    lines: [
      { text: 'Every glass of fresh water you drink comes from this loop.', emotion: 'warm_welcome', gesture: 'reassure', look: 'student', equipment: [] },
      { text: 'So the next time it rains, you are watching the cycle at work.', emotion: 'happy', gesture: 'open_welcome', look: 'student', equipment: [] },
    ],
  },
].map((b) => BeatDirectionSchema.parse(b));

export const CLOUD_IMAGE: BoardImage = BoardImageSchema.parse({
  url: 'https://images.unsplash.com/photo-fixture-clouds?w=1080',
  width: 1080,
  height: 720,
  alt: 'White clouds in a blue sky',
  author: 'Ada Lovelace',
  authorUrl: 'https://unsplash.com/@ada?utm_source=explaingpt&utm_medium=referral',
  sourceUrl: 'https://unsplash.com/photos/fixture-clouds?utm_source=explaingpt&utm_medium=referral',
  provider: 'unsplash',
});

export const FIXTURE_META = {
  provider: 'groq',
  model: 'fixture-model',
  latencyMs: 900,
  totalMs: 900,
  usage: { totalTokens: 700 },
  fallbackFrom: [],
  agents: [],
  usedRules: false,
};

/** The beat route answer for beat `index`, as the backend sends it. */
export function beatResponse(index: number) {
  return { index, direction: WATER_BEATS[index], image: index === 2 ? CLOUD_IMAGE : null, meta: FIXTURE_META };
}

export function outlineResponse() {
  return { outline: WATER_OUTLINE, meta: { ...FIXTURE_META, latencyMs: 600 } };
}
