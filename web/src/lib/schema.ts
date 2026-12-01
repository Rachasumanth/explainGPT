// One definition of the lesson and doubt shapes. The web app parses backend responses with
// the same schemas the backend uses to validate model output.
import type { EFFECT_IDS, EQUIPMENT_ACTIONS, FACINGS } from '../../../backend/src/lib/schema';

export * from '../../../backend/src/lib/schema';

// The backend only exports the value lists. The web code wants the unions.
export type EffectId = (typeof EFFECT_IDS)[number];
export type EquipmentActionName = (typeof EQUIPMENT_ACTIONS)[number];
export type Facing = (typeof FACINGS)[number];
