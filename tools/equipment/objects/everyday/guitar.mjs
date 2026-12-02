import * as THREE from 'three';
import { rod, cycle } from '../../mech.mjs';

// Steel-string acoustic guitar on a floor stand, one unit is a millimetre, strings facing +Z. 1.0 m long, 65 cm scale
// length, body 100 mm deep. The soundboard, sides and back make a hollow box; cut it open to see the braces inside.
export const meta = {
  grade: '6-8',
  unit: 0.001,
  description: 'An acoustic guitar with a hollow body, sound hole, bridge and saddle, six steel and wound strings over nineteen frets, a neck, a headstock with tuning pegs, and the braces glued inside the top. Strum it, tune it, and open the body up.',
};

const Y0 = 262;
const NUT = 765;
const SADDLE = 115;
const SCALE = 650;
const ZS = 59;
const BODY_PTS = [[0, 0], [28, 100], [95, 178], [170, 195], [228, 160], [275, 120], [320, 125], [385, 148], [440, 130], [482, 62], [492, 0]];

function outline() {
  const pts = [];
  for (const side of [1, -1]) {
    const hw = BODY_PTS.map(([y, w]) => new THREE.Vector2(side * w, y));
    const c = new THREE.SplineCurve(side > 0 ? hw : hw.slice().reverse()).getPoints(80);
    pts.push(...(side > 0 ? c : c));
  }
  // right side runs tail to neck, left side is reversed so the loop closes (neck to tail)
  const right = pts.slice(0, 81);
  const left = pts.slice(81);
  return [...right, ...left].filter((p, i, a) => i === 0 || p.distanceTo(a[i - 1]) > 0.5).map((p) => [p.x, p.y]);
}
const inset = (pts, k) => pts.map(([x, y]) => [x * k, 238 + (y - 238) * (k - 0.01)]);

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const wood = b.std('#d9a35a', { rough: 0.5, coat: 0.7, double: true, name: 'spruce' });
  const dark = b.std('#4a2a18', { rough: 0.5, coat: 0.5, name: 'rosewood' });
  const OUT = outline();
  const IN = inset(OUT, 0.965).reverse();

  const stand = b.part('stand', root, { label: 'Guitar stand', info: 'A folding steel stand with soft foam rests that hold the guitar by its tail and its neck, so it stands without leaning on a wall.', fixed: true });
  const sm = b.std('#2a2d33', { metal: 0.7, rough: 0.45, name: 'stand' });
  const foam = b.std('#3a3d42', { rough: 0.95, name: 'foam' });
  for (const [x, z] of [[-230, 60], [230, 60], [0, -330]]) b.add(stand, rod([0, 40, -85], [x, 8, z], 9, 8), sm);
  b.add(stand, G.cyl(10, 10, 860, 10), sm, { p: [0, 450, -85] });
  b.add(stand, rod([0, 215, -85], [0, 215, 5], 8, 8), sm);
  b.add(stand, G.rbox(150, 40, 80, 8), foam, { p: [0, 238, 5] });
  b.add(stand, rod([0, 880, -85], [-34, 880, 14], 7, 8), sm);
  b.add(stand, rod([0, 880, -85], [34, 880, 14], 7, 8), sm);
  b.add(stand, G.merge([-1, 1].map((s) => G.rcyl(11, 50, 3, 12).translate(s * 34, 880, 14))), foam);

  const gt = b.group('pivot_guitar', root, { p: [0, Y0, 0] });
  const top = b.part('soundboard', gt, { label: 'Soundboard', info: 'The thin spruce top, only about 3 millimetres thick. When the strings shake the bridge, the whole top moves like a loudspeaker cone and pushes air in and out of the box. It does most of the work of making the sound loud.' });
  const hole = Array.from({ length: 32 }, (_, i) => [Math.cos(-(i / 32) * Math.PI * 2) * 47, 265 + Math.sin(-(i / 32) * Math.PI * 2) * 47]);
  b.add(top, G.extrudeB(OUT, 4, { bevel: 0.4, holes: [hole] }), wood, { p: [0, 0, 48] });
  b.add(top, G.profile([[47, 0], [54, 0.5], [54, 1.5], [47, 1.8]], { seg: 40 }).rotateX(Math.PI / 2), b.std('#2a1a10', { rough: 0.5, double: true, name: 'rosette' }), { p: [0, 265, 50.2] });
  const sides = b.part('sides', gt, { label: 'Sides', info: 'Thin strips of wood bent over heat into the figure-of-eight shape. The narrow waist makes room for the playing arm, and the deep box gives the low notes room to ring.' });
  b.add(sides, G.extrudeB(OUT, 96, { bevel: 0.3, holes: [IN.map(([x, y]) => [x, y])] }), b.std('#7a4a2a', { rough: 0.55, coat: 0.6, double: true, name: 'sides' }), { p: [0, 0, 0] });
  const back = b.part('back', gt, { label: 'Back', info: 'A second thin plate that closes the box. It reflects sound back toward the top and stiffens the whole body.' });
  b.add(back, G.extrudeB(OUT, 4, { bevel: 0.4 }), b.std('#7a4a2a', { rough: 0.55, coat: 0.6, double: true, name: 'back' }), { p: [0, 0, -48] });
  const br = b.part('bracing', gt, { label: 'Bracing', info: 'Thin spruce bars glued under the top in an X shape. They keep the thin top from collapsing under about 70 kilograms of pull from the strings, and they decide how it vibrates, which gives each guitar its tone.' });
  const bars = [rod([-105, 118, 45.5], [105, 258, 45.5], 4, 6), rod([105, 118, 45.5], [-105, 258, 45.5], 4, 6), rod([-130, 110, 45.5], [130, 110, 45.5], 4, 6), rod([-70, 330, 45.5], [70, 330, 45.5], 4, 6), rod([-70, 188, 45.5], [-95, 70, 45.5], 3, 6), rod([70, 188, 45.5], [95, 70, 45.5], 3, 6)];
  b.add(br, G.merge(bars), b.std('#e8c88a', { rough: 0.6, name: 'brace' }));

  const neck = b.part('neck', gt, { label: 'Neck', info: 'A solid piece of mahogany, with a steel rod inside to stop the strings bending it. Its rounded back fits the hand. The neck joins the body at the 14th fret.' });
  b.add(neck, G.merge([G.box(48, NUT - 440, 22).translate(0, (NUT + 440) / 2, 36)]), b.std('#8a5a38', { rough: 0.5, coat: 0.4, name: 'mahogany' }));
  const fb = b.part('fretboard', gt, { label: 'Fretboard and frets', info: 'A dark strip of rosewood glued on top of the neck. Metal wires called frets are set into it. Pressing a string against the fret behind a wire shortens the string, and a shorter string plays a higher note. Each fret is one semitone, the gap between two neighbouring piano keys.' });
  b.add(fb, G.rbox(54, NUT - 335, 6, 1), dark, { p: [0, (NUT + 335) / 2, 50] });
  const frets = [];
  for (let n = 1; n <= 19; n++) { const y = NUT - SCALE * (1 - Math.pow(2, -n / 12)); const w = 43 + (NUT - y) * 0.035; frets.push(G.box(w, 1.8, 1.4).translate(0, y, 53.4)); }
  b.add(fb, G.merge(frets), 'chrome');
  b.add(fb, G.merge([3, 5, 7, 9, 12, 15, 17].map((n) => { const y = NUT - SCALE * (1 - Math.pow(2, -n / 12)) + (n === 1 ? 0 : 0) + 0; const y2 = NUT - SCALE * (1 - Math.pow(2, -(n - 0.5) / 12)); return G.cyl(1.8, 1.8, 0.6, 10).rotateX(Math.PI / 2).translate(n === 12 ? -8 : 0, y2, 53.2); })), 'white');
  const nut = b.part('nut', gt, { label: 'Nut', info: 'A small bone bar with six slots at the top of the fretboard. It sets the height and spacing of the strings at their top end.' });
  b.add(nut, G.rbox(50, 5, 5, 1), 'white', { p: [0, NUT + 2, 55] });

  const head = b.part('headstock', gt, { label: 'Headstock', info: 'The wide end of the neck that holds the tuning pegs. The strings run over the nut and wind onto the pegs here.' });
  b.add(head, G.rbox(72, 160, 14, 3), b.std('#3a2214', { rough: 0.4, coat: 0.6, name: 'head' }), { p: [0, NUT + 82, 38] });
  const pegs = b.part('tuning_pegs', gt, { label: 'Tuning pegs', info: 'Each peg turns a small worm gear that winds a string up or lets it out. Tightening a string raises its note, and loosening it lowers it. Gears let you turn them in very small steps.' });
  const pivots = [];
  const posts = [];
  [[-1, 0], [-1, 1], [-1, 2], [1, 0], [1, 1], [1, 2]].forEach(([s, i], k) => {
    const y = NUT + 40 + i * 45;
    const pv = b.group(`pivot_peg_${k}`, pegs, { p: [s * 46, y, 38] });
    b.add(pv, G.cyl(2.2, 2.2, 22, 8).rotateZ(Math.PI / 2).translate(-s * 12, 0, 0), 'chrome');
    b.add(pv, G.rbox(14, 20, 6, 2), 'chrome', { p: [s * 12, 0, 0] });
    b.add(pv, G.cyl(2, 2, 22, 8).rotateZ(Math.PI / 2).translate(0, 0, 0), 'steel');
    pivots.push(pv);
    b.add(pegs, G.cyl(3.4, 3.4, 26, 10).rotateX(Math.PI / 2), 'chrome', { p: [s * 24, y, 40] });
    posts.push([s * 24, y]);
  });
  const bridge = b.part('bridge', gt, { label: 'Bridge', info: 'A rosewood block glued to the soundboard. The strings are pinned to it, and it passes their shaking straight into the top.' });
  b.add(bridge, G.rbox(168, 34, 12, 3), dark, { p: [0, SADDLE - 10, 54] });
  b.add(bridge, G.rbox(150, 3.5, 6, 1), 'white', { p: [0, SADDLE, 61.6] });
  b.add(bridge, G.merge(Array.from({ length: 6 }, (_, i) => G.cyl(2, 2, 6, 8).rotateX(Math.PI / 2).translate(-27.5 + i * 11, SADDLE - 20, 60.5))), 'white');

  const strings = b.part('strings', gt, { label: 'Strings', info: 'Six strings, from the thickest wound bass string to the thin plain treble. Plucking a string makes it vibrate, and a thicker, longer or slacker string vibrates more slowly and plays a lower note. The open strings are E, A, D, G, B, E.' });
  const sp = [];
  const R = [1.1, 0.95, 0.8, 0.55, 0.4, 0.3];
  for (let i = 0; i < 6; i++) {
    const xs = -27.5 + i * 11;
    const post = posts[i < 3 ? 2 - i : i];
    const xp = post[0] * 0.9;
    const pv = b.group(`pivot_string_${i}`, strings, { p: [0, 0, 0] });
    b.add(pv, rod([xs, SADDLE, ZS], [xp, post[1], 54], R[i], 6), b.std(i < 3 ? '#b8892a' : '#d4d7db', { metal: 1, rough: i < 3 ? 0.5 : 0.25, name: i < 3 ? 'wound' : 'plain' }));
    sp.push(pv);
  }

  const T = 2;
  const sway = (k) => ({ node: sp[k], move: cycle(T, 12 * (3 + k), (a) => [0, 0, 2.6 * Math.sin(a)], 3 + k) });
  b.clip('strum', sp.map((_, k) => sway(k)));
  b.clip('tune', pivots.map((pv, k) => ({ node: pv, rotate: cycle(3, 24, (a) => [(k < 3 ? 1 : -1) * a, 0, 0], 2) })));
}

const shell = ['part_soundboard', 'part_sides', 'part_back', 'part_bracing'];
export const actions = [
  { id: 'strum', label: 'Strum the strings', description: 'The six strings vibrate, shown in slow motion. The thick strings shake slowly, the thin ones faster, and the bridge passes the shaking on to the top of the body.', parts: ['part_strings', 'part_bridge'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'wave_ripple', part: 'part_soundboard' }] },
  { id: 'tune', label: 'Turn the tuning pegs', description: 'The peg buttons turn, winding the strings tighter or looser.', parts: ['part_tuning_pegs'], durationSec: 3, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the top, sides and back open to show the hollow box and the braces under the soundboard.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
