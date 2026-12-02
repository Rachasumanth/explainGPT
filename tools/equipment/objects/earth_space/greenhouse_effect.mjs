// Table model of the greenhouse effect, metres: a slice of ground (land and sea) under a layer of air, with a Sun on a post.
// Sizes are not to scale (the real atmosphere is thin compared with the Earth and the molecules are billions of times smaller
// than shown). The arrows show energy: yellow is sunlight coming in, red is heat leaving the ground as infrared, and orange is
// heat sent back down by greenhouse gases. Adding gas makes more heat come back down, and the thermometer rises.
export const meta = {
  grade: '6-8',
  description: 'A slice of land and sea under the atmosphere, with a Sun, arrows for sunlight and heat, and molecules of carbon dioxide, methane and water vapour. Add more greenhouse gas and see more heat sent back down and the thermometer rise. Not to scale.',
};

const GY = 0.04;
const TOP = 0.34;

export async function build(b) {
  const { G } = b;
  const root = b.root;

  const ground = b.part('ground', root, { label: 'Land and sea', info: 'The surface. It absorbs sunlight and warms up. The warm ground and sea then give the heat out again as infrared radiation, an invisible kind of light, which is what the greenhouse gases catch.', fixed: true });
  b.add(ground, G.rbox(0.42, GY, 0.32, 0.004), b.std('#5aa84a', { rough: 1, name: 'land' }), { p: [-0.19, GY / 2, 0] });
  b.add(ground, G.rbox(0.4, GY, 0.32, 0.004), b.std('#2f78c4', { rough: 0.1, coat: 0.8, name: 'sea' }), { p: [0.21, GY / 2, 0] });

  const air = b.part('atmosphere', root, { label: 'Atmosphere', info: 'The layer of air round the Earth. It is mostly nitrogen and oxygen, which let heat pass straight through. Only about 1 part in 40 of it is gases that trap heat. Without any of them the Earth would be about 33 degrees Celsius colder, a frozen ball.' });
  b.add(air, G.rbox(0.62, TOP - GY, 0.32, 0.004), b.std('#7fb6ee', { alpha: 0.13, rough: 0.1, double: true, name: 'air' }), { p: [0, (TOP + GY) / 2, 0] });

  const sun = b.part('sun', root, { label: 'Sun', info: 'The source of the energy. Sunlight is mostly visible light and passes through the air with little trouble. About a third bounces back off clouds, ice and the surface, and the rest warms the Earth.', fixed: true });
  b.add(sun, G.cyl(0.006, 0.01, 0.4, 10), 'steel', { p: [-0.38, 0.2, 0] });
  b.add(sun, G.sphere(0.05, 28, 20), b.std('#ffe27a', { emissive: '#ffb81c', rough: 0.8, name: 'sun' }), { p: [-0.38, 0.43, 0] });

  const arrow = (x0, y0, x1, y1, w = 0.007) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const sh = len - w * 3.4;
    return G.merge([G.box(sh, w * 0.7, w * 0.7).translate(sh / 2, 0, 0), G.cone(w * 1.6, w * 3.4, 8).rotateZ(-Math.PI / 2).translate(sh + w * 1.7, 0, 0)]).rotateZ(Math.atan2(dy, dx)).translate(x0, y0, 0);
  };
  const mat = (c, n, e) => b.std(c, { emissive: e ?? c, rough: 0.6, name: n });

  // Sunlight comes in along (0.5, -0.87)
  const sx = (y) => (TOP - y) * 0.58;
  const inc = b.part('sunlight_in', root, { label: 'Sunlight coming in', info: 'Yellow arrows: sunlight crossing the air to the ground. The air lets most of it through.' });
  b.add(inc, G.merge([-0.22, -0.12, 0.1, 0.2].map((x) => arrow(x - 0.1, TOP, x - 0.1 + sx(GY + 0.004), GY + 0.004))), mat('#ffd24a', 'sun_ray'));
  const refl = b.part('reflected_light', root, { label: 'Light bounced back', info: 'About 30 per cent of the sunlight is reflected straight back into space by clouds, snow, ice and the sea surface. Ice is very bright, which is why melting ice makes the Earth reflect less and warm faster.' });
  b.add(refl, G.merge([arrow(-0.13, TOP, -0.065, 0.24), arrow(-0.065, 0.24, 0.0, TOP)]), mat('#fff0a0', 'reflect_ray'));
  b.add(refl, G.merge([[-0.075, 0.228, 0.045], [-0.045, 0.24, 0.04], [-0.1, 0.235, 0.035]].map(([x, y, r]) => G.sphere(r * 0.6, 14, 10).translate(x, y, 0))), b.std('#f5f8ff', { rough: 1, name: 'cloud' }));

  const up = b.part('infrared_up', root, { label: 'Heat leaving the ground', info: 'Red arrows: heat given off by the warm ground as infrared. Some of it goes straight out to space through gaps between the gas molecules. Some hits a greenhouse gas molecule, which takes it in.' });
  b.add(up, G.merge([[-0.24, 0.17], [-0.14, 0.17], [-0.04, 0.17], [0.12, 0.17], [0.22, 0.17], [0.3, 0.15]].map(([x, h]) => arrow(x, GY + 0.004, x + 0.01, h))), mat('#e8443a', 'ir_up'));
  b.add(up, G.merge([[0.03, TOP], [0.17, TOP], [-0.3, TOP]].map(([x]) => arrow(x, GY + 0.004, x + 0.005, TOP + 0.02))), mat('#e8443a', 'ir_up'));

  const back = b.moving('back_radiation', root, { at: [0, GY + 0.1, 0], label: 'Heat sent back down', info: 'Orange arrows: heat re-emitted by greenhouse gas molecules in all directions. Half of it goes back down and warms the ground again. This is the greenhouse effect. The more such gas there is, the more comes back down.' });
  b.add(back.part, G.merge([[-0.24, 0.17], [-0.14, 0.17], [0.12, 0.17], [0.22, 0.17], [-0.04, 0.17]].map(([x]) => arrow(x + 0.02, 0.17, x - 0.012 + 0.025, GY + 0.008))), mat('#ff9a2a', 'ir_back'));
  b.place(back.pivot, { p: [0, GY + 0.1, 0] });

  // Molecules: CO2, CH4 and H2O
  const gc = [];
  const go = [];
  const gh = [];
  const co2 = (x, y, z, r = 0) => { gc.push(G.sphere(0.0085, 12, 8).translate(0, 0, 0).rotateZ(r).translate(x, y, z)); for (const s of [-1, 1]) go.push(G.sphere(0.0075, 12, 8).translate(s * 0.0165, 0, 0).rotateZ(r).translate(x, y, z)); };
  const ch4 = (x, y, z) => { gc.push(G.sphere(0.009, 12, 8).translate(x, y, z)); for (const [a, c, d] of [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]]) gh.push(G.sphere(0.005, 10, 8).translate(x + a * 0.01, y + c * 0.01, z + d * 0.01)); };
  const h2o = (x, y, z) => { go.push(G.sphere(0.0075, 12, 8).translate(x, y, z)); for (const s of [-1, 1]) gh.push(G.sphere(0.005, 10, 8).translate(x + s * 0.0105, y - 0.0085, z)); };
  const pts = [[-0.25, 0.185, 0.04], [-0.15, 0.195, -0.05], [-0.03, 0.18, 0.05], [0.1, 0.19, -0.04], [0.2, 0.18, 0.05], [0.28, 0.185, -0.05]];
  pts.forEach(([x, y, z], i) => co2(x, y, z, i * 0.5));
  [[-0.2, 0.2, -0.02], [0.05, 0.2, 0.0], [0.24, 0.2, 0.0]].forEach(([x, y, z]) => ch4(x, y, z));
  [[-0.09, 0.195, 0.0], [0.16, 0.188, 0.03], [-0.28, 0.19, -0.03]].forEach(([x, y, z]) => h2o(x, y, z));
  const gas = b.part('greenhouse_gases', root, { label: 'Greenhouse gas molecules', info: 'Carbon dioxide (grey atom with two red ones), methane (grey with four white) and water vapour (red with two white). Each can absorb heat radiation and send it out again. Carbon dioxide comes from burning coal, oil and gas, and methane from farms, rubbish dumps and gas wells. They are not drawn to scale.' });
  b.add(gas, G.merge(gc), b.std('#4a4d55', { rough: 0.5, name: 'carbon' }));
  b.add(gas, G.merge(go), b.std('#d6453d', { rough: 0.5, name: 'oxygen' }));
  b.add(gas, G.merge(gh), b.std('#f2f2f0', { rough: 0.5, name: 'hydrogen' }));

  const extra = b.moving('extra_gas', root, { at: [0, 0.28, 0], label: 'Added greenhouse gas', info: 'More carbon dioxide put in the air by burning fuel. The extra molecules catch more of the heat, so more is sent back down and the ground, sea and air warm up. Carbon dioxide stays in the air for hundreds of years.' });
  const ec = [];
  const eo = [];
  [[-0.27, 0.23, 0.0], [-0.2, 0.25, 0.06], [-0.1, 0.24, -0.06], [-0.01, 0.26, 0.0], [0.08, 0.235, 0.05], [0.14, 0.25, -0.05], [0.23, 0.24, 0.02], [0.29, 0.255, 0.07]].forEach(([x, y, z], i) => {
    ec.push(G.sphere(0.0085, 12, 8).translate(x, y, z));
    for (const s of [-1, 1]) eo.push(G.sphere(0.0075, 12, 8).translate(s * 0.0165, 0, 0).rotateZ(i * 0.7).translate(x, y, z));
  });
  b.add(extra.part, G.merge(ec), b.std('#4a4d55', { rough: 0.5, name: 'carbon' }));
  b.add(extra.part, G.merge(eo), b.std('#d6453d', { rough: 0.5, name: 'oxygen' }));
  b.place(extra.pivot, { p: [0, 0.28, 0], s: 0.01 });

  const th = b.part('thermometer_tube', root, { label: 'Thermometer', info: 'A thermometer for the air near the ground. Over the last 150 years the average temperature of the Earth has risen by about 1.2 degrees Celsius, mostly because of extra greenhouse gases.', fixed: true });
  b.add(th, G.cyl(0.007, 0.007, 0.2, 12, true), b.std('#d8ecff', { alpha: 0.35, rough: 0.05, double: true, name: 'glass' }), { p: [0.33, GY + 0.11, 0] });
  b.add(th, G.sphere(0.014, 14, 10), b.std('#d8ecff', { alpha: 0.35, rough: 0.05, double: true, name: 'glass' }), { p: [0.33, GY + 0.014, 0] });
  const merc = b.moving('mercury', root, { at: [0.33, GY + 0.014, 0], label: 'Temperature', info: 'The red liquid rises when it is warmer.' });
  b.add(merc.part, G.sphere(0.011, 12, 8), 'plastic:red', { p: [0.33, GY + 0.014, 0] });
  b.add(merc.part, G.cyl(0.0035, 0.0035, 0.1, 8), 'plastic:red', { p: [0.33, GY + 0.014 + 0.05, 0] });
  b.place(merc.pivot, { p: [0.33, GY + 0.014, 0] });

  b.clip('add_gas', [
    { node: extra.pivot, scale: [[0, [0.01, 0.01, 0.01]], [2, [1, 1, 1]], [4, [1, 1, 1]]] },
    { node: back.pivot, scale: [[0, [1, 1, 1]], [2, [1.45, 1.45, 1.45]], [4, [1.45, 1.45, 1.45]]] },
    { node: merc.pivot, scale: [[0, [1, 1, 1]], [2, [1, 1, 1]], [4, [1, 1.6, 1]]] },
  ]);
}

export const actions = [
  { id: 'add_gas', label: 'Add more greenhouse gas', description: 'More carbon dioxide appears in the air. The orange arrows of heat sent back down get bigger and the thermometer rises.', parts: ['part_extra_gas', 'part_back_radiation', 'part_mercury'], durationSec: 4, loop: false, reversible: true },
  { id: 'sunbeams', label: 'Sunlight arrives', description: 'The sunbeams glow as they go through the air, and some bounce off the cloud.', parts: ['part_sunlight_in', 'part_reflected_light', 'part_sun'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'light_ray', part: 'part_sunlight_in' }, { id: 'glow_pulse', part: 'part_sun' }] },
  { id: 'heat_escape', label: 'Heat leaves the ground', description: 'The red arrows of heat glow as they rise from the ground. Some pass out to space, and some are caught by the gas molecules.', parts: ['part_infrared_up', 'part_greenhouse_gases'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'glow_pulse', part: 'part_infrared_up' }] },
];
