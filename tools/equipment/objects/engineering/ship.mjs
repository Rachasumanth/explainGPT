import * as THREE from 'three';
import { rng } from '../../kit.mjs';

// A container ship at true size, one unit is 10 m: 200 m long, 32 m wide, 19 m deep from keel to deck, 9 m of it under the
// water. The keel sits on y=0 and the sea is a sheet at the 9 m waterline. The bridge is aft, as on real container ships,
// and the containers are stacked three high in the holds-and-deck bays. The engine is a simplified block.
export const meta = {
  grade: '6-8',
  unit: 10,
  description: 'A container ship at true size: the hull shaped from keel to bow, the deck stacked with containers, the bridge and funnel, the engine room with its shaft, propeller and rudder. Sail it, spin the propeller, turn the radar, and cut the hull open.',
};

const L = 20;
const B = 3.2;
const DRAFT = 0.9;
const DEPTH = 1.9;
const smooth = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
const halfBeam = (t) => (B / 2) * (t < 0.15 ? 0.78 + 0.22 * smooth(0, 0.15, t) : t < 0.68 ? 1 : Math.max(0, 1 - Math.pow((t - 0.68) / 0.32, 1.8)));
const keelY = (t) => (t < 0.1 ? 0.5 * (1 - smooth(0, 0.1, t)) : t > 0.8 ? 1.45 * Math.pow(smooth(0.8, 1, t), 1.1) : 0);
const deckY = (t) => DEPTH + 0.22 * smooth(0.86, 1, t);
const zAt = (t) => -L / 2 + t * L;

function ring(t) {
  const bm = halfBeam(t);
  const yb = keelY(t);
  const yt = deckY(t);
  const r = Math.max(0.001, Math.min(0.45, bm * 0.9, (yt - yb) * 0.4));
  const wl = Math.max(yb + r, DRAFT - 0.03);
  const left = [[-bm, yt], [-bm, DRAFT + 0.005], [-bm, Math.min(wl, DRAFT - 0.01)]];
  const arc = [0, 1, 2, 3].map((k) => { const th = (k * Math.PI) / 6; return [-(bm - r) - r * Math.cos(th), yb + r - r * Math.sin(th)]; });
  arc[0][1] = Math.min(arc[0][1], DRAFT - 0.03);
  const pts = [...left.slice(0, 2), ...arc, ...arc.map(([x, y]) => [-x, y]).reverse(), [bm, DRAFT + 0.005], [bm, yt]];
  return pts;
}

function hullGeometry() {
  const N = 56;
  const rings = Array.from({ length: N + 1 }, (_, i) => ring(i / N));
  const M = rings[0].length;
  const pos = [];
  const col = [];
  const c = new THREE.Color();
  const red = new THREE.Color('#8b2a22');
  const dark = new THREE.Color('#1d2a44');
  rings.forEach((pts, i) => pts.forEach(([x, y]) => { pos.push(x, y, zAt(i / N)); c.copy(y >= DRAFT ? dark : red); col.push(c.r, c.g, c.b); }));
  const idx = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < M - 1; k++) { const a = i * M + k; const b = a + M; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  // transom
  const cen = pos.length / 3;
  const mid = rings[0].reduce((s, p) => [s[0] + p[0] / M, s[1] + p[1] / M], [0, 0]);
  pos.push(mid[0], mid[1], zAt(0));
  col.push(0.55, 0.16, 0.13);
  for (let k = 0; k < M - 1; k++) idx.push(cen, k + 1, k);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function deckGeometry() {
  const N = 56;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= N; i++) { const t = i / N; pos.push(-halfBeam(t), deckY(t) + 0.002, zAt(t), halfBeam(t), deckY(t) + 0.002, zAt(t)); }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rand = rng('ship');
  const ship = b.group('pivot_ship', root);

  const hull = b.part('hull', ship, { label: 'Hull', info: 'The watertight body of the ship. It is shaped to push through water with little drag: narrow and pointed at the bow, full in the middle where the cargo goes. The part under water, the red anti-fouling paint, keeps barnacles off. The hull floats because it pushes aside its own weight of water, which is what 200,000 tonnes of ship displaces.' });
  b.add(hull, hullGeometry(), b.std('#ffffff', { rough: 0.55, double: true, name: 'hull' }));
  const deck = b.part('deck', ship, { label: 'Main deck', info: 'The steel deck that covers the hull and carries the containers. Hatch covers over the holds below keep sea water out.' });
  b.add(deck, deckGeometry(), b.std('#7e8790', { rough: 0.8, double: true, name: 'deck' }));

  // Containers: bays of 12 m, 10 across, 3 high
  const cont = b.part('containers', ship, { label: 'Containers', info: 'Steel boxes, 12 metres long, which can be packed anywhere and lifted by a crane from ship to train to lorry. Ships like this carry about 10,000 of them, with the cargo of 15,000 lorries. They are locked together with twist pins at the corners.' });
  const palette = ['#c8402f', '#2f6fc4', '#e8892b', '#3f9a4a', '#8a8f96', '#e8c93a'];
  const sets = palette.map(() => []);
  for (let bay = 0; bay < 7; bay++) {
    const z = -3 + 0.62 + bay * 1.22;
    for (let row = 0; row < 10; row++) {
      const x = -1.22 + 0.135 + row * 0.272;
      const tall = 3 - (bay === 6 ? 1 : 0) - (row === 0 || row === 9 ? 0 : 0);
      for (let tier = 0; tier < tall; tier++) sets[Math.floor(rand() * palette.length)].push(G.box(0.244, 0.255, 1.18).translate(x, DEPTH + 0.13 + tier * 0.262, z));
    }
  }
  sets.forEach((s, i) => s.length && b.add(cont, G.merge(s), b.std(palette[i], { rough: 0.55, metal: 0.2, name: `container_${i}` })));

  const zb = -8.0;
  const bridge = b.part('bridge', ship, { label: 'Bridge', info: 'The tower where the ship is steered from. The officers on watch see over the containers from the top deck, but the stack is so tall that there is a blind patch 500 metres wide ahead of the ship. Rooms below hold the crew of about 20.' });
  b.add(bridge, G.rbox(2.8, 1.5, 1.5, 0.05), b.std('#f2f2f0', { rough: 0.5, name: 'superstructure' }), { p: [0, DEPTH + 0.75, zb] });
  b.add(bridge, G.rbox(3.3, 0.35, 0.7, 0.04), b.std('#f2f2f0', { rough: 0.5, name: 'superstructure' }), { p: [0, DEPTH + 1.62, zb + 0.35] });
  b.add(bridge, G.box(3.0, 0.2, 0.05), b.std('#1b2a3a', { rough: 0.1, coat: 1, name: 'windows' }), { p: [0, DEPTH + 1.66, zb + 0.72] });
  b.add(bridge, G.merge([0.5, 0.9, 1.25].map((y) => G.box(2.4, 0.1, 0.05).translate(0, DEPTH + y, 0.76))), b.std('#1b2a3a', { rough: 0.1, coat: 1, name: 'windows' }), { p: [0, 0, zb] });
  b.add(bridge, G.cyl(0.04, 0.05, 0.9, 8), 'steel', { p: [0, DEPTH + 2.25, zb] });

  const fun = b.part('funnel', ship, { label: 'Funnel', info: 'The chimney for the engine\'s exhaust, which is hot gas from burning fuel oil. Modern ships clean it with scrubbers to take out sulphur. A single big engine burns more than 100 tonnes of fuel in a day at sea.' });
  b.add(fun, G.cyl(0.27, 0.32, 1.1, 18), b.std('#c8402f', { rough: 0.5, name: 'funnel' }), { p: [0, DEPTH + 1.55, zb - 1.15] });
  b.add(fun, G.cyl(0.275, 0.275, 0.2, 18), b.std('#1b1c1f', { rough: 0.6, name: 'funnel_top' }), { p: [0, DEPTH + 2.2, zb - 1.15] });

  const radar = b.moving('radar', ship, { at: [0, DEPTH + 2.74, zb], label: 'Radar', info: 'A turning antenna that sends out radio waves and listens for echoes from other ships, buoys and land, to show them on a screen in the dark or the fog.' });
  b.add(radar.part, G.box(0.9, 0.06, 0.1), 'steel', { p: [0, DEPTH + 2.74, zb] });
  b.add(radar.part, G.cyl(0.03, 0.03, 0.08, 8), 'steel', { p: [0, DEPTH + 2.68, zb] });

  const eng = b.part('engine', ship, { label: 'Engine room', info: 'The main engine is a diesel the size of a house, as tall as 4 floors and with 14 cylinders. It turns the shaft directly, at only about 80 turns a minute, and makes about 80,000 kilowatts. Three smaller generators make electricity for the ship.' });
  b.add(eng, G.rbox(1.0, 1.15, 2.3, 0.08), b.std('#2f6a4a', { rough: 0.6, metal: 0.3, name: 'engine' }), { p: [0, 0.75, -6.0] });
  b.add(eng, G.merge([-1, 0, 1].map((s) => G.cyl(0.12, 0.12, 0.35, 12).translate(0, 0.0, s * 0.7).translate(0, 0, 0))), b.std('#9aa3ad', { metal: 0.6, rough: 0.35, name: 'cylinder_head' }), { p: [0, 1.5, -6.0] });
  b.add(eng, G.merge([-0.5, 0.5].map((x) => G.rbox(0.45, 0.55, 0.9, 0.04).translate(x, 0.45, -3.6))), b.std('#ba8f26', { rough: 0.6, name: 'generator' }));
  b.add(eng, G.cyl(0.09, 0.09, 4.3, 12), 'steel', { p: [0, 0.5, -8.3], r: [Math.PI / 2, 0, 0] });

  const prop = b.moving('propeller', ship, { at: [0, 0.5, -10.35], label: 'Propeller', info: 'A bronze screw 9 metres across. Each blade is twisted like a wing so it pushes water backwards as it turns and the ship forwards. One propeller moves the whole ship.' });
  const bl = [];
  for (let i = 0; i < 5; i++) bl.push(G.sphere(0.22, 10, 6).scale(0.35, 1, 0.14).translate(0, 0.23, 0).rotateZ((i * Math.PI * 2) / 5).rotateY(0.25));
  bl.push(G.cyl(0.14, 0.1, 0.4, 14).rotateX(Math.PI / 2));
  b.add(prop.part, G.merge(bl), 'brass', { p: [0, 0.5, -10.35] });
  const rud = b.part('rudder', ship, { label: 'Rudder', info: 'A steel fin behind the propeller. Turning it deflects the stream of water from the propeller sideways, which steers the ship. A big ship turns in a circle about a kilometre across.' });
  b.add(rud, G.rbox(0.07, 1.6, 0.8, 0.02), b.std('#8b2a22', { rough: 0.6, name: 'rudder' }), { p: [0, 0.8, -10.85] });

  const sea = b.part('sea', root, { label: 'Sea', info: 'The sea the ship floats in. A ship floats lower in fresh water than in salt water, since it is less dense.', fixed: true });
  const sg = G.terrain(14, 34, (x, z) => DRAFT + Math.sin(x * 2.1 + z * 0.9) * 0.025 + Math.sin(z * 1.7) * 0.02, { nx: 36, nz: 80 });
  b.add(sea, sg, b.std('#2f78c4', { alpha: 0.55, rough: 0.08, coat: 0.5, double: true, name: 'sea' }));

  const bob = Array.from({ length: 9 }, (_, i) => [i * 0.75, [Math.sin(i * Math.PI / 2) * 0.03, 0, 0]]);
  b.clip('sail', [{ node: ship, move: Array.from({ length: 9 }, (_, i) => [i * 0.75, [0, Math.sin(i * Math.PI / 2) * 0.04, 0]]), rotate: bob.map(([t, [r]]) => [t, [r, 0, Math.sin(t * 2.4) * 0.025]]) }]);
  b.clip('propeller_spin', [{ node: prop.pivot, rotate: Array.from({ length: 5 }, (_, i) => [i * 0.5, [0, 0, (Math.PI / 2) * i]]) }]);
  b.clip('radar_spin', [{ node: radar.pivot, rotate: Array.from({ length: 5 }, (_, i) => [i * 1, [0, (Math.PI / 2) * i, 0]]) }]);
}

const shell = ['part_hull', 'part_deck', 'part_containers', 'part_bridge', 'part_funnel'];
export const actions = [
  { id: 'cutaway', label: 'Cut the ship open', description: 'Slices the ship down the middle to show the engine, the shaft to the propeller and the generators inside the hull.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.5, loop: false, reversible: true },
  { id: 'sail', label: 'Sail on the swell', description: 'The ship rises, falls and rocks on the waves as it goes.', parts: ['part_hull', 'part_deck', 'part_containers', 'part_bridge'], durationSec: 6, loop: true, reversible: true },
  { id: 'propeller_spin', label: 'Propeller turns', description: 'The propeller turns on the end of the shaft and drives the ship through the water.', parts: ['part_propeller', 'part_engine', 'part_rudder'], durationSec: 2, loop: true, reversible: true },
  { id: 'radar_spin', label: 'Radar turns', description: 'The radar antenna sweeps round to look for other ships.', parts: ['part_radar'], durationSec: 4, loop: true, reversible: true },
];
