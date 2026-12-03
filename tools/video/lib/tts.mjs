// Narration from ElevenLabs. Every line is cached by the hash of what was asked for, so a rebuild costs no characters
// unless the text, the voice or the settings changed. The key is read from the environment or `.env.local` and is never
// printed, logged or written anywhere.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cacheDir, repoRoot } from './paths.mjs';

const API = 'https://api.elevenlabs.io';
export const MODEL = 'eleven_multilingual_v2';
export const VOICE_SETTINGS = { stability: 0.55, similarity_boost: 0.75, style: 0.15, use_speaker_boost: true };
// Warm, natural female voices from the premade list, in the order they are tried.
export const VOICE_PREFERENCE = ['Sarah', 'Alice', 'Matilda'];

export function readKey(env = process.env, file = join(repoRoot, '.env.local')) {
  if (env.ELEVENLABS_API_KEY) return env.ELEVENLABS_API_KEY.trim();
  if (!existsSync(file)) return undefined;
  const hit = readFileSync(file, 'utf8').match(/^ELEVENLABS_API_KEY=(.*)$/m);
  return hit?.[1]?.trim().replace(/^['"]|['"]$/g, '') || undefined;
}

/** Cache key of one narration line. */
export function narrationHash(text, voiceId, model = MODEL, settings = VOICE_SETTINGS) {
  return createHash('sha256').update(JSON.stringify({ text: text.trim(), voiceId, model, settings })).digest('hex').slice(0, 20);
}

export function pickVoice(voices, preference = VOICE_PREFERENCE) {
  for (const name of preference) {
    const hit = voices.find((v) => v.name.split(/\s+-\s+/)[0].trim().toLowerCase() === name.toLowerCase());
    if (hit) return { id: hit.voice_id, name: hit.name };
  }
  return undefined;
}

async function fail(res, what) {
  let detail = '';
  try {
    const j = await res.json();
    detail = j?.detail?.message ?? j?.detail?.status ?? '';
  } catch {
    // The status code is enough when the body is not JSON.
  }
  throw new Error(`ElevenLabs ${what} failed: HTTP ${res.status}${detail ? ` (${String(detail).slice(0, 120)})` : ''}`);
}

/** The voice used for the whole video. Chosen once and remembered, so a rebuild keeps the same voice. */
export async function chooseVoice(key, dir = cacheDir) {
  const file = join(dir, 'voice.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  const res = await fetch(`${API}/v1/voices`, { headers: { 'xi-api-key': key } });
  if (!res.ok) await fail(res, 'voice list');
  const picked = pickVoice((await res.json()).voices ?? []);
  if (!picked) throw new Error(`none of ${VOICE_PREFERENCE.join(', ')} is in the voice list`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(picked, null, 2));
  return picked;
}

/** Path of the mp3 for `text`, synthesised on first use. */
export async function narrate(text, voice, { key, dir = cacheDir } = {}) {
  const hash = narrationHash(text, voice.id);
  const file = join(dir, 'audio', `${hash}.mp3`);
  if (existsSync(file)) return { file, hash, cached: true };
  if (!key) throw new Error('ELEVENLABS_API_KEY is not set and the narration is not cached');
  const res = await fetch(`${API}/v1/text-to-speech/${voice.id}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({ text: text.trim(), model_id: MODEL, voice_settings: VOICE_SETTINGS }),
  });
  if (!res.ok) await fail(res, 'synthesis');
  mkdirSync(join(dir, 'audio'), { recursive: true });
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return { file, hash, cached: false };
}
