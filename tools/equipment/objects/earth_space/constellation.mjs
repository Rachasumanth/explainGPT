import { between, dist } from '../../bones.mjs';
import { axisRod } from '../../planets.mjs';

// Orion in 3D with the Earth at the origin. Directions are the real right ascension and declination of each star, distances
// are the real ones divided by 10 (at true size the numbers are too big for the renderer, see galaxy.mjs). The stars are drawn
// far too big to be seen, and the Earth marker too.
export const meta = {
  grade: '6-8',
  unit: 1e17,
  description: 'The constellation Orion placed in real 3D space, with the Earth at one end. Betelgeuse, Rigel, the belt and the rest are at very different distances and only look like a figure from here. Depths are drawn squeezed, sideways offsets stretched. Turn it side on, show the lines of sight and the stick figure.',
};

const STARS = [
  // id, name, RA hours, Dec degrees, distance in light years, radius, colour, text
  ['betelgeuse', 'Betelgeuse', 5.919, 7.41, 550, 0.55, '#ff8040', 'A red supergiant on the hunter\'s shoulder, about 550 light years away. It is so large that if it were put where the Sun is, it would reach past Mars, and it could explode as a supernova some time in the next 100,000 years.'],
  ['rigel', 'Rigel', 5.242, -8.2, 860, 0.5, '#7aa8ff', 'A blue supergiant on the hunter\'s foot, about 860 light years away and 120,000 times as bright as the Sun, which makes it the brightest star of Orion although it is farther than Betelgeuse.'],
  ['bellatrix', 'Bellatrix', 5.419, 6.35, 250, 0.3, '#8fb0f0', 'The other shoulder, a blue-white star only 250 light years away, the nearest star of the main figure.'],
  ['saiph', 'Saiph', 5.796, -9.67, 650, 0.3, '#8fb0f0', 'The star of the hunter\'s other knee, a blue supergiant about 650 light years away.'],
  ['meissa', 'Meissa', 5.586, 9.93, 1100, 0.28, '#8fb0f0', 'The star that marks the head of the hunter, a faint pair of very hot stars about 1,100 light years away.'],
];
const BELT = [['alnitak', 'Alnitak', 5.679, -1.94, 1260], ['alnilam', 'Alnilam', 5.604, -1.2, 2000], ['mintaka', 'Mintaka', 5.533, -0.3, 1200]];
const SWORD = [5.588, -5.39, 1344];
const POS = (ra, dec, ly) => {
  const a = (ra - 5.6) * 15 * Math.PI / 180;
  const d = dec * Math.PI / 180;
  const r = (ly / 100) * K * DEPTH;
  return [ANG * r * Math.cos(d) * Math.sin(a), ANG * r * Math.sin(d), r * Math.cos(d) * Math.cos(a)];
};
// 1 unit is 1e17 m, so a distance of 100 ly is 0.946 units; true distances (up to 2e19 m) overflow the shaders, hence the 1:10.
const K = 0.946;
const ANG = 3; // sideways and up-down offsets are stretched 3 times, so the figure is wide enough to read
const DEPTH = 0.45; // distances are squeezed to 1:22 so the figure is not lost in a very long model
const CY = 3.2 * K;
const ZC = 4.6 * K;

export async function build(b) {
  const { G } = b;
  // The model is centred over the stand, so the Earth end sits half the depth in front of the origin.
  const w = b.group('', b.root, { p: [0, 0, -ZC] });
  const st = b.part('stand', w, { label: 'Stand', info: 'A long rail that lies along the line of sight, with a post for the Earth at one end.', fixed: true });
  for (const x of [-1.2, 1.2]) b.add(st, G.cyl(0.05 * K, 0.05 * K, 9.6 * K, 8), b.std('#4a4f58', { rough: 0.6, name: 'rail' }), { p: [x * K, 0.05 * K, 4.8 * K], r: [Math.PI / 2, 0, 0] });
  b.add(st, G.cyl(0.05 * K, 0.05 * K, 2.4 * K, 8), b.std('#4a4f58', { rough: 0.6, name: 'rail' }), { p: [0, 0.1 * K, 0], r: [0, 0, Math.PI / 2] });
  b.add(st, G.cyl(0.05 * K, 0.06 * K, CY - 0.2 * K, 10), b.std('#4a4f58', { rough: 0.6, name: 'rail' }), { p: [0, 0.2 * K + (CY - 0.2 * K) / 2, 0] });

  const eye = b.part('earth_viewpoint', w, { label: 'Earth (where we look from)', info: 'The Earth, at the origin, drawn far too big, because it would be 10 million times smaller than a dot here. From here the stars look as if they were all stuck on one dome, but they are at very different distances.' });
  b.add(eye, G.sphere(0.28 * K, 24, 16), b.std('#3b73d1', { rough: 0.5, coat: 0.5, name: 'earth' }), { p: [0, CY, 0] });
  b.add(eye, G.sphere(0.29 * K, 24, 16), b.std('#58a858', { rough: 0.7, alpha: 0.6, name: 'land' }), { p: [0.05 * K, CY + 0.03 * K, 0.02 * K], s: [0.7, 0.8, 0.7] });

  const g = b.group('pivot_view', w, { p: [0, CY, ZC] });
  const rel = (p) => [p[0], p[1], p[2] - ZC];
  const stars = [];
  const star = (id, name, r, col, text, p, extra) => {
    const part = b.part(id, g, { label: `${name}${extra ? ' ' + extra : ''}`, info: text });
    b.add(part, G.sphere(r * K * 0.8, 20, 14), b.std(col, { emissive: col, rough: 0.5, name: `star_${id}` }), { p: rel(p) });
    b.add(part, G.sphere(r * 1.7 * K, 16, 10), b.std(col, { emissive: col, alpha: 0.18, rough: 1, double: true, name: `glow_${id}` }), { p: rel(p) });
    stars.push({ id, p });
    return part;
  };
  const posOf = {};
  for (const [id, name, ra, dec, ly, r, col, text] of STARS) { const p = POS(ra, dec, ly); posOf[id] = p; star(id, name, r, col, text, p, `(${ly} ly)`); }
  const belt = b.part('belt', g, { label: 'Orion\'s Belt', info: 'Three bright blue stars in a row: Alnitak, Alnilam and Mintaka. They look like equals, but Alnilam is 2,000 light years away and the other two about 1,250, so the "row" is a line of sight, not a group. All three are very hot young stars, thousands of times brighter than the Sun.' });
  for (const [id, name, ra, dec, ly] of BELT) { const p = POS(ra, dec, ly); posOf[id] = p; b.add(belt, G.sphere(0.2 * K, 20, 14), b.std('#8fb0f0', { emissive: '#5a80c8', rough: 0.5, name: 'star_belt' }), { p: rel(p) }); b.add(belt, G.sphere(0.4 * K, 16, 10), b.std('#b8d0ff', { emissive: '#b8d0ff', alpha: 0.16, rough: 1, double: true, name: 'glow_belt' }), { p: rel(p) }); }
  const sw = b.part('sword_nebula', g, { label: 'Orion Nebula (the sword)', info: 'The fuzzy patch under the belt, a cloud of gas 1,344 light years away where new stars are being born. It is the nearest big star nursery and can be seen without a telescope.' });
  const sp = POS(...SWORD);
  b.add(sw, G.blob(0.5 * K, { seed: 4, amp: 0.3, ws: 14, hs: 10 }), b.std('#e86a9a', { emissive: '#d03a70', alpha: 0.6, rough: 1, double: true, name: 'sword_glow' }), { p: rel(sp) });

  const lines = b.moving('figure_lines', g, { at: [0, 0, 0], label: 'Stick figure', info: 'The lines people draw to make a picture of the hunter: shoulders, belt, club, knees and feet. The picture exists only from our point of view. Seen from the side the lines are long and tangled, so the figure is not a real thing in space.' });
  const L = [['betelgeuse', 'bellatrix'], ['betelgeuse', 'meissa'], ['bellatrix', 'meissa'], ['betelgeuse', 'alnitak'], ['bellatrix', 'mintaka'], ['alnitak', 'alnilam'], ['alnilam', 'mintaka'], ['alnitak', 'saiph'], ['mintaka', 'rigel']];
  const segs = L.map(([a, c]) => { const A = rel(posOf[a]); const B = rel(posOf[c]); const len = dist(A, B); return between(G, G.cyl(0.07 * K, 0.07 * K, len, 6).translate(0, len / 2, 0), A, B); });
  b.add(lines.part, G.merge(segs), b.std('#f2cf2e', { emissive: '#c89a10', rough: 0.5, name: 'figure_line' }));

  const sight = b.moving('sight_lines', g, { at: [0, 0, 0], label: 'Lines of sight', info: 'A thin line from the Earth to each star, which is the path its light takes. All of them are 250 to 2,000 light years long, and the light we see tonight left the farthest ones about 2,000 years ago.' });
  const sl = Object.values(posOf).map((p) => { const A = [0, 0, -ZC]; const B = rel(p); const len = dist(A, B); return between(G, G.cyl(0.02 * K, 0.02 * K, len, 4).translate(0, len / 2, 0), A, B); });
  b.add(sight.part, G.merge(sl), b.std('#7a9ad0', { emissive: '#3a5a98', alpha: 0.6, rough: 0.6, name: 'sight_line' }));
  b.place(sight.pivot, { s: 0.001 });

  axisRod(b, g, 6 * K, 'A vertical rod through the middle of the constellation, which the model turns round, so you can look at the stars from the side.');
  b.clip('turn_view', [{ node: g, rotate: [[0, [0, 0, 0]], [3, [0, Math.PI / 2, 0]], [6, [0, Math.PI / 2, 0]], [9, [0, 0, 0]]] }]);
  b.clip('toggle_figure', [{ node: lines.pivot, scale: [[0, [1, 1, 1]], [0.8, [0.001, 0.001, 0.001]]] }]);
  b.clip('show_sight', [{ node: sight.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.8, [1, 1, 1]]] }]);
}

export const actions = [
  { id: 'turn_view', label: 'View from the side', description: 'Turns the whole constellation a quarter turn, holds it, and turns it back, to show that the stars lie at very different distances behind each other.', parts: ['part_betelgeuse', 'part_rigel', 'part_bellatrix', 'part_saiph', 'part_meissa', 'part_belt', 'part_sword_nebula', 'part_figure_lines'], durationSec: 9, loop: true, reversible: true },
  { id: 'toggle_figure', label: 'Hide the stick figure', description: 'Removes the lines of the hunter so only the stars are left. Play it backwards to draw them again.', parts: ['part_figure_lines'], durationSec: 0.8, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'show_sight', label: 'Show lines of sight', description: 'Draws a line from the Earth to each star, to show how far apart they are along our view.', parts: ['part_sight_lines'], durationSec: 0.8, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'twinkle', label: 'Betelgeuse glows', description: 'The red supergiant Betelgeuse swells and dims. It is a variable star, whose brightness changes by a factor of two over about 400 days.', parts: ['part_betelgeuse'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_betelgeuse' }] },
  { id: 'show_axis', label: 'Show axis', description: 'A rod through the middle of the constellation shows what the model turns on.', parts: ['part_axis'], durationSec: 0.8, loop: true, reversible: true, params: { clipLoop: false } },
];
