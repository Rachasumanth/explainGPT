import { plate } from '../../recipes.mjs';
import { along } from '../../mech.mjs';
import { rng } from '../../kit.mjs';

// The life of a star as a table-top model, metres, 3.4 m long. Stars are shown in a row, a Sun-like star on the front track and a
// massive star on the back track. Sizes are not to scale with each other: a real nebula is millions of times wider than the star it
// makes, so every stage is drawn about a hand's width across so that all of them can be seen together.
export const meta = {
  grade: '9-12',
  description: 'The life cycle of a star on two tracks: a Sun-like star goes from nebula to protostar, main sequence, red giant, planetary nebula and white dwarf. A massive star goes through a supergiant and a supernova to a neutron star or black hole. A marker follows each track.',
};

const XS = [-1.4, -0.7, 0, 0.7, 1.4];
const ZF = 0.55;
const ZB = -0.55;
const Y = 0.3;
const glowMat = (b, c, e, a = 1, name = 'glow') => b.std(c, { emissive: e, alpha: a, rough: 0.6, double: a < 1, name });

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rnd = rng('stars');
  plate(b, root, 'base', 3.6, 1.9, 0.04, 'matte:#1c2236', { label: 'Display board', info: 'A dark board with a front track for a star like the Sun and a back track for a star much heavier. The mass at birth decides how a star lives and how it dies.' });
  const lab = b.part('labels', root, { label: 'Stage names', info: 'Names of the stages written on the board.', fixed: true });
  const t = (str, x, z, s = 0.07) => b.add(lab, G.text(str, { size: s, depth: 0.004, weight: s * 0.14 }), 'white', { p: [x, 0.045, z], r: [-Math.PI / 2, 0, 0] });
  const front = ['NEBULA', 'PROTOSTAR', 'MAIN SEQUENCE', 'RED GIANT', 'WHITE DWARF'];
  front.forEach((s, i) => t(s, XS[i], ZF + 0.38, 0.042));
  ['SUPERGIANT', 'SUPERNOVA', 'NEUTRON STAR / BLACK HOLE'].forEach((s, i) => t(s, [0.7, 1.05, 1.4][i], ZB - 0.38, 0.04));
  const track = b.part('tracks', root, { label: 'Tracks', info: 'Two lines of light on the board. The front one is the life of a star like the Sun, taking about 10 billion years. The back one is the life of a star more than 8 times as heavy, which lives only a few million years.', fixed: true });
  b.add(track, G.box(2.9, 0.004, 0.012), glowMat(b, '#8ab0ff', '#4a78d8', 1, 'track'), { p: [0, 0.042, ZF + 0.28] });
  b.add(track, G.box(0.9, 0.004, 0.012), glowMat(b, '#ff9a6a', '#d84a2a', 1, 'track2'), { p: [1.05, 0.042, ZB - 0.3] });
  const rod = (x, z, h) => b.add(track, G.cyl(0.008, 0.008, h, 6), 'steel', { p: [x, 0.04 + h / 2, z] });

  const neb = b.part('stage_nebula', root, { label: 'Nebula', info: 'A cloud of gas and dust, mostly hydrogen, light years across. Where part of it is a little denser, gravity pulls in more gas. Stars are born in clouds like the Orion Nebula.' });
  rod(XS[0], ZF, Y - 0.1);
  const cl = [];
  for (let i = 0; i < 9; i++) cl.push(G.blob(0.07 + rnd() * 0.05, { seed: i + 2, amp: 0.3, ws: 8, hs: 6 }).translate(XS[0] + (rnd() - 0.5) * 0.22, Y + (rnd() - 0.5) * 0.14, ZF + (rnd() - 0.5) * 0.2));
  b.add(neb, G.merge(cl), glowMat(b, '#c860a8', '#6a2a7a', 0.55, 'nebula'));
  b.add(neb, G.merge(cl.slice(0, 4).map((g) => g.clone().scale(0.6, 0.6, 0.6))), glowMat(b, '#6ab0ff', '#2a5aa8', 0.5, 'nebula_blue'));

  const pro = b.part('stage_protostar', root, { label: 'Protostar', info: 'A knot of gas that has collapsed under gravity and is heating up. It is not yet hot enough in the centre for fusion. It is hidden in a cloud and shines because it is hot from squeezing. A disc round it will make planets.' });
  rod(XS[1], ZF, Y - 0.06);
  b.add(pro, G.sphere(0.06, 16, 12), glowMat(b, '#ff9a4a', '#e0601a', 1, 'protostar'), { p: [XS[1], Y, ZF] });
  b.add(pro, G.profile([[0.08, -0.004], [0.2, -0.004], [0.2, 0.004], [0.08, 0.004]], { seg: 28 }), b.std('#c88a4a', { rough: 0.8, double: true, alpha: 0.8, name: 'disc' }), { p: [XS[1], Y, ZF] });
  for (const s of [-1, 1]) b.add(pro, G.cone(0.03, 0.2, 10), glowMat(b, '#aad0ff', '#6a9aff', 0.45, 'jet'), { p: [XS[1], Y + s * 0.15, ZF], r: [s > 0 ? 0 : Math.PI, 0, 0] });

  const ms = b.part('stage_main_sequence', root, { label: 'Main sequence star', info: 'A star that fuses hydrogen into helium in its core, in balance between gravity pulling in and the heat pushing out. The Sun is in the middle of this stage, which lasts about 10 billion years. Heavier stars burn faster and hotter.' });
  rod(XS[2], ZF, Y - 0.09);
  b.add(ms, G.sphere(0.09, 24, 16), glowMat(b, '#fff0a0', '#ffd24a', 1, 'sun'), { p: [XS[2], Y, ZF] });
  b.add(ms, G.sphere(0.12, 20, 12), glowMat(b, '#ffe080', '#ffc030', 0.2, 'corona'), { p: [XS[2], Y, ZF] });

  const rg = b.part('stage_red_giant', root, { label: 'Red giant', info: 'When the hydrogen in the core runs out, the core shrinks and heats, and the outer layers swell to 100 times their size and cool and redden. The Sun will do this in about 5 billion years and swallow Mercury and Venus. A shell of hydrogen burns round a helium core.' });
  rod(XS[3], ZF, Y - 0.2);
  b.add(rg, G.sphere(0.2, 24, 16), glowMat(b, '#e8503a', '#a82a1a', 0.5, 'envelope'), { p: [XS[3], Y, ZF] });
  b.add(rg, G.sphere(0.1, 20, 14), glowMat(b, '#ff9a4a', '#e0601a', 0.85, 'shell'), { p: [XS[3], Y, ZF] });
  b.add(rg, G.sphere(0.04, 14, 10), glowMat(b, '#ffffff', '#ffffff', 1, 'core'), { p: [XS[3], Y, ZF] });

  const wd = b.part('stage_white_dwarf', root, { label: 'Planetary nebula and white dwarf', info: 'The giant puffs off its outer layers into a glowing shell called a planetary nebula, which has nothing to do with planets. The core left behind, a white dwarf, is as heavy as the Sun but as small as the Earth. It has no fusion and cools over trillions of years.' });
  rod(XS[4], ZF, Y - 0.05);
  b.add(wd, G.torus(0.14, 0.03, 8, 32), glowMat(b, '#6ad8c8', '#2a9a8a', 0.5, 'shell'), { p: [XS[4], Y, ZF], r: [Math.PI / 2 - 0.5, 0, 0] });
  b.add(wd, G.torus(0.2, 0.02, 8, 32), glowMat(b, '#e86ab0', '#a82a78', 0.4, 'shell2'), { p: [XS[4], Y, ZF], r: [Math.PI / 2 - 0.5, 0, 0] });
  b.add(wd, G.sphere(0.025, 14, 10), glowMat(b, '#ffffff', '#cfe8ff', 1, 'dwarf'), { p: [XS[4], Y, ZF] });

  const sg = b.part('stage_supergiant', root, { label: 'Red supergiant', info: 'A star more than 8 times the Sun\'s mass swells to hundreds of Suns across and builds layers like an onion in its core: hydrogen, helium, carbon, oxygen, silicon and an iron core. Iron cannot give out energy by fusing, and that ends it.' });
  rod(0.7, ZB, Y - 0.22);
  b.add(sg, G.sphere(0.26, 24, 16), glowMat(b, '#e8603a', '#a82a1a', 0.4, 'supergiant'), { p: [0.7, Y, ZB] });
  [['#ff9a4a', 0.19], ['#ffd24a', 0.14], ['#ffffff', 0.09], ['#8ab0ff', 0.05], ['#a0a0a8', 0.025]].forEach(([c, r], i) => b.add(sg, G.sphere(r, 18, 12), glowMat(b, c, c, 0.9, `onion_${i}`), { p: [0.7, Y, ZB] }));

  const sn = b.part('stage_supernova', root, { label: 'Supernova', info: 'When the iron core can no longer hold up the star it collapses in less than a second and bounces back, blowing the rest of the star off in an explosion that outshines a whole galaxy for weeks. Most elements heavier than iron, such as gold, are made in these explosions or in colliding neutron stars.' });
  rod(1.05, ZB, Y - 0.05);
  b.add(sn, G.sphere(0.07, 16, 12), glowMat(b, '#ffffff', '#ffffff', 1, 'flash'), { p: [1.05, Y, ZB] });
  const spikes = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    const u = Math.cos(i * 1.9);
    const sr = Math.sqrt(1 - u * u);
    const tip = [Math.cos(a) * sr * 0.3, u * 0.3, Math.sin(a) * sr * 0.3];
    const t2 = along([0, 0, 0], tip);
    return G.at(G.cone(0.025, t2.len, 6), { p: t2.p, r: t2.r });
  });
  b.add(sn, G.merge(spikes), glowMat(b, '#ffb060', '#ff7a20', 0.8, 'blast'), { p: [1.05, Y, ZB] });
  b.add(sn, G.sphere(0.26, 18, 12), glowMat(b, '#ff7a3a', '#ff4a10', 0.2, 'shock'), { p: [1.05, Y, ZB] });

  const rm = b.part('stage_remnant', root, { label: 'Neutron star or black hole', info: 'What is left after the supernova. If the core is between 1.4 and about 3 Suns it becomes a neutron star: a ball about 20 kilometres across made of neutrons, so dense a teaspoon weighs a billion tonnes. A pulsar is a spinning neutron star whose beams sweep past us. A heavier core becomes a black hole.' });
  rod(1.4, ZB, Y - 0.06);
  b.add(rm, G.sphere(0.035, 14, 10), glowMat(b, '#cfe8ff', '#8ab0ff', 1, 'neutron'), { p: [1.4 - 0.1, Y, ZB] });
  for (const s of [-1, 1]) b.add(rm, G.cone(0.03, 0.22, 10), glowMat(b, '#aad0ff', '#6a9aff', 0.4, 'beam'), { p: [1.4 - 0.1 + s * 0.1, Y + s * 0.1, ZB], r: [0, 0, s > 0 ? -0.9 : Math.PI - 0.9] });
  b.add(rm, G.sphere(0.04, 14, 10), 'black', { p: [1.4 + 0.12, Y - 0.04, ZB] });
  b.add(rm, G.torus(0.08, 0.012, 8, 28), glowMat(b, '#ffb060', '#ff7a20', 1, 'ring'), { p: [1.4 + 0.12, Y - 0.04, ZB], r: [Math.PI / 2 - 0.3, 0, 0] });

  // Markers that follow each track
  const mk = b.moving('time_marker', root, { at: [XS[0], 0.62, ZF], label: 'Time marker', info: 'A small light that moves along a track to show the passing of time, from the cloud on the left to the end of the star on the right.' });
  b.add(mk.part, G.cone(0.04, 0.09, 8), glowMat(b, '#ffffff', '#ffffff', 1, 'marker'), { p: [XS[0], 0.62, ZF], r: [Math.PI, 0, 0] });
  b.clip('sun_path', [{ node: mk.pivot, move: XS.map((x, i) => [i * 1.6, [x - XS[0], 0, 0]]) }]);
  b.clip('massive_path', [{ node: mk.pivot, move: [[0, [0, 0, 0]], [1.5, [XS[1] - XS[0], 0, 0]], [3, [0.7 - XS[0], 0, ZB - ZF]], [4.5, [1.05 - XS[0], 0, ZB - ZF]], [6, [1.4 - XS[0], 0, ZB - ZF]]] }]);
}

const sun = ['part_stage_nebula', 'part_stage_protostar', 'part_stage_main_sequence', 'part_stage_red_giant', 'part_stage_white_dwarf'];
const big = ['part_stage_nebula', 'part_stage_protostar', 'part_stage_supergiant', 'part_stage_supernova', 'part_stage_remnant'];
export const actions = [
  { id: 'sun_path', label: 'Life of a Sun-like star', description: 'The marker travels along the front track from the nebula through protostar, main sequence and red giant to the white dwarf. Each stage glows as it passes.', parts: ['part_time_marker', ...sun], durationSec: 6.4, loop: false, reversible: true, effects: sun.map((p) => ({ id: 'glow_pulse', part: p })) },
  { id: 'massive_path', label: 'Life of a massive star', description: 'The marker starts in the nebula, then goes up the back track through supergiant and supernova to a neutron star or black hole.', parts: ['part_time_marker', ...big], durationSec: 6, loop: false, reversible: true, effects: big.map((p) => ({ id: 'glow_pulse', part: p })) },
  { id: 'blast', label: 'Supernova', description: 'The supernova flashes and its spikes of gas glow.', parts: ['part_stage_supernova'], durationSec: 1.5, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_stage_supernova' }] },
];
