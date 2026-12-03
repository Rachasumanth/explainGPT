import * as THREE from 'three';
import { grid } from '../../shapes.mjs';

// A Mobius strip made from a long paper band with a half twist, one unit is a centimetre: the loop is 20 cm across and the band 5 cm wide, held at the height of a stand.
// The colour runs from red to blue along the band, so the seam where red meets blue shows where the twist joins the ends. The edge is one single loop twice as long as the band, and
// an ant that walks along the middle comes back to the start after two laps, upside down after the first.
export const meta = {
  grade: '9-12',
  unit: 0.01,
  description: 'A Mobius strip, a loop of paper with a half twist in it, standing on a small base. It has only one side and only one edge. Follow the gold edge round twice, or walk the ant along the middle and see it end up on the other face of the paper after one lap.',
};

const R = 10;
const Wd = 2.5;
const H0 = 5.2;

const surf = (u, v) => { const a = u * Math.PI * 2; const r = R + v * Wd * Math.cos(a / 2); return [r * Math.cos(a), H0 + v * Wd * Math.sin(a / 2), r * Math.sin(a)]; };
const normalAt = (u) => { const e = 1e-3; const p0 = surf(u - e, 0); const p1 = surf(u + e, 0); const q0 = surf(u, -0.05); const q1 = surf(u, 0.05); const t = p1.map((v, i) => v - p0[i]); const s = q1.map((v, i) => v - q0[i]); const n = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]]; const l = Math.hypot(...n); return n.map((v) => v / l); };

export async function build(b) {
  const { G } = b;
  const base = b.part('stand', b.root, { label: 'Stand', info: 'A round base and a short post that hold the strip up, touching it at one flat place.', fixed: true });
  b.add(base, G.rcyl(7, 0.8, 0.3, 36), b.std('#4a4f55', { rough: 0.6, name: 'mobius_base' }), { p: [R, 0.4, 0] });
  b.add(base, G.cyl(0.55, 0.55, H0 - 0.8, 12), 'steel', { p: [R, 0.8 + (H0 - 0.8) / 2 - 0.0, 0] });
  const strip = b.part('strip', b.root, { label: 'Paper strip', info: 'A long band of paper whose ends are joined after giving one end a half turn, 180 degrees. Cut an untwisted band and you get two loops, but the Mobius band is different: it has one surface, so a pencil line along the middle meets itself on what looks like the other side.' });
  const g = grid(160, 8, (u, v) => surf(u, v * 2 - 1));
  const pos = g.attributes.position;
  const col = [];
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); const z = pos.getZ(i); let a = Math.atan2(z, x); if (a < 0) a += Math.PI * 2; const u = a / (Math.PI * 2); col.push(0.9 - 0.7 * u, 0.25 + 0.2 * Math.sin(u * Math.PI), 0.2 + 0.7 * u); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  b.add(strip, g, b.std('#ffffff', { rough: 0.6, double: true, name: 'mobius_paper' }));
  const edge = b.part('edge', b.root, { label: 'The single edge', info: 'An ordinary strip has two edges, one on each side. The Mobius strip has just one. If you follow it with a finger, you go round the band twice and then you are back at the start. So the edge is one loop twice as long as the band.' });
  const ep = Array.from({ length: 321 }, (_, i) => i).map((i) => { const u = (i / 320) * 2; const a = u * Math.PI * 2; const r = R + 1 * Wd * Math.cos(a / 2); return [r * Math.cos(a), H0 + Wd * Math.sin(a / 2), r * Math.sin(a)]; });
  b.add(edge, G.sweep(ep, 0.07, { seg: 360, radial: 5 }), b.std('#e2b53c', { metal: 0.8, rough: 0.35, name: 'mobius_edge' }));
  const mid = b.part('middle_line', b.root, { label: 'Middle line', info: 'A line drawn along the middle of the band. It closes after one lap, but only after passing the twist once, which is why the ant on it flips from one face to the other.' });
  b.add(mid, G.sweep(Array.from({ length: 161 }, (_, i) => { const p = surf(i / 160, 0); return p; }), 0.05, { seg: 180, radial: 4 }), b.std('#17181a', { rough: 0.5, name: 'mobius_line' }));

  const ant = b.moving('ant', b.root, { at: surf(0, 0).map((v, i) => v + normalAt(0)[i] * 0.45), label: 'Ant', info: 'An ant that walks along the middle of the band. After one lap round it has not left the paper, yet it is on the opposite face, and it needs a second lap to get home. That is what one-sided means.' });
  const a0 = surf(0, 0).map((v, i) => v + normalAt(0)[i] * 0.45);
  b.add(ant.part, G.blob(1, { seed: 2, amp: 0.05, ws: 10, hs: 8, squash: [0.55, 0.35, 0.35] }), b.std('#17181a', { rough: 0.5, coat: 0.3, name: 'ant_body' }), { p: a0 });
  b.add(ant.part, G.sphere(0.2, 8, 6), b.std('#17181a', { rough: 0.5, name: 'ant_body' }), { p: [a0[0], a0[1], a0[2] + 0.55] });
  b.add(ant.part, G.sphere(0.35, 8, 6), b.std('#17181a', { rough: 0.5, name: 'ant_body' }), { p: [a0[0], a0[1], a0[2] - 0.55] });
  const keys = Array.from({ length: 65 }, (_, i) => i / 64);
  b.clip('ant_walk', [{ node: ant.pivot, move: keys.map((k) => { const u = k * 2; const p = surf(u, 0); const n = normalAt(u); const q = p.map((v, i) => v + n[i] * 0.45); return [k * 10, q.map((v, i) => v - a0[i])]; }) }]);
}

export const actions = [
  { id: 'ant_walk', label: 'Walk the ant', description: 'The ant walks along the middle line. After the first lap it is back where it started but upside down on what looked like the other side, and only after the second lap does it come home.', parts: ['part_ant', 'part_middle_line', 'part_strip'], durationSec: 10, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'trace_edge', label: 'Trace the edge', description: 'The gold edge glows. There is only one edge, and following it goes round the band twice before it meets itself.', parts: ['part_edge'], durationSec: 3, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_edge' }] },
  { id: 'show_line', label: 'Show the middle line', description: 'The line round the middle glows. It is one single closed line which passes over both faces of the paper.', parts: ['part_middle_line'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_middle_line' }] },
];
