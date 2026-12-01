// Effect ids the web effects registry implements. The catalog may only reference these.
export const EFFECTS = [
  'liquid_wave', 'vapor_plume', 'rain_streaks', 'flame_flicker', 'spark_arc', 'glow_pulse', 'rotate_orbit', 'explode_parts',
  'bubble_rise', 'magnet_field_lines', 'light_ray', 'wave_ripple', 'electron_flow', 'grow_scale', 'highlight_outline', 'label_pop',
];

export const GRADE_BANDS = ['K-2', '3-5', '6-8', '9-12'];
export const CATEGORIES = ['labware', 'physics', 'electronics', 'optics', 'biology', 'earth_space', 'math', 'maps_charts', 'dioramas'];

const CATEGORY_DEFAULT_EFFECTS = {
  biology: ['grow_scale'],
  earth_space: ['rotate_orbit'],
  math: ['rotate_orbit'],
};

// Every item can be outlined and labelled. Multi-part items can be exploded.
export function deriveEffects(family, partNodes) {
  const set = new Set(['highlight_outline', 'label_pop', ...(CATEGORY_DEFAULT_EFFECTS[family.category] ?? []), ...(family.effects ?? [])]);
  const real = partNodes.filter((n) => n !== 'part_label');
  if (real.length >= 3) set.add('explode_parts');
  for (const e of set) if (!EFFECTS.includes(e)) throw new Error(`${family.id}: unknown effect ${e}`);
  return [...set].sort();
}
