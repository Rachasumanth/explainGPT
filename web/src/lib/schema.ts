// The schema file imports only zod, so the web bundle can use it straight from the backend source.
export * from '../../../backend/src/lib/schema';

import type { EFFECT_IDS } from '../../../backend/src/lib/schema';

export type EffectId = (typeof EFFECT_IDS)[number];
