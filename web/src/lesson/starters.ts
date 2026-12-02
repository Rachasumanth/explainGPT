import type { ChatAction, LightingMood } from '../lib/schema';

export const TEACHER_NAME = 'Ms. Nova';

export interface Starter {
  label: string;
}

// The five cards of the empty chat. The first three are plain chat, the last two start lessons.
export const STARTERS: readonly Starter[] = [
  { label: 'Dance & celebrate in 3D' },
  { label: 'Say hi & tell a fun joke' },
  { label: 'Zoom closeup & switch to cozy lights' },
  { label: 'Explain the water cycle' },
  { label: 'How does a microscope focus?' },
];

export interface LocalReply {
  text: string;
  action?: ChatAction;
  suggestions: string[];
}

const JOKES: readonly string[] = [
  'Why did the scarecrow win an award? Because he was outstanding in his field.',
  'What do you call a fake noodle? An impasta.',
  'Why can you never trust an atom? Because they make up everything.',
  'What did the ocean say to the beach? Nothing, it just waved.',
];

const SUGGEST_AFTER_DANCE = ['Say hi & tell a fun joke', 'Zoom closeup & switch to cozy lights', 'Explain the water cycle'];
const SUGGEST_AFTER_JOKE = ['Tell me another joke', 'Dance & celebrate in 3D', 'How does a microscope focus?'];
const SUGGEST_AFTER_CLOSEUP = ['Switch to bright lights', 'Dance & celebrate in 3D', 'Explain the water cycle'];

const has = (text: string, re: RegExp) => re.test(text.toLowerCase());

/**
 * Built-in answers for the starter cards, used only when /api/chat cannot be reached, so the cards always do something.
 * `n` picks the joke, so a repeated request tells a different one.
 */
export function localStarterReply(message: string, n = 0): LocalReply | undefined {
  const zoom = has(message, /\b(zoom|close[- ]?up|closer)\b/);
  const light = has(message, /\b(cozy|cosy|lights?|lighting|bright|dim|dark|dramatic|warm|cool)\b/);
  if (zoom || light) {
    const lighting: LightingMood | undefined = !light
      ? undefined
      : has(message, /\bbright\b/) ? 'bright' : has(message, /\b(dim|dark|dramatic)\b/) ? 'dramatic' : has(message, /\bcool\b/) ? 'cool' : 'cozy';
    const said = [zoom ? 'Coming in close' : '', lighting ? `switching the room to ${lighting} light` : ''].filter(Boolean).join(' and ');
    return {
      text: `${said.charAt(0).toUpperCase()}${said.slice(1)}. How is this?`,
      action: { ...(zoom ? { camera: 'face_closeup' as const } : {}), ...(lighting ? { lighting } : {}), emotion: 'warm_welcome', faceQuery: 'soft smile' },
      suggestions: SUGGEST_AFTER_CLOSEUP,
    };
  }
  if (has(message, /\b(danc\w*|celebrat\w*|boogie|party)\b/)) {
    return {
      text: 'Watch this! Three, two, one, here we go.',
      action: { bodyQuery: 'dance', faceQuery: 'big smile', emotion: 'enthusiastic', hold: true },
      suggestions: SUGGEST_AFTER_DANCE,
    };
  }
  if (has(message, /\b(joke|jokes|funny|laugh|hi|hello|hey|hiya|greetings)\b/)) {
    const joke = JOKES[Math.abs(Math.floor(n)) % JOKES.length]!;
    return {
      text: `Hi, I am ${TEACHER_NAME}. Here is one for you. ${joke}`,
      action: { bodyQuery: 'wave hello', faceQuery: 'laugh', emotion: 'happy' },
      suggestions: SUGGEST_AFTER_JOKE,
    };
  }
  return undefined;
}

/** Said when the chat route is down and the message is not one of the starters. */
export const CHAT_OFFLINE_REPLY: LocalReply = {
  text: 'I cannot reach my AI helpers right now, so I can only do a few things on my own. Try one of the starters, or ask me to explain a topic.',
  action: { emotion: 'empathetic' },
  suggestions: ['Dance & celebrate in 3D', 'Say hi & tell a fun joke', 'Explain the water cycle'],
};
