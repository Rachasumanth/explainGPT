import { rod } from '../../mech.mjs';

// Upright piano, one unit is a centimetre, keys facing +Z. 150 cm wide, 62 cm deep, 120 cm high, 88 keys. One octave, C4 to
// C5, is built with moving keys and hammers; the other keys are fixed so the file stays small.
export const meta = {
  grade: '6-8',
  unit: 0.01,
  description: 'An upright piano with 88 keys, a lid, a removable front panel, felt hammers, a bundle of steel and copper strings on a cast iron frame, the wooden soundboard behind it, and three pedals. Play a scale and watch each key lift a hammer that strikes its string.',
};

const NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const KW = 2.3;
const X0 = -(52 * KW) / 2;
const keyX = (i) => X0 + (i + 0.5) * KW;
const KEYY = 73;
const HAM = [23, 24, 25, 26, 27, 28, 29, 30];
const NOTE = ['c4', 'd4', 'e4', 'f4', 'g4', 'a4', 'b4', 'c5'];
const HY = 76;
const HZ = -8;
const STRZ = -12.5;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const ebony = b.std('#14151a', { rough: 0.25, coat: 1, name: 'ebony' });

  const sides = b.part('case_sides', root, { label: 'Case sides', info: 'Two thick sides built of laminated wood, black polished like glass. They carry the pull of the strings, which together is about 18 tonnes, as much as a small truck.' });
  b.add(sides, G.merge([-1, 1].map((s) => G.rbox(4, 118, 60, 0.6).translate(s * 73, 59, 0))), ebony);
  b.add(sides, G.rbox(142, 10, 58, 0.6), ebony, { p: [0, 5, 0] });
  const back = b.part('back', root, { label: 'Back posts', info: 'Heavy wooden posts and a back panel stiffen the case so it does not bend under the strings\' pull. The cast iron frame is bolted to them.' });
  b.add(back, G.rbox(142, 108, 3, 0.4), b.std('#2a1e16', { rough: 0.7, name: 'back' }), { p: [0, 64, -29] });
  b.add(back, G.merge([-60, -20, 20, 60].map((x) => G.box(6, 108, 6).translate(x, 64, -24))), b.std('#6a4528', { rough: 0.7, name: 'post' }));
  const front = b.moving('front_panel', root, { at: [0, 60, 29], label: 'Front panel', info: 'A removable panel that hides the strings and hammers. It also keeps dust and fingers out of the works.' });
  b.add(front.part, G.rbox(142, 40, 2, 0.4), ebony, { p: [0, 98, 29] });
  b.add(front.part, G.rbox(142, 52, 2, 0.4), ebony, { p: [0, 36, 29] });
  const lid = b.moving('lid', root, { at: [0, 120, -29], label: 'Lid', info: 'The hinged top. Open it and sound spreads upward and out into the room.' });
  b.add(lid.part, G.rbox(150, 4, 62, 0.8), ebony, { p: [0, 120, 0] });
  const bed = b.part('keybed', root, { label: 'Keybed', info: 'A solid wooden shelf the keys sit on. The key pivots are here, and a felt strip under each key softens the thump.' });
  b.add(bed, G.rbox(142, 6, 38, 0.5), b.std('#2a1e16', { rough: 0.6, name: 'keybed' }), { p: [0, 67, 12] });
  b.add(bed, G.rbox(146, 3, 8, 0.4), ebony, { p: [0, 71.5, 28] });
  b.add(bed, G.rbox(142, 1.5, 4, 0.3), b.std('#9a2a2a', { rough: 1, name: 'felt' }), { p: [0, 73, 14.5] });

  const wk = b.part('keys', root, { label: 'White and black keys', info: 'Eighty-eight keys: 52 white and 36 black, spanning seven and a quarter octaves. Each key is a wooden lever pivoting like a see-saw. The black keys are the sharps and flats and come in groups of two and three, which helps you find your place.' });
  const whites = []; const blacks = [];
  for (let i = 0; i < 52; i++) {
    if (!HAM.includes(i)) whites.push(G.rbox(KW - 0.15, 1.9, 15, 0.2).translate(keyX(i), KEYY, 22.5));
    if (i < 51 && 'ACDFG'.includes(NAMES[i % 7]) && !(HAM.includes(i) || HAM.includes(i + 0))) blacks.push(G.rbox(1.35, 1.4, 9.6, 0.2).translate(keyX(i) + KW / 2, KEYY + 1.3, 19.5));
  }
  b.add(wk, G.merge(whites), b.std('#f2efe6', { rough: 0.3, coat: 0.6, name: 'ivory' }));
  b.add(wk, G.merge(blacks), b.std('#14151a', { rough: 0.3, coat: 0.7, name: 'black_key' }));

  const keyPv = []; const hamPv = [];
  HAM.forEach((i, k) => {
    const nm = NOTE[k];
    const kp = b.moving(`key_${nm}`, root, { at: [keyX(i), KEYY - 1, 15], label: `Key ${nm.toUpperCase()}`, info: `The ${nm.toUpperCase()} key. Pressing it lifts a hammer that hits a set of strings tuned to this note, and the key's felt damper lifts off the strings so they can ring.` });
    b.add(kp.part, G.rbox(KW - 0.15, 1.9, 15, 0.2), b.std('#f2efe6', { rough: 0.3, coat: 0.6, name: 'ivory' }), { p: [keyX(i), KEYY, 22.5] });
    if (i < 51 && 'ACDFG'.includes(NAMES[i % 7])) b.add(kp.part, G.rbox(1.35, 1.4, 9.6, 0.2), b.std('#14151a', { rough: 0.3, coat: 0.7, name: 'black_key' }), { p: [keyX(i) + KW / 2, KEYY + 1.3, 19.5] });
    keyPv.push(kp.pivot);
    const hp = b.moving(`hammer_${nm}`, root, { at: [keyX(i), HY, HZ], label: `Hammer ${nm.toUpperCase()}`, info: 'A wooden stick with a head of dense wool felt. It flies to the strings, strikes them, and falls back at once so it does not damp the sound. Hard felt gives a bright sound and soft felt a mellow one.' });
    b.add(hp.part, G.cyl(0.35, 0.35, 14, 6), 'wood', { p: [keyX(i), HY + 7, HZ] });
    b.add(hp.part, G.at(G.sphere(1.3, 10, 8), { p: [keyX(i), HY + 14.4, HZ], s: [0.8, 1.2, 1.4] }), b.std('#e8dfc8', { rough: 1, name: 'felt_head' }));
    hamPv.push(hp.pivot);
  });

  const sb = b.part('soundboard', root, { label: 'Soundboard', info: 'A large thin sheet of spruce at the very back. A strip called the bridge carries the strings\' shaking into it, and it moves a lot of air, making the sound loud. A string on its own is almost silent.' });
  b.add(sb, G.rbox(138, 98, 1.6, 0.3), b.std('#e0b878', { rough: 0.6, coat: 0.5, name: 'spruce' }), { p: [0, 70, -19] });
  const plate = b.part('iron_frame', root, { label: 'Iron frame', info: 'A cast iron plate that does the pulling: it resists the 18 tonnes of tension of all the strings, which a wooden case could not do alone. It is painted gold.' });
  b.add(plate, G.rbox(136, 90, 1.4, 0.3), b.std('#c9a24a', { metal: 0.7, rough: 0.5, name: 'plate' }), { p: [0, 70, -16] });
  b.add(plate, G.merge([-45, -15, 15, 45].map((x) => rod([x, 25, -15.4], [x, 115, -15.4], 0.9, 6))), b.std('#b08a30', { metal: 0.7, rough: 0.5, name: 'strut' }));
  b.add(plate, rod([-67, 112, -15.4], [67, 112, -15.4], 1.2, 8), b.std('#b08a30', { metal: 0.7, rough: 0.5, name: 'strut' }));
  const pins = b.part('tuning_pins', root, { label: 'Tuning pins', info: 'Steel pegs hammered into a thick plank at the top. Each string winds around one. A tuner turns them with a wrench to tighten or loosen the string, and a tight string has a higher note.' });
  b.add(pins, G.merge(Array.from({ length: 52 }, (_, i) => G.cyl(0.45, 0.45, 2, 6).rotateX(Math.PI / 2).translate(keyX(i) * 1.18, 108 + (i % 2) * 2, -12))), 'steel');
  const str = b.part('strings', root, { label: 'Strings', info: 'About 230 steel strings. Most notes have three strings tuned together, the lowest have one or two thick ones wound with copper wire. Long, thick, slack strings give low notes. Short, thin, tight ones give high notes.' });
  const lines = [];
  for (let i = 0; i < 52; i++) {
    const x = keyX(i) * 1.18;
    const top = 106;
    const bot = 32 + (i / 52) * 52;
    const bass = i < 12;
    lines.push(G.cyl(bass ? 0.32 : 0.14, bass ? 0.32 : 0.14, top - bot, 5).translate(x, (top + bot) / 2, STRZ));
  }
  b.add(str, G.merge(lines), b.std('#c9ccd0', { metal: 1, rough: 0.3, name: 'string' }));
  b.add(str, G.merge(Array.from({ length: 12 }, (_, i) => G.cyl(0.5, 0.5, 74 - i * 1.5, 6).translate(keyX(i) * 1.18, 64 + i * 0.7, STRZ - 0.3))), b.std('#b8734a', { metal: 1, rough: 0.35, name: 'copper_string' }));

  const ped = b.part('pedals', root, { label: 'Pedals', info: 'Three pedals worked by the feet. The right one is the sustain pedal: it lifts every damper so the notes keep ringing. The left one makes the music quieter, and the middle one is a practice pedal that mutes it.' });
  const pedPv = [];
  [-9, 0, 9].forEach((x, k) => {
    const pp = b.group(`pivot_pedal_${k}`, ped, { p: [x, 4, 14] });
    b.add(pp, G.rbox(5, 0.8, 14, 0.2), 'brass', { p: [0, 2.5, 8] });
    pedPv.push(pp);
  });
  b.add(ped, G.rbox(34, 3, 4, 0.5), b.std('#2a1e16', { rough: 0.6, name: 'lyre' }), { p: [0, 3, 16] });

  const o = [0, 0, 0];
  b.clip('play_scale', [
    ...keyPv.map((pv, k) => { const t = 0.3 + k * 0.5; return { node: pv, rotate: [[0, o], [t, o], [t + 0.12, [0.07, 0, 0]], [t + 0.4, [0.07, 0, 0]], [t + 0.52, o], [4.6, o]] }; }),
    ...hamPv.map((pv, k) => { const t = 0.3 + k * 0.5; return { node: pv, rotate: [[0, o], [t, o], [t + 0.12, [-0.36, 0, 0]], [t + 0.2, o], [4.6, o]] }; }),
  ]);
  b.clip('press_pedal', [{ node: pedPv[2], rotate: [[0, o], [0.4, [0.15, 0, 0]], [1.6, [0.15, 0, 0]], [2, o]] }]);
  b.clip('open_lid', [{ node: lid.pivot, rotate: [[0, o], [1.5, [-1.0, 0, 0]]] }]);
  b.clip('remove_front', [{ node: front.pivot, move: [[0, o], [1.5, [0, 0, 50]], [3, [0, 0, 50]]] }]);
}

const shell = ['part_case_sides', 'part_back', 'part_front_panel'];
export const actions = [
  { id: 'play_scale', label: 'Play a scale', description: 'The keys from middle C to the next C go down one after another. Each key throws its hammer against its strings and the hammer falls back.', parts: ['part_key_c4', 'part_key_d4', 'part_key_e4', 'part_key_f4', 'part_key_g4', 'part_key_a4', 'part_key_b4', 'part_key_c5', 'part_hammer_c4', 'part_hammer_g4', 'part_hammer_c5'], durationSec: 4.6, loop: true, reversible: true },
  { id: 'press_pedal', label: 'Press the sustain pedal', description: 'The right pedal goes down and lifts the dampers off all the strings, so every note rings on.', parts: ['part_pedals'], durationSec: 2, loop: false, reversible: true },
  { id: 'open_lid', label: 'Open the lid', description: 'The top lid swings up on its hinge.', parts: ['part_lid'], durationSec: 1.5, loop: false, reversible: true },
  { id: 'remove_front', label: 'Take off the front panel', description: 'The upper front panel comes away to show the hammers, the strings and the iron frame.', parts: ['part_front_panel'], durationSec: 3, loop: false, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the case sides, the back and the front panel to show the strings, the iron frame and the soundboard in section.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
