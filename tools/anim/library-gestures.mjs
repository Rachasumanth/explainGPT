// Gestures written for the full clip library (tools/anim/library-map.mjs). Each entry is a function of the clip duration
// that returns an authored gesture spec in the format of gestures.mjs: arm directions in the character frame
// (out = away from the body on that arm's side, up, fwd = towards the class), applied on top of a retargeted base clip.
import { D, arm, both, hold } from './gestures.mjs';

const HANG = arm(D(0.05, -1, 0), D(0.05, -1, 0.05));
const osc = (t0, t1, n, a, b, extra = {}) => Array.from({ length: n * 2 + 1 }, (_, i) => ({ t: t0 + ((t1 - t0) * i) / (n * 2), ...(i % 2 ? b : a), ...extra }));
const ramp = (t) => ({ t });


const TAU = Math.PI * 2;
const unit = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); };
const dir3 = (a) => D(...unit(a));
// A gesture sampled at the output frame rate, for motion that has to stay smooth (circles, waves). Between hand-placed keys the
// author eases every segment to a stop, which would make a circle pulse.
const FPS = 30;
const dense = (T, at) => Array.from({ length: Math.round(T * FPS) + 1 }, (_, i) => ({ t: Math.min(T, i / FPS), ...at(Math.min(T, i / FPS)) }));
// Eases a dance gesture in and out so that the first and last frame are the plain dance base, which makes the clip loop.
const envelope = (t, T, rise, fall) => { const e = (x) => x * x * (3 - 2 * x); return Math.min(1, e(Math.min(1, t / rise)), e(Math.min(1, (T - t) / fall))); };
// Step-touch on the beat: the left foot lifts on the first half beat, the right foot on the second.
const stepLegs = (T, beat, lift) => dense(T, (t) => { const ph = ((t / beat) % 1 + 1) % 1; const l = Math.max(0, Math.sin(ph * TAU)); const r = Math.max(0, -Math.sin(ph * TAU)); return { L: { hip: lift * l, knee: lift * 1.4 * l }, R: { hip: lift * r, knee: lift * 1.4 * r } }; });

export const LIB_GESTURES = {
  // Hands joined behind the back, standing calmly.
  arms_behind: (T) => ({ keys: [ramp(0), ...hold(0.25 * T, T, both(arm(D(0.1, -0.95, -0.3), D(-0.8, -0.2, -0.55), { fingers: 'relaxed' })), { head: { pitch: 2 } })] }),
  // Right hand tugs at the hem of the top, then settles.
  adjust_clothes: (T) => ({ keys: [ramp(0), { t: 0.3 * T, R: arm(D(0.3, -0.85, 0.3), D(-0.45, -0.3, 0.8)) }, { t: 0.55 * T, R: arm(D(0.3, -0.85, 0.3), D(-0.35, -0.5, 0.8)) }, { t: 0.75 * T, R: arm(D(0.3, -0.85, 0.3), D(-0.45, -0.3, 0.8)) }, ramp(T)] }),
  // One forearm raised from the elbow, palm out, like a quiet hello.
  raise_arm_bent: (T) => ({ keys: [ramp(0), ...hold(0.35 * T, 0.75 * T, { R: arm(D(0.45, -0.75, 0.2), D(0.3, 0.9, 0.35), { roll: 0, fingers: 'flat' }) }, { head: { pitch: -3, roll: 4 } }), ramp(T)] }),
  // Both hands frame a small box in front of the chest.
  frame_small: (T) => ({ keys: [ramp(0), ...hold(0.25 * T, 0.8 * T, both(arm(D(0.3, -0.5, 0.75), D(0.0, 0.1, 1), { roll: 85, fingers: 'flat' })), { head: { pitch: 4 } }), ramp(T)] }),
  // Left hand draws an arc from low to high and across.
  trace_arc_left: (T) => ({ keys: [ramp(0), { t: 0.2 * T, L: arm(D(0.5, -0.5, 0.6), D(0.4, -0.1, 0.9), { fingers: 'point' }) }, { t: 0.5 * T, L: arm(D(0.45, -0.05, 0.85), D(0.3, 0.3, 0.9), { fingers: 'point' }), head: { yaw: 10 } }, { t: 0.8 * T, L: arm(D(0.1, 0.1, 0.9), D(-0.15, 0.2, 1), { fingers: 'point' }), head: { yaw: -4 } }, ramp(T)] }),
  // Both arms raised high and pumped, for a celebration.
  cheer: (T) => ({ keys: [ramp(0), ...osc(0.15 * T, 0.9 * T, 3, both(arm(D(0.55, 0.65, 0.2), D(0.45, 0.9, 0.25), { fingers: 'fist' })), both(arm(D(0.5, 0.45, 0.25), D(0.4, 0.75, 0.3), { fingers: 'fist' })), { head: { pitch: -8 } }), ramp(T)] }),
  // Hands meet in front of the chest, repeatedly.
  clap: (T) => { const n = Math.max(2, Math.round(T / 0.4)); const apart = both(arm(D(0.5, -0.5, 0.5), D(0.4, 0.3, 0.9), { roll: 85, fingers: 'flat' })); const together = both(arm(D(0.25, -0.5, 0.6), D(-0.05, 0.35, 1), { roll: 85, fingers: 'flat' })); return { keys: [ramp(0), ...osc(0.12 * T, 0.95 * T, n, apart, together, { head: { pitch: 3 } }), ramp(T)] }; },
  hands_on_hips: (T) => ({ keys: [ramp(0), ...hold(0.25 * T, T, both(arm(D(0.6, -0.8, -0.1), D(-0.55, -0.45, 0.1))), { head: { pitch: -2 } })] }),
  // Right hand shades the eyes while looking out at something.
  shade_eyes: (T) => ({ keys: [ramp(0), ...hold(0.3 * T, 0.85 * T, { R: arm(D(0.45, 0.0, 0.55), D(-0.3, 0.6, 0.7), { roll: 70, fingers: 'flat' }) }, { head: { yaw: -8, pitch: -3 } }), ramp(T)] }),
  // Looks over the right shoulder, body turning with the head.
  look_behind: (T) => ({ keys: [ramp(0), { t: 0.3 * T, head: { yaw: -65, pitch: 2 }, body: { yaw: -35 } }, { t: 0.75 * T, head: { yaw: -65, pitch: 2 }, body: { yaw: -35 } }, ramp(T)] }),
  // Quick glances left and right.
  look_around: (T) => ({ keys: [ramp(0), { t: 0.2 * T, head: { yaw: 45, pitch: -3 }, body: { yaw: 14 } }, { t: 0.45 * T, head: { yaw: 45, pitch: -3 }, body: { yaw: 14 } }, { t: 0.62 * T, head: { yaw: -50, pitch: 0 }, body: { yaw: -18 } }, { t: 0.85 * T, head: { yaw: -50, pitch: 0 }, body: { yaw: -18 } }, ramp(T)] }),
  // Startled: hands up in front, head turned to the right, weight back.
  startled: (T) => ({ keys: [ramp(0), { t: 0.2 * T, ...both(arm(D(0.45, -0.35, 0.55), D(0.35, 0.6, 0.65), { roll: 70, fingers: 'flat' })), head: { yaw: -35, pitch: -8 }, body: { yaw: -12 } }, { t: 0.8 * T, ...both(arm(D(0.45, -0.35, 0.55), D(0.35, 0.6, 0.65), { roll: 70, fingers: 'flat' })), head: { yaw: -35, pitch: -8 }, body: { yaw: -12 } }, ramp(T)], lean: -6 }),
  // Hands cupped at the mouth, head back, calling out.
  call_out: (T) => ({ keys: [ramp(0), ...hold(0.25 * T, 0.85 * T, both(arm(D(0.35, -0.6, 0.45), D(-0.2, 0.9, 0.45), { roll: 40, fingers: 'flat' })), { head: { pitch: -14 } }), ramp(T)] }),
  // Right fist raised and shaken.
  shake_fist: (T) => ({ keys: [ramp(0), ...osc(0.2 * T, 0.9 * T, 4, { R: arm(D(0.4, 0.05, 0.55), D(0.15, 0.85, 0.45), { fingers: 'fist' }) }, { R: arm(D(0.4, 0.0, 0.6), D(0.15, 0.55, 0.8), { fingers: 'fist' }) }, { head: { pitch: 6 } }), ramp(T)] }),
  // Both hands gesture hard, palms up, shoulders raised.
  angry_hands: (T) => ({ keys: [ramp(0), ...osc(0.1 * T, 0.95 * T, Math.max(3, Math.round(T / 1.2)), both(arm(D(0.6, -0.4, 0.55), D(0.5, 0.25, 0.85), { roll: 80, fingers: 'flat' })), both(arm(D(0.45, -0.55, 0.5), D(0.3, 0.0, 1), { roll: 70, fingers: 'flat' })), { shrug: 0.5, head: { pitch: 4 } }), ramp(T)] }),
  // Microphone in the right hand, left arm out to the crowd.
  sing: (T) => ({ keys: [ramp(0), ...hold(0.15 * T, T, { R: arm(D(0.25, -0.65, 0.4), D(-0.3, 0.85, 0.5), { fingers: 'fist' }), L: arm(D(0.75, -0.2, 0.4), D(0.8, 0.0, 0.4), { fingers: 'flat' }) }, { head: { pitch: -8, roll: 5 } })] }),
  // Phone held out in front, head tilted.
  selfie: (T) => ({ keys: [ramp(0), ...hold(0.3 * T, T, { R: arm(D(0.15, 0.25, 0.9), D(0.0, 0.4, 0.9), { fingers: 'fist' }) }, { head: { roll: 9, pitch: 2 } })] }),
  // Reach up to a panel and flip switches.
  switches_high: (T) => ({ keys: [ramp(0), ...osc(0.2 * T, 0.9 * T, 4, { R: arm(D(0.1, 0.7, 0.65), D(0.05, 0.95, 0.3), { fingers: 'point' }) }, { R: arm(D(0.15, 0.65, 0.7), D(0.1, 0.85, 0.5), { fingers: 'point' }) }, { head: { pitch: -12 } }), ramp(T)] }),
  switches_low: (T) => ({ keys: [ramp(0), ...osc(0.2 * T, 0.9 * T, 4, { R: arm(D(0.3, -0.3, 0.9), D(0.2, -0.55, 0.85), { fingers: 'point' }) }, { R: arm(D(0.3, -0.35, 0.85), D(0.2, -0.45, 0.9), { fingers: 'point' }) }, { head: { pitch: 14 } }), ramp(T)] }),
  // Presses a button with the right index finger.
  push_button: (T) => ({ keys: [ramp(0), { t: 0.3 * T, R: arm(D(0.2, -0.3, 0.9), D(0.1, 0.0, 1), { fingers: 'point' }) }, { t: 0.5 * T, R: arm(D(0.2, -0.25, 0.95), D(0.1, 0.0, 1), { fingers: 'point' }) }, { t: 0.7 * T, R: arm(D(0.2, -0.3, 0.9), D(0.1, 0.0, 1), { fingers: 'point' }) }, ramp(T)] }),
  // Reaches forward, grabs and pulls down.
  pull_lever: (T) => ({ keys: [ramp(0), { t: 0.15 * T, R: arm(D(0.3, 0.1, 0.9), D(0.2, 0.2, 1), { fingers: 'flat' }) }, { t: 0.3 * T, R: arm(D(0.3, 0.1, 0.9), D(0.2, 0.2, 1), { fingers: 'fist' }) }, { t: 0.65 * T, R: arm(D(0.3, -0.75, 0.35), D(0.2, -0.6, 0.8), { fingers: 'fist' }), lean: 0 }, { t: 0.8 * T, R: arm(D(0.3, -0.75, 0.35), D(0.2, -0.6, 0.8), { fingers: 'fist' }) }, ramp(T)], lean: 6 }),
  // Left hand holds the deck low, right hand flicks cards away.
  deal_cards: (T) => ({ keys: [ramp(0), ...osc(0.1 * T, 0.95 * T, Math.round(T / 1.5), { L: arm(D(0.15, -0.6, 0.65), D(-0.35, -0.25, 0.95), { roll: 70, fingers: 'flat' }), R: arm(D(0.3, -0.55, 0.6), D(-0.1, -0.25, 1), { roll: 70, fingers: 'flat' }) }, { L: arm(D(0.15, -0.6, 0.65), D(-0.35, -0.25, 0.95), { roll: 70, fingers: 'flat' }), R: arm(D(0.4, -0.5, 0.6), D(0.5, -0.1, 0.9), { roll: 60, fingers: 'flat' }) }, { head: { pitch: 18 } }), ramp(T)] }),
  // Tablet held flat in the left hand, right index finger tapping and swiping, head down.
  tablet: (T) => { const taps = Math.max(1, Math.round(T / 2.4)); const L = arm(D(0.3, -0.5, 0.65), D(-0.3, 0.05, 1), { roll: 80, fingers: 'flat' }); const lead = Math.min(1.5, 0.2 * T); const tail = Math.min(0.5, 0.05 * T); return { keys: [ramp(0), { t: lead / 3, L, head: { pitch: 20 } }, ...Array.from({ length: taps * 2 + 1 }, (_, i) => ({ t: lead + ((T - lead - 2 * tail) * i) / (taps * 2), L, head: { pitch: 20 + (i % 2) * 2 }, R: i % 2 ? arm(D(0.25, -0.5, 0.7), D(-0.45, 0.2, 1), { fingers: 'point' }) : arm(D(0.3, -0.5, 0.65), D(-0.4, 0.05, 1), { fingers: 'point' }) })), { t: T - tail, L, head: { pitch: 20 } }, ramp(T)] }; },
  // Both hands rubbed together in front of the body.
  scrub_hands: (T) => ({ keys: [ramp(0), ...osc(0.1 * T, 0.95 * T, Math.round(T / 0.45), { L: arm(D(0.2, -0.6, 0.5), D(-0.55, -0.2, 0.95), { roll: 80, fingers: 'flat' }), R: arm(D(0.2, -0.6, 0.55), D(-0.6, -0.1, 0.9), { roll: 80, fingers: 'flat' }) }, { L: arm(D(0.2, -0.6, 0.55), D(-0.6, -0.1, 0.9), { roll: 80, fingers: 'flat' }), R: arm(D(0.2, -0.6, 0.5), D(-0.55, -0.2, 0.95), { roll: 80, fingers: 'flat' }) }, { head: { pitch: 14 } }), ramp(T)] }),
  // Writes on a board at chest height with the right hand.
  write_board: (T) => ({ keys: [ramp(0), ...osc(0.1 * T, 0.95 * T, Math.max(2, Math.round(T / 0.35)), { R: arm(D(0.35, 0.05, 0.75), D(0.1, 0.4, 1), { fingers: 'point' }) }, { R: arm(D(0.35, 0.1, 0.75), D(0.0, 0.35, 1), { fingers: 'point' }) }, { head: { yaw: -10 } }), ramp(T)] }),
  // Right arm swings a torch in front of the body, side to side.
  wave_torch: (T) => ({ keys: [ramp(0), ...osc(0.12 * T, 0.9 * T, 3, { R: arm(D(0.1, -0.2, 0.95), D(-0.4, 0.5, 0.75), { fingers: 'fist' }) }, { R: arm(D(0.8, -0.1, 0.55), D(0.7, 0.6, 0.4), { fingers: 'fist' }) }), ramp(T)] }),
  // Right arm up on the glass or pole, looking up: hold while calm.
  prayer: (T) => ({ keys: [ramp(0), { t: 0.15 * T, ...both(arm(D(0.5, 0.35, 0.5), D(0.3, 0.95, 0.4), { roll: 70, fingers: 'flat' })), head: { pitch: -10 } }, { t: 0.5 * T, ...both(arm(D(0.3, -0.55, 0.55), D(-0.15, 0.55, 0.8), { roll: 85, fingers: 'flat' })), head: { pitch: 8 } }, { t: 0.95 * T, ...both(arm(D(0.3, -0.55, 0.55), D(-0.15, 0.55, 0.8), { roll: 85, fingers: 'flat' })), head: { pitch: 8 } }, ramp(T)] }),
  // Palms up and open, calm and balanced.
  calm_palms: (T) => ({ keys: [ramp(0), ...hold(0.25 * T, T, both(arm(D(0.5, -0.65, 0.4), D(0.6, -0.15, 0.7), { roll: 85, fingers: 'flat' })), { head: { pitch: 3 } })] }),
  // Arms forward and low, ready position before the start.
  ready_arms: (T) => ({ keys: [ramp(0), ...hold(0.2 * T, T, both(arm(D(0.3, -0.6, 0.6), D(0.25, -0.25, 0.95), { fingers: 'flat' })), { head: { pitch: 4 } })], lean: 6 }),
  // Arms held out wide to catch, hands open.
  catch_ready: (T) => ({ keys: [ramp(0), ...hold(0.2 * T, T, both(arm(D(0.8, -0.1, 0.55), D(0.7, 0.15, 0.75), { roll: 80, fingers: 'flat' })), { head: { pitch: 2 } })], lean: 8 }),
  arms_up_catch: (T) => ({ keys: [ramp(0), ...hold(0.25 * T, T, both(arm(D(0.55, 0.45, 0.6), D(0.4, 0.8, 0.5), { roll: 80, fingers: 'flat' })), { head: { pitch: -6 } })] }),
  // Both hands out to the sides, palms forward: wide open and a shake of the head ("no").
  open_no: (T) => ({ keys: [ramp(0), { t: 0.2 * T, ...both(arm(D(1, 0.0, 0.3), D(1, 0.15, 0.3), { roll: 80, fingers: 'flat' })), head: { yaw: 14 } }, { t: 0.4 * T, ...both(arm(D(1, 0.0, 0.3), D(1, 0.15, 0.3), { roll: 80, fingers: 'flat' })), head: { yaw: -14 } }, { t: 0.6 * T, ...both(arm(D(1, 0.0, 0.3), D(1, 0.15, 0.3), { roll: 80, fingers: 'flat' })), head: { yaw: 14 } }, { t: 0.85 * T, ...both(arm(D(0.9, -0.3, 0.4), D(0.9, -0.05, 0.5), { roll: 80, fingers: 'flat' })), head: { yaw: 0 } }, ramp(T)] }),
  // Hand held out toward the board, leaning in a little: pointing and presenting.
  present_board: (T) => ({ keys: [ramp(0), { t: 0.2 * T, R: arm(D(0.5, -0.4, 0.7), D(0.4, 0.05, 0.95), { roll: 80, fingers: 'flat' }), head: { yaw: -15 } }, { t: 0.45 * T, R: arm(D(0.75, -0.1, 0.55), D(0.8, 0.15, 0.55), { roll: 80, fingers: 'flat' }), head: { yaw: -22 } }, { t: 0.7 * T, L: arm(D(0.5, -0.45, 0.65), D(0.35, 0.1, 1), { roll: 80, fingers: 'flat' }), R: arm(D(0.5, -0.4, 0.7), D(0.4, 0.05, 0.95), { roll: 80, fingers: 'flat' }), head: { yaw: 0 } }, ramp(T)] }),
  // Arms spread slightly out and forward, as if gliding.
  glide: (T) => ({ keys: [ramp(0), ...hold(0.25 * T, T, both(arm(D(0.95, 0.15, 0.2), D(1, 0.25, 0.2), { roll: 80, fingers: 'flat' })), { head: { pitch: -6 } })], lean: 6 }),
  // Hands raised to guard the face.
  guard: (T) => ({ keys: [ramp(0), { t: 0.15 * T, ...both(arm(D(0.45, -0.3, 0.6), D(0.0, 0.85, 0.5), { fingers: 'fist' })), head: { pitch: 10 } }, { t: 0.8 * T, ...both(arm(D(0.45, -0.3, 0.6), D(0.0, 0.85, 0.5), { fingers: 'fist' })), head: { pitch: 10 } }, ramp(T)], lean: 8 }),
  // Left arm clutched across the body, head turned toward it.
  clutch_arm: (T) => ({ keys: [ramp(0), ...osc(0.15 * T, 0.8 * T, 3, { R: arm(D(0.3, -0.7, 0.4), D(-0.6, -0.1, 0.8), { fingers: 'fist' }), L: arm(D(0.4, -0.3, 0.7), D(0.5, 0.3, 0.8), { fingers: 'fist' }) }, { R: arm(D(0.3, -0.7, 0.4), D(-0.55, -0.2, 0.8), { fingers: 'fist' }), L: arm(D(0.35, -0.4, 0.7), D(0.4, 0.1, 0.9), { fingers: 'fist' }) }, { head: { yaw: -20, pitch: 12 }, shrug: 0.5 }), ramp(T)] }),
  // Head snaps back, hand flies to the face.
  recoil_face: (T) => ({ keys: [ramp(0), { t: 0.15 * T, head: { pitch: -16, yaw: 20 }, R: arm(D(0.3, -0.2, 0.7), D(-0.4, 0.8, 0.6), { fingers: 'flat' }) }, { t: 0.6 * T, head: { pitch: 6, yaw: 8 }, R: arm(D(0.3, -0.2, 0.7), D(-0.4, 0.8, 0.6), { fingers: 'flat' }) }, ramp(T)] }),
  // Hunched forward with the head ducked, as if the passenger of a rough ride.
  bumpy: (T) => ({ keys: [ramp(0), ...osc(0, T, Math.max(2, Math.round(T / 0.5)), { head: { roll: 7, pitch: 4 }, body: { yaw: 6 } }, { head: { roll: -7, pitch: -2 }, body: { yaw: -6 } }, { shrug: 0.4 })] }),
  // Shoulders shaking, head back: laughing.
  laugh: (T) => ({ keys: [ramp(0), ...Array.from({ length: Math.round(T / 0.28) + 1 }, (_, i) => ({ t: (T * i) / Math.round(T / 0.28), shrug: i % 2 ? 0.9 : 0.2, head: { pitch: -8 + (i % 2) * 5, roll: 3 }, ...(i === 0 || i === Math.round(T / 0.28) ? {} : both(arm(D(0.5, -0.65, 0.45), D(0.25, -0.2, 0.9), { roll: 70, fingers: 'flat', w: 0.7 }))) })), ramp(T)] }),
  // Standing happily: relaxed arms a little away from the body, gentle head tilt.
  happy_stand: (T) => ({ keys: [ramp(0), ...osc(0.1 * T, 0.95 * T, Math.max(2, Math.round(T / 2.5)), { head: { roll: 5, pitch: -3 }, ...both(arm(D(0.6, -0.55, 0.35), D(0.5, -0.05, 0.8), { roll: 70, fingers: 'flat', w: 0.85 })) }, { head: { roll: -4, pitch: -2 }, ...both(arm(D(0.45, -0.85, 0.2), D(0.3, -0.55, 0.7), { roll: 70, fingers: 'flat', w: 0.8 })) }), ramp(T)] }),
  // Counting three points with the right hand, one beat each.
  enumerate: (T) => ({ keys: [ramp(0), ...[0.18, 0.45, 0.72].flatMap((f, i) => [{ t: f * T, R: arm(D(0.45, -0.3 - i * 0.05, 0.7), D(0.3, 0.3 + i * 0.1, 0.95), { roll: 50, fingers: 'point' }), head: { pitch: 3 } }, { t: (f + 0.1) * T, R: arm(D(0.45, -0.5, 0.6), D(0.3, 0.05, 1), { roll: 50, fingers: 'flat' }) }]), ramp(T)] }),
  // Head nods while talking.
  // The right hand opens out to the side while talking, then the head nods twice.
  nods_talk: (T) => {
    const open = arm(D(0.35, -0.5, 0.55), D(0.2, 0.05, 1), { roll: 60, fingers: 'flat' });
    const out = arm(D(0.65, -0.3, 0.6), D(0.6, 0.25, 0.85), { roll: 70, fingers: 'flat' });
    return { keys: [ramp(0), { t: 0.15 * T, R: open }, { t: 0.32 * T, R: out }, { t: 0.5 * T, R: open }, { t: 0.55 * T }, ...[0.62, 0.8].flatMap((f) => [{ t: f * T, head: { pitch: 10 } }, { t: (f + 0.07) * T, head: { pitch: -1 } }]), ramp(T)] };
  },
  nods: (T) => ({ keys: [ramp(0), ...[0.15, 0.4, 0.65, 0.85].flatMap((f) => [{ t: f * T, head: { pitch: 10 } }, { t: (f + 0.06) * T, head: { pitch: -1 } }]), ramp(T)] }),
  // Slow arms circle in front of the body, as in tai chi.
  slow_circle: (T) => ({ keys: [ramp(0), ...Array.from({ length: 5 }, (_, i) => { const a = (i / 4) * Math.PI; return { t: (0.15 + 0.17 * i) * T, ...both(arm(D(0.35 + Math.sin(a) * 0.25, -0.55 + Math.sin(a) * 0.75, 0.7), D(0.3, -0.1 + Math.sin(a) * 0.6, 0.95), { roll: 70, fingers: 'flat' })) }; }), ramp(T)] }),
  // Right arm reaches forward with the hand open as if to pick something up (seated or crouched).
  reach_forward: (T) => ({ keys: [ramp(0), ...hold(0.3 * T, 0.8 * T, { R: arm(D(0.2, -0.1, 0.95), D(0.1, -0.05, 1), { fingers: 'flat' }) }, { head: { pitch: 8 } }), ramp(T)] }),
  // Right arm up and stretched, looking up.
  reach_up: (T) => ({ keys: [ramp(0), ...hold(0.3 * T, 0.85 * T, { R: arm(D(0.2, 0.95, 0.1), D(0.15, 1, 0.05), { fingers: 'flat' }) }, { head: { pitch: -18 } }), ramp(T)] }),
  // Both arms out and open, hands flat, focused.
  arms_open_low: (T) => ({ keys: [ramp(0), ...hold(0.2 * T, T, both(arm(D(0.9, -0.35, 0.3), D(1, -0.1, 0.3), { roll: 80, fingers: 'flat' })), { head: { pitch: 5 } })] }),
  // Door: reaches out, turns a handle and pulls.
  door: (T) => ({ keys: [ramp(0), { t: 0.2 * T, R: arm(D(0.25, -0.3, 0.9), D(0.15, -0.2, 1), { fingers: 'flat' }) }, { t: 0.4 * T, R: arm(D(0.25, -0.35, 0.9), D(0.15, -0.25, 1), { fingers: 'fist', roll: -30 }) }, { t: 0.55 * T, R: arm(D(0.25, -0.35, 0.9), D(0.15, -0.25, 1), { fingers: 'fist', roll: 30 }), head: { pitch: 5 } }, { t: 0.8 * T, R: arm(D(0.3, -0.6, 0.5), D(0.1, -0.2, 0.9), { fingers: 'fist' }) }, ramp(T)], lean: -4 }),
  // Hands held up and out in front, helping someone: palms up, leaning in.
  help_hand: (T) => ({ keys: [ramp(0), ...hold(0.2 * T, 0.85 * T, { R: arm(D(0.3, -0.35, 0.85), D(0.2, 0.0, 1), { roll: 80, fingers: 'flat' }), L: arm(D(0.4, -0.45, 0.8), D(0.3, -0.1, 1), { roll: 80, fingers: 'flat' }) }, { head: { pitch: 8 } }), ramp(T)], lean: 8 }),
  // Right arm swings forward in a throwing motion.
  throw_over: (T) => ({ keys: [ramp(0), { t: 0.3 * T, R: arm(D(0.5, 0.5, -0.5), D(0.3, 0.85, -0.3), { fingers: 'fist' }), body: { yaw: 14 } }, { t: 0.55 * T, R: arm(D(0.3, 0.3, 0.95), D(0.2, 0.2, 1), { fingers: 'flat' }), body: { yaw: -12 } }, { t: 0.8 * T, R: arm(D(0.3, -0.5, 0.8), D(0.2, -0.4, 0.9), { fingers: 'relaxed' }) }, ramp(T)] }),
  // Holds a stick or rod in both hands in front of the body.
  hold_rod: (T) => ({ keys: [ramp(0), ...hold(0.2 * T, T, both(arm(D(0.25, -0.7, 0.45), D(-0.15, -0.1, 1), { roll: 30, fingers: 'fist' })))] }),
  // Right hand to the chin, thinking (a held version of the think gesture).
  chin: (T) => ({ keys: [ramp(0), ...hold(0.25 * T, 0.85 * T, { R: arm(D(0.1, -0.6, 0.6), D(-0.35, 0.8, 0.5)) }, { head: { pitch: -8, roll: 7, yaw: -10 } }), ramp(T)] }),
  // Bow forward with the head, hands folded in front: used for the greeting variants.
  bow_small: (T) => ({ keys: [ramp(0), { t: 0.4 * T, ...both(arm(D(0.3, -0.6, 0.5), D(-0.2, -0.15, 1), { fingers: 'flat' })), head: { pitch: 20 } }, { t: 0.7 * T, ...both(arm(D(0.3, -0.6, 0.5), D(-0.2, -0.15, 1), { fingers: 'flat' })), head: { pitch: 20 } }, ramp(T)], lean: 10 }),
  // Standing, leaning slightly forward, nothing else.
  lean: (T) => ({ keys: [ramp(0), ramp(T)], lean: 9 }),
  // Hands on hips, one leg stretched out in front.
  hips_leg: (T) => ({ keys: [ramp(0), ...hold(0.2 * T, T, both(arm(D(0.6, -0.8, -0.1), D(-0.55, -0.45, 0.1))))], legs: [{ t: 0 }, { t: 0.3 * T, R: { hip: 45, knee: 0 } }, { t: 0.8 * T, R: { hip: 45, knee: 0 } }, { t: T }] }),
  // Lifts the right knee and slams the foot down.
  stomp: (T) => ({ keys: [ramp(0), { t: 0.3 * T, head: { pitch: 6 }, ...both(arm(D(0.4, -0.85, 0.2), D(0.2, -0.45, 0.75), { fingers: 'fist', w: 0.8 })) }, { t: 0.75 * T, head: { pitch: 8 }, ...both(arm(D(0.4, -0.85, 0.2), D(0.2, -0.45, 0.75), { fingers: 'fist', w: 0.8 })) }, ramp(T)], legs: [{ t: 0 }, { t: 0.4 * T, R: { hip: 65, knee: 75 } }, { t: 0.55 * T, R: { hip: 5, knee: 5 } }, { t: 0.62 * T, R: { hip: 0, knee: 0 } }, { t: T }] }),
  // Left arm straight out holding a bow, right hand drawn back by the cheek.
  draw_bow: (T) => ({ keys: [ramp(0), { t: 0.25 * T, L: arm(D(0.15, 0.1, 0.98), D(0.1, 0.1, 1), { fingers: 'fist' }), R: arm(D(0.5, 0.0, 0.85), D(0.2, 0.05, 0.95), { fingers: 'fist' }), body: { yaw: -14 } }, { t: 0.7 * T, L: arm(D(0.15, 0.1, 0.98), D(0.1, 0.1, 1), { fingers: 'fist' }), R: arm(D(0.95, 0.15, -0.1), D(0.4, 0.1, 0.1), { fingers: 'fist' }), body: { yaw: -14 }, head: { yaw: 12 } }, ramp(T)] }),
  // Left hand on the neck of an instrument, right hand strumming.
  guitar: (T) => ({ keys: [ramp(0), ...osc(0.1 * T, 0.95 * T, Math.round(T / 0.4), { L: arm(D(0.5, -0.35, 0.7), D(0.1, 0.1, 1), { fingers: 'fist' }), R: arm(D(0.3, -0.65, 0.4), D(-0.45, -0.4, 0.85), { fingers: 'flat' }) }, { L: arm(D(0.5, -0.35, 0.7), D(0.1, 0.1, 1), { fingers: 'fist' }), R: arm(D(0.3, -0.6, 0.35), D(-0.4, -0.6, 0.65), { fingers: 'flat' }) }, { head: { pitch: 12 } }), ramp(T)] }),
  // Dance: both arms raised and drawn in big circles in the plane of the body, once per beat, hips swinging and a small step on the beat.
  dance_circles: (T) => {
    const beat = 1;
    const circle = (t, phase, w) => { const a = (t / beat) * TAU + phase; return arm(dir3([0.6 + 0.55 * Math.cos(a), 0.3 + 0.7 * Math.sin(a), 0.3]), dir3([0.35 + 0.7 * Math.cos(a + 0.7), 0.55 + 0.75 * Math.sin(a + 0.7), 0.2]), { roll: 60, fingers: 'flat', w }); };
    return {
      keys: dense(T, (t) => { return { L: circle(t, 0.35, 1), R: circle(t, 0, 1), head: { roll: 7 * Math.sin((t / beat) * TAU), pitch: -4 }, hips: { roll: 7 * Math.sin((t / beat) * TAU), yaw: 8 * Math.sin((t / beat) * TAU) }, body: { yaw: -7 * Math.sin((t / beat) * TAU) } }; }),
      legs: stepLegs(T, beat, 14),
    };
  },
  // Dance: arms thrown up into a V, then waved overhead from side to side, hips swinging and a step on the beat.
  dance_wave: (T) => {
    const beat = 1;
    const up = (t, side, w) => {
      const sway = Math.sin((t / (2 * beat)) * TAU) * side; // both hands go to the same side of the room
      const flap = Math.sin((t / (beat / 2)) * TAU);
      return arm(dir3([0.5 + 0.4 * sway, 0.85, 0.12]), dir3([0.2 + 0.55 * sway + 0.3 * flap, 1.0, 0.1]), { roll: 20, fingers: 'flat', w });
    };
    return {
      keys: dense(T, (t) => { const w = envelope(t, T, 1.2, 1.2); return { L: up(t, -1, w), R: up(t, 1, w), head: { roll: 9 * Math.sin((t / (2 * beat)) * TAU), pitch: -10 * w }, hips: { roll: 7 * Math.sin((t / beat) * TAU), yaw: 8 * Math.sin((t / beat) * TAU) }, body: { yaw: -6 * Math.sin((t / (2 * beat)) * TAU) } }; }),
      legs: stepLegs(T, beat, 14),
    };
  },
};
