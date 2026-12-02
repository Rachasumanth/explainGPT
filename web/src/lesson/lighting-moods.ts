import type { LightingPreset } from '../lib/direction';
import type { LightingMood } from '../lib/schema';

// The chat route names a mood, the scene's rig knows presets. This is the only place the two vocabularies meet.
export const MOOD_PRESET: Record<LightingMood, LightingPreset> = {
  neutral: 'classroom_day',
  cozy: 'cozy_evening',
  bright: 'presentation',
  cool: 'lab_cool',
  dramatic: 'dramatic_reveal',
};
