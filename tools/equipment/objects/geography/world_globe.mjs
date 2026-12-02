import { rodGeo } from '../../chem.mjs';
import { CONTINENT_LABELS, surfaceColour } from '../../geo-data.mjs';

// Desk globe, 24 cm across, metres. The axis is tilted 23.5 degrees like the Earth's, and the lines of latitude and
// longitude can be switched on.
export const meta = {
  grade: '3-5',
  description: 'A desk globe on a stand with a tilted axis and a brass meridian arc. Spin it to find the continents and oceans, switch on the lines of latitude and longitude, and light it up from the inside.',
};

const R = 0.12;
const TILT = (23.5 * Math.PI) / 180;
const CY = 0.205;

const rad = (d) => (d * Math.PI) / 180;

export async function build(b) {
  const { G } = b;
  const root = b.root;

  const base = b.part('base', root, { label: 'Base', info: 'A round foot that keeps the globe steady.', fixed: true });
  b.add(base, G.profile([[0, 0], [0.085, 0], [0.09, 0.006], [0.085, 0.014], [0.03, 0.022], [0.012, 0.03]], { seg: 40, smooth: 2 }), b.std('#2a2d34', { rough: 0.4, coat: 0.5, name: 'foot' }));
  const R2 = R + 0.014;
  const south = [Math.sin(TILT) * R2, CY - Math.cos(TILT) * R2, 0];
  b.add(base, rodGeo([0, 0.025, 0], south, 0.0075, 12), 'brass');

  const tilt = b.group('', root, { p: [0, CY, 0], r: [0, 0, TILT] });
  const arc = b.part('meridian_arc', tilt, { label: 'Meridian arc', info: 'A brass half-circle that holds the globe by its two poles. It is marked in degrees, so you can read the latitude.', fixed: true });
  b.add(arc, G.torus(R + 0.012, 0.0032, 8, 72, Math.PI), 'brass', { r: [0, 0, Math.PI / 2] });
  const axle = b.part('axle', tilt, { label: 'Axis', info: 'A steel rod through the centre, between the two poles. The Earth spins about a line like this, tilted 23.5 degrees from straight up, and the tilt is what gives us the seasons.' });
  b.add(axle, G.cyl(0.0035, 0.0035, 2 * (R + 0.014), 10), 'steel');
  b.add(axle, G.sphere(0.008, 12, 8), 'brass', { p: [0, R + 0.014, 0] });
  b.add(axle, G.sphere(0.008, 12, 8), 'brass', { p: [0, -(R + 0.014), 0] });

  const spin = b.moving('globe', tilt, { at: [0, 0, 0], label: 'Globe', info: 'The Earth as a ball, 24 centimetres wide. Blue is ocean and the rest is land, with deserts, forests and ice. It turns west to east, once a day.' });
  const sph = G.sphere(R, 220, 110);
  G.paint(sph, (x, y, z) => {
    const lat = (Math.asin(y / R) * 180) / Math.PI;
    const lon = (Math.atan2(x, z) * 180) / Math.PI;
    return surfaceColour(lon, lat);
  });
  b.add(spin.part, sph, b.std('#ffffff', { rough: 0.38, coat: 0.5, name: 'globe_surface' }));

  // Names, bent round the globe along their parallel
  const labels = b.part('continent_names', spin.pivot, { label: 'Continent names', info: 'The seven continents: Asia, Africa, North America, South America, Antarctica, Europe and Australia.' });
  const ink = b.std('#14161a', { rough: 0.6, name: 'label_ink' });
  for (const [name, lon, lat] of CONTINENT_LABELS) {
    const size = name.length > 8 ? 0.0105 : 0.0125;
    const geo = G.text(name, { size, depth: 0.0008, weight: size * 0.15 });
    const y = Math.sin(rad(lat)) * R;
    const ring = Math.sqrt(R * R - y * y) - 0.0002;
    G.bend(geo, ring);
    b.add(labels, geo, ink, { p: [0, y, 0], r: [0, rad(lon), 0] });
  }

  // Lines of latitude and longitude
  const gridPv = b.group('pivot_grid', spin.pivot, { p: [0, 0, 0], s: 0.001 });
  const grid = b.part('grid_lines', gridPv, { label: 'Latitude and longitude', info: 'Lines of latitude run round the globe and measure distance north or south of the equator. Lines of longitude run from pole to pole and measure east or west of the Prime Meridian. Together they give every place an address.' });
  const rr = R + 0.0009;
  const parallels = (lats, color, r = 0.0011) => b.add(grid, G.merge(lats.map((l) => G.at(G.torus(Math.cos(rad(l)) * rr, r, 5, 96), { p: [0, Math.sin(rad(l)) * rr, 0], r: [Math.PI / 2, 0, 0] }))), color);
  parallels([0], b.std('#e8452d', { rough: 0.5, name: 'equator' }), 0.0019);
  parallels([-23.5, 23.5], b.std('#f2a22e', { rough: 0.5, name: 'tropics' }), 0.0014);
  parallels([-66.5, 66.5], b.std('#58b0f0', { rough: 0.5, name: 'polar_circles' }), 0.0014);
  parallels([-60, -30, 30, 60], b.std('#f4f2ea', { rough: 0.5, name: 'parallels' }));
  const mer = (lons, color, r = 0.0011) => b.add(grid, G.merge(lons.map((l) => G.at(G.torus(rr, r, 5, 64, Math.PI), { r: [0, rad(l - 90), -Math.PI / 2] }))), color);
  mer([0], b.std('#e8452d', { rough: 0.5, name: 'prime_meridian' }), 0.0019);
  mer([30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330], b.std('#f4f2ea', { rough: 0.5, name: 'meridians' }));

  // A lamp inside, for the cutaway
  const lamp = b.part('lamp', tilt, { label: 'Lamp', info: 'Many classroom globes have a bulb inside so the oceans and countries glow. It sits on the axis in the middle of the globe.' });
  b.add(lamp, G.sphere(0.014, 14, 10), b.std('#fff0b0', { emissive: '#ffd24a', rough: 0.5, name: 'lamp' }));

  b.clip('spin', [{ node: spin.pivot, rotate: Array.from({ length: 17 }, (_, k) => [(k / 16) * 8, [0, (k / 16) * Math.PI * 2, 0]]) }]);
  b.clip('show_grid', [{ node: gridPv, scale: [[0, [0.001, 0.001, 0.001]], [0.9, [1, 1, 1]]] }]);
}

const shell = ['part_globe', 'part_continent_names', 'part_grid_lines'];
export const actions = [
  { id: 'spin', label: 'Spin the globe', description: 'The globe turns once about its tilted axis, from west to east, so every continent passes in front of you.', parts: ['part_globe', 'part_continent_names'], durationSec: 8, loop: true, reversible: true },
  { id: 'show_grid', label: 'Show latitude and longitude', description: 'Lines grow over the globe: the red equator, the orange tropics, the blue polar circles and the meridians, with the Prime Meridian in red.', parts: ['part_grid_lines'], durationSec: 0.9, loop: false, reversible: true },
  { id: 'name_continents', label: 'Name the continents', description: 'The seven continent names light up in turn on the surface.', parts: ['part_continent_names'], durationSec: 2, loop: false, reversible: true, effects: [{ id: 'label_pop', part: 'part_continent_names' }, { id: 'highlight_outline', part: 'part_globe' }] },
  { id: 'light_up', label: 'Light the globe', description: 'A lamp glows inside the globe and the whole thing brightens.', parts: ['part_lamp', 'part_globe'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_globe' }] },
  { id: 'cutaway', label: 'Cutaway', description: 'Slices the globe in half to show the hollow shell, the lamp and the axle through the middle.', parts: [...shell, 'part_lamp', 'part_axle'], params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
