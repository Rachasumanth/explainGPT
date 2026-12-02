import { grid } from '../../shapes.mjs';
import { noise3 } from '../../kit.mjs';
import { rod } from '../../mech.mjs';

// A stellar black hole of 10 solar masses feeding on a companion star, one unit is a kilometre. The event horizon has a 30 km
// radius, the photon ring sits at 45 km, and the accretion disc reaches out to 600 km. The companion star is
// placed 1,800 km away so it fits in the model, in reality it would be millions of kilometres off. The funnel under the
// black hole is a picture of curved space, it is not a real thing you could touch.
export const meta = {
  grade: '9-12',
  unit: 1000,
  description: 'A stellar black hole drawn as a model: the black event horizon, the glowing photon ring, a hot accretion disc, twin jets, a companion star feeding it with a stream of gas, and a funnel that stands for curved space. Cut the horizon open to see the singularity.',
};

const nz = noise3(9);
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
const CY = 520;
const STAR = [-1750, CY + 20, 520];

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const stand = b.part('stand', root, { label: 'Display stand', info: 'A base and rods that hold the model up. A real black hole has no stand: it floats in space.', fixed: true });
  b.add(stand, G.cyl(700, 760, 40, 36), 'iron', { p: [0, 20, 0] });
  b.add(stand, G.cyl(40, 40, CY - 330, 10), 'steel', { p: [0, 40 + (CY - 370) / 2, 0] });

  const fun = b.part('spacetime_funnel', root, { label: 'Curved space', info: 'Space is often drawn as a rubber sheet that a heavy object dents. Near a black hole the dent becomes so steep that nothing inside a certain distance can climb out, not even light. This is a picture, real space has three dimensions and it is the shape of the distances, not a surface.' });
  const dip = (r) => CY - 40 - 230 * Math.pow(80 / r, 0.9);
  const funnel = G.profile(Array.from({ length: 24 }, (_, i) => [80 + i * 36, dip(80 + i * 36)]), { seg: 36 });
  b.add(fun, funnel, b.std('#4a78d8', { alpha: 0.22, rough: 0.6, double: true, name: 'funnel' }));
  const rings = [];
  for (const r of [120, 200, 300, 420, 560, 700]) rings.push(G.at(G.torus(r, 3, 4, 48), { p: [0, dip(r), 0], r: [Math.PI / 2, 0, 0] }));
  b.add(fun, G.merge(rings), b.std('#8ab0ff', { emissive: '#4a78d8', rough: 0.6, name: 'grid_line' }));

  const hz = b.part('event_horizon', root, { label: 'Event horizon', info: 'The surface of no return. A black hole of 10 Suns has a horizon about 30 kilometres in radius. Anything that crosses it, even light, can only go inwards. It is a boundary in space and not a solid surface.' });
  b.add(hz, G.sphere(30, 28, 20), b.std('#000000', { rough: 1, double: true, alpha: 0.96, name: 'horizon' }), { p: [0, CY, 0] });
  const sg = b.part('singularity', root, { label: 'Singularity', info: 'At the centre, general relativity says all the mass is squeezed into a point of infinite density. We do not know what really happens there, since the theory stops working and a theory of gravity at the smallest scales is needed.' });
  b.add(sg, G.sphere(6, 10, 8), b.std('#ffffff', { emissive: '#ffffff', rough: 0.5, name: 'singularity' }), { p: [0, CY, 0] });

  const pr = b.part('photon_ring', root, { label: 'Photon ring', info: 'At 1.5 times the horizon radius light can orbit the black hole. Photons that go round once or more make a thin bright ring, and we see the same ring when we image a black hole, as the Event Horizon Telescope did in 2019.' });
  b.add(pr, G.torus(48, 3, 8, 48), b.std('#fff0c0', { emissive: '#ffd890', rough: 0.5, name: 'photon_ring' }), { p: [0, CY, 0], r: [Math.PI / 2 + 0.3, 0, 0] });

  const dp = b.group('pivot_disc', root, { p: [0, CY, 0] });
  const disc = b.part('accretion_disc', dp, { label: 'Accretion disc', info: 'Gas from the companion star piles up in a flat disc as it circles the black hole. Friction between the layers heats the inner part to millions of degrees, so it glows in X-rays. The inner edge, about 90 kilometres out, is the last stable orbit. Inside it gas falls straight in.' });
  const ring = grid(96, 40, (u, v) => { const a = u * Math.PI * 2; const r = 90 + (v * v) * 510; return [Math.cos(a) * r, 0, Math.sin(a) * r]; });
  G.paint(ring, (x, y, z) => {
    const r = Math.hypot(x, z);
    const t = smooth(90, 600, r);
    const a = Math.atan2(z, x);
    const streak = 0.5 + 0.5 * nz(a * 3, r * 0.01, 0);
    const base = mix(mix([1, 0.98, 0.9], [1, 0.6, 0.2], smooth(0, 0.35, t)), [0.55, 0.12, 0.08], smooth(0.3, 1, t));
    return base.map((c) => c * (0.7 + 0.3 * streak));
  });
  b.add(disc, ring, b.std('#ffffff', { rough: 0.7, double: true, emissive: '#ff8a30', name: 'disc' }));
  b.add(disc, G.torus(95, 14, 8, 48), b.std('#fff6d8', { emissive: '#fff0c0', rough: 0.6, name: 'inner_edge' }), { r: [Math.PI / 2, 0, 0] });

  const jets = b.moving('jets', root, { at: [0, CY, 0], label: 'Twin jets', info: 'Two narrow beams of particles shot out along the spin axis at nearly the speed of light, driven by magnetic fields twisted by the spinning hole and disc. The beams can be thousands of light years long.' });
  for (const s of [-1, 1]) b.add(jets.part, G.at(G.cone(60, 600, 20), { r: [s > 0 ? 0 : Math.PI, 0, 0] }), b.std('#7ad0ff', { emissive: '#4ab0ff', alpha: 0.35, rough: 0.6, double: true, name: 'jet' }), { p: [0, CY + s * 330, 0] });
  b.place(jets.pivot, { p: [0, CY, 0], s: 0.001 });

  const cs = b.part('companion_star', root, { label: 'Companion star', info: 'A normal star that the black hole is orbiting with. Its outer layers are pulled off by the black hole\'s gravity. Many black holes were found by the X-rays of a disc like this one next to a visible star. The star is drawn small and close here.' });
  b.add(cs, G.sphere(180, 24, 16), b.std('#ff9a40', { emissive: '#ff7a20', rough: 0.5, name: 'star' }), { p: STAR });
  const path = [STAR, [-1300, CY + 30, 420], [-900, CY + 20, 280], [-520, CY + 8, 160], [-300, CY + 2, 60], [-150, CY, 8]];
  const gs = b.part('gas_stream', root, { label: 'Gas stream', info: 'A stream of gas that the black hole pulls off the star. It cannot fall straight in because it carries sideways motion, so it swings round into the disc and spirals inwards over days.' });
  b.add(gs, G.sweep(path.map((p) => [p[0], p[1], p[2]]), (t) => 55 * (1 - t * 0.7), { seg: 30, radial: 8 }), b.std('#ffb060', { emissive: '#ff8a30', alpha: 0.55, rough: 0.6, double: true, name: 'stream' }));

  b.clip('grow_jets', [{ node: jets.pivot, scale: [[0, [0.001, 0.001, 0.001]], [1.5, [1, 1, 1]]] }]);
  b.clip('spin', [{ node: dp, rotate: [[0, [0, 0, 0]], [2, [0, Math.PI / 2, 0]], [4, [0, Math.PI, 0]], [6, [0, Math.PI * 1.5, 0]], [8, [0, Math.PI * 2, 0]]] }]);
}

const shell = ['part_event_horizon'];
export const actions = [
  { id: 'spin', label: 'Disc spins', description: 'The accretion disc goes round the black hole. In real life the inner edge goes round in a few thousandths of a second, much faster than the outside.', parts: ['part_accretion_disc'], durationSec: 8, loop: true, reversible: true },
  { id: 'grow_jets', label: 'Fire the jets', description: 'Two beams of fast particles shoot out along the spin axis, above and below the disc.', parts: ['part_jets'], durationSec: 1.5, loop: false, reversible: true },
  { id: 'feed', label: 'Gas falls in', description: 'Gas moves from the companion star along the stream to the disc.', parts: ['part_gas_stream', 'part_companion_star', 'part_accretion_disc'], durationSec: 4, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_gas_stream', params: { path: [STAR, [-1300, CY + 30, 420], [-900, CY + 20, 280], [-520, CY + 8, 160], [-300, CY + 2, 60], [-150, CY, 8]], speed: 450 } }] },
  { id: 'cutaway', label: 'Cut the horizon open', description: 'Slices the black sphere of the event horizon in half to show the singularity at its centre.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
