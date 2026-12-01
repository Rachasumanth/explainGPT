import type { EffectId } from '../../api';
import { bubbleRise, electronFlow, flameFlicker, highlightOutline, labelPop, lightRay, magnetFieldLines, rainStreaks, sparkArc, vaporPlume, waveRipple } from './fx';
import { glowPulse, growScale, liquidWave, rotateOrbit } from './motion';
import type { EffectDef } from './util';

export { resolveCtx } from './util';
export type { EffectCtx, EffectDef } from './util';

/**
 * Every id in the schema maps to one definition. `explode_parts` is the exception: it only flips the item's
 * explode target and lives in the manager, so it is not in this table.
 */
export const EFFECTS: Record<Exclude<EffectId, 'explode_parts'>, EffectDef> = {
  liquid_wave: liquidWave,
  vapor_plume: vaporPlume,
  rain_streaks: rainStreaks,
  flame_flicker: flameFlicker,
  spark_arc: sparkArc,
  glow_pulse: glowPulse,
  rotate_orbit: rotateOrbit,
  bubble_rise: bubbleRise,
  magnet_field_lines: magnetFieldLines,
  light_ray: lightRay,
  wave_ripple: waveRipple,
  electron_flow: electronFlow,
  grow_scale: growScale,
  highlight_outline: highlightOutline,
  label_pop: labelPop,
};
