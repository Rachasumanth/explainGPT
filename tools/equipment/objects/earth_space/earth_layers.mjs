import * as THREE from 'three';
import { noise3 } from '../../kit.mjs';
import { mix } from '../../anatomy.mjs';

// The Earth at true size with an eighth cut out, one unit is a thousand kilometres (radius 6.371). The cut-out piece
// lifts away so each layer shows in section. Radii are real: crust 0 to 35 km deep, upper mantle to 670 km, lower
// mantle to 2,891 km, outer core to 5,150 km, inner core to the centre.
export const meta = {
  grade: '6-8',
  unit: 1e6,
  description: 'A globe of the Earth with one eighth cut away, showing the thin crust, the upper and lower mantle, the liquid outer core and the solid inner core in true proportion. Lift the wedge out, spin it, make the core glow.',
};

const R = 6.371;
const LAYERS = [
  { id: 'crust', r0: 6.336, r1: R, color: '#4f8f4a', label: 'Crust', info: 'The thin rocky skin we live on, only 5 to 70 kilometres thick. On this model it is less than the thickness of a coat of paint. Ocean crust is thinner and denser than continental crust.' },
  { id: 'upper_mantle', r0: 5.701, r1: 6.336, color: '#b84a1c', label: 'Upper mantle', info: 'Hot solid rock down to 670 kilometres. The top of it joins the crust to make the rigid plates, and below the plates it is soft enough to flow very slowly.' },
  { id: 'lower_mantle', r0: 3.48, r1: 5.701, color: '#e0702a', label: 'Lower mantle', info: 'Hotter, denser rock down to 2,891 kilometres, squeezed solid by the weight above. The whole mantle makes up 84 per cent of the Earth\'s volume and creeps by a few centimetres a year.' },
  { id: 'outer_core', r0: 1.221, r1: 3.48, color: '#ffa526', emissive: '#e07510', label: 'Outer core', info: 'A sea of liquid iron and nickel 2,260 kilometres deep, at about 4,500 to 5,500 degrees Celsius. Its swirling currents make the Earth\'s magnetic field, which turns compasses and deflects the solar wind.' },
  { id: 'inner_core', r0: 0, r1: 1.221, color: '#ffeaa8', emissive: '#ffd070', label: 'Inner core', info: 'A solid ball of iron and nickel about three quarters the size of the Moon. It is as hot as the surface of the Sun, but the enormous pressure keeps it solid.' },
];
const nz = noise3(14);

// The cut-out is the part with x <= 0, z >= 0 and y >= 0.
const sph = (r, wedge) => {
  const S = (ps, pl, ts, tl) => new THREE.SphereGeometry(r, 48, 32, ps, pl, ts, tl);
  return wedge ? [S(0, Math.PI / 2, 0, Math.PI / 2)] : [S(Math.PI / 2, Math.PI * 1.5, 0, Math.PI), S(0, Math.PI / 2, Math.PI / 2, Math.PI / 2)];
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const base = b.part('stand', root, { label: 'Stand', info: 'A cup that holds the globe upright.', fixed: true });
  b.add(base, G.rcyl(2.6, 0.55, 0.12, 40), 'iron', { p: [0, 0.275, 0] });
  const Y = R + 0.35;
  const spin = b.group('pivot_spin', root, { p: [0, Y, 0] });
  const wedge = b.moving('wedge', spin, { at: [0, 0, 0], label: 'Cut-out wedge', info: 'The eighth of the Earth that was cut away, with every layer in section. Lift it out to look into the planet.' });

  const sector = (r0, r1) => G.lathe([[r0, 0], [r1, 0]], 28, Math.PI * 1.5, Math.PI / 2);
  for (const L of LAYERS) {
    const part = b.part(L.id, spin, { label: L.label, info: L.info });
    const m = b.std(L.color, { emissive: L.emissive, rough: 0.7, double: true, name: L.id });
    const geos = sph(L.r1, false);
    if (L.id === 'crust') {
      for (const g of geos) G.paint(g, (x, y, z) => {
        const n = nz(x * 0.5, y * 0.5, z * 0.5) + 0.45 * nz(x * 1.3, y * 1.3, z * 1.3);
        if (Math.abs(y / R) > 0.9) return [0.94, 0.97, 1];
        return n > 0.15 ? mix([0.28, 0.5, 0.22], [0.58, 0.48, 0.28], n * 1.2) : mix([0.05, 0.22, 0.55], [0.1, 0.4, 0.7], 0.5 + n);
      });
    }
    b.add(part, G.merge(geos), L.id === 'crust' ? b.std('#ffffff', { rough: 0.5, coat: 0.4, double: true, name: 'crust' }) : m);
    // the three flat faces of the hole, this layer's ring only
    const faces = [sector(L.r0, L.r1), G.at(sector(L.r0, L.r1), { r: [-Math.PI / 2, 0, 0] }), G.at(sector(L.r0, L.r1), { r: [0, 0, -Math.PI / 2] })];
    b.add(part, G.merge(faces), m);
  }
  // the wedge carries the same layers
  for (const L of LAYERS) {
    const geos = sph(L.r1, true);
    if (L.id === 'crust') G.paint(geos[0], (x, y, z) => {
      const n = nz(x * 0.5, y * 0.5, z * 0.5) + 0.45 * nz(x * 1.3, y * 1.3, z * 1.3);
      return n > 0.15 ? mix([0.28, 0.5, 0.22], [0.58, 0.48, 0.28], n * 1.2) : mix([0.05, 0.22, 0.55], [0.1, 0.4, 0.7], 0.5 + n);
    });
    b.add(wedge.part, geos[0], L.id === 'crust' ? b.std('#ffffff', { rough: 0.5, coat: 0.4, double: true, name: 'crust' }) : b.std(L.color, { emissive: L.emissive, rough: 0.7, double: true, name: L.id }));
  }
  // flat faces of the wedge itself
  for (const L of LAYERS.slice(1)) {
    const m = b.std(L.color, { emissive: L.emissive, rough: 0.7, double: true, name: L.id });
    b.add(wedge.part, G.merge([sector(L.r0, L.r1), G.at(sector(L.r0, L.r1), { r: [-Math.PI / 2, 0, 0] }), G.at(sector(L.r0, L.r1), { r: [0, 0, -Math.PI / 2] })]), m);
  }

  const o = [0, 0, 0];
  const out = [-4.5, 4.5, 4.5];
  b.clip('remove_wedge', [{ node: wedge.pivot, move: [[0, o], [1.6, out], [3.2, out]], rotate: [[0, o], [1.6, [0.25, 0.15, -0.25]], [3.2, [0.25, 0.15, -0.25]]] }]);
  b.clip('spin', [{ node: spin, rotate: [[0, [0, 0, 0]], [4, [0, Math.PI / 2, 0]], [8, [0, Math.PI, 0]], [12, [0, Math.PI * 1.5, 0]], [16, [0, Math.PI * 2, 0]]] }]);
}

export const actions = [
  { id: 'remove_wedge', label: 'Lift out the wedge', description: 'The cut-out eighth moves away from the globe so the layers can be seen in section, from the thin crust down to the inner core.', parts: ['part_wedge'], durationSec: 3.2, loop: false, reversible: true },
  { id: 'spin', label: 'Spin', description: 'The globe turns once on its axis, the way the Earth does every day.', parts: ['part_crust'], durationSec: 16, loop: true, reversible: true },
  { id: 'core_glow', label: 'Heat of the core', description: 'The outer and inner core glow to show that they are as hot as the surface of the Sun.', parts: ['part_outer_core', 'part_inner_core'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_inner_core' }, { id: 'glow_pulse', part: 'part_outer_core' }] },
];
