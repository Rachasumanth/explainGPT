import { GESTURES } from './gestures.mjs';

// Which source clips become which teacher clips. `pack` is a key of SOURCES in retarget-anim.mjs, or 'authored'.
// t0/t1 cut a window out of the source clip, speed warps time, mirror swaps left and right, loop closes the end onto the start.
const sourced = [
  // idle
  { name: 'idle_relaxed', intent: 'idle', pack: 'ual1', src: 'Idle_Loop', loop: true, neutralLegs: true },
  { name: 'idle_relaxed_mirror', intent: 'idle', pack: 'ual1', src: 'Idle_Loop', loop: true, mirror: true, neutralLegs: true },
  { name: 'idle_a', intent: 'idle', pack: 'kaykit-general', src: 'Idle_A', loop: true },
  { name: 'idle_b', intent: 'idle', pack: 'kaykit-general', src: 'Idle_B', loop: true },
  { name: 'idle_b_mirror', intent: 'idle', pack: 'kaykit-general', src: 'Idle_B', loop: true, mirror: true },
  // open
  { name: 'open_wave', intent: 'open', pack: 'kaykit-sim', src: 'Waving' },
  { name: 'open_wave_left', intent: 'open', pack: 'kaykit-sim', src: 'Waving', mirror: true },
  { name: 'open_call', intent: 'open', pack: 'ual2', src: 'Idle_Rail_Call' },
  // emphasize
  { name: 'emphasize_interact', intent: 'emphasize', pack: 'ual1', src: 'Interact' },
  { name: 'emphasize_use_item', intent: 'emphasize', pack: 'kaykit-general', src: 'Use_Item' },
  // affirm
  { name: 'affirm_yes', intent: 'affirm', pack: 'ual2', src: 'Yes' },
  { name: 'affirm_cheer', intent: 'affirm', pack: 'kaykit-sim', src: 'Cheering' },
  // walk
  { name: 'walk_formal', intent: 'walk', pack: 'ual1', src: 'Walk_Formal_Loop', loop: true, swing: {}, measureSpeed: true },
  { name: 'walk_formal_slow', intent: 'walk', pack: 'ual1', src: 'Walk_Formal_Loop', loop: true, speed: 0.75, swing: {}, measureSpeed: true },
  { name: 'walk_casual', intent: 'walk', pack: 'ual1', src: 'Walk_Loop', loop: true, swing: {}, measureSpeed: true },
  { name: 'walk_a', intent: 'walk', pack: 'kaykit-move', src: 'Walking_A', loop: true },
  { name: 'walk_b', intent: 'walk', pack: 'kaykit-move', src: 'Walking_B', loop: true },
  { name: 'walk_c', intent: 'walk', pack: 'kaykit-move', src: 'Walking_C', loop: true, swing: {} },
  { name: 'walk_backwards', intent: 'walk', pack: 'kaykit-adv', src: 'Walking_Backwards', loop: true, swing: {} },
];

export const CLIPS = [...sourced, ...GESTURES];
