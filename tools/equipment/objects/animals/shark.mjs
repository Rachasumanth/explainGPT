import { ell, limb, envelope, streamBody, fin, mixc, hexRGB, smooth } from '../../animalkit.mjs';
import { displayStand } from '../../anatomy.mjs';

// A great white shark seen from the side, one unit is a decimetre (10 cm): 40 units, 4 metres, nose to the tail tip, on a stand. It faces
// +X. The skeleton is drawn with 30 vertebrae, a real shark has about 190. The teeth are drawn in two rows, a real mouth has
// up to seven.
export const meta = {
  grade: '6-8',
  unit: 0.1,
  description: 'A great white shark at true size: grey back and white belly, big dorsal fin, pectoral fins, a tail with a long upper lobe, five gill slits and rows of serrated teeth. Inside are a skeleton of cartilage, a huge oily liver, the heart, gills and a spiral gut. Swim it, open the jaws, cut it open.',
};

const L = 40;
const CY = 14;
const env = envelope([[0, 0], [0.012, 0.36], [0.05, 0.62], [0.14, 0.84], [0.3, 1.0], [0.44, 0.94], [0.58, 0.7], [0.74, 0.42], [0.88, 0.22], [1, 0.16]]);
const X = (t) => L / 2 - L * t;
const top = (t) => CY + 5.6 * env(t);
const bot = (t) => CY - 5.6 * 0.9 * env(t);

export async function build(b) {
  const { G } = b;
  displayStand(b, { radius: 14, top: bot(0.4) - 1.0, x: 1, color: '#2f3540', label: 'Stand', info: 'A base and a post that hold the shark up. A shark has no swim bladder and sinks when it stops swimming.' });
  const gray = b.std('#6a747e', { rough: 0.4, coat: 0.35, double: true, name: 'shark_fin' });
  const skinM = b.std('#ffffff', { rough: 0.38, coat: 0.45, double: true, name: 'shark_skin' });

  const sk = b.part('skin', b.root, { label: 'Skin and denticles', info: 'Grey on the back and white below, so a shark is hard to see from above against the dark water, and from below against the bright surface. The skin is covered in tiny V-shaped teeth, denticles, which are made of the same stuff as our teeth, and reduce drag and turbulence, as the ribs of a swimsuit. Rub the skin from tail to head and it is as rough as sandpaper.' });
  b.add(sk, streamBody(G, { L, cy: CY, env, hh: 5.6, hw: 4.0, belly: 0.9, ns: 72, nr: 28, paint: (x, y, z, t, u) => mixc([0.78, 0.78, 0.74], mixc([0.42, 0.46, 0.5], [0.32, 0.36, 0.42], smooth(0.4, 1, u)), smooth(-0.15, 0.1, u)) }), skinM);

  const ll = b.part('lateral_line', b.root, { label: 'Lateral line', info: 'A line of pores and canals along each side, with sensitive hair cells that feel water movement: the swimming of a fish, from a long way off, and the pressure waves in the water. It lets a shark find prey in the dark.' });
  b.add(ll, G.merge([1, -1].map((s) => G.tube(Array.from({ length: 16 }, (_, i) => { const t = 0.2 + i * 0.045; return [X(t), CY + 0.5 * env(t), s * 4.02 * env(t)]; }), 0.1, 40, 4))), b.std('#e8e2d0', { rough: 0.5, name: 'lateral_line' }));

  const amp = b.part('ampullae', b.root, { label: 'Ampullae of Lorenzini', info: 'Little jelly-filled pits, black dots, on the snout. They sense the faint electric fields given off by the muscles of any animal, even a fish buried in the sand, as small as a millionth of a volt. It is a sixth sense that fish and humans lack.' });
  const dots = [];
  for (let i = 0; i < 40; i++) { const a = i * 2.4; const t = 0.01 + (i % 8) * 0.012; const e = env(t); dots.push(G.sphere(0.08, 5, 4).translate(X(t) + 0.0, CY + 5.6 * e * 0.55 * Math.sin(a) * 0.8, 4.0 * e * 0.92 * Math.cos(a))); }
  b.add(amp, G.merge(dots), b.std('#1a1a1c', { rough: 0.4, name: 'ampulla' }));

  const eye = b.part('eyes', b.root, { label: 'Eyes', info: 'A shark\'s eye is black and round, with a mirror layer behind the retina, the tapetum, which doubles the light caught in dim water. The great white rolls its eyes back as it bites, a skin-like membrane covers them, since it has no eyelids. Sharks see in dim light well, but probably not colour.' });
  for (const s of [-1, 1]) b.add(eye, G.sphere(0.55, 12, 10), b.std('#0a0a0c', { rough: 0.1, coat: 1, name: 'eye' }), { p: [X(0.085), CY + 1.4, s * 3.0] });

  const gs = b.part('gill_slits', b.root, { label: 'Gill slits', info: 'Five slits on each side, in front of the pectoral fins. Water enters the mouth, passes over the gills inside, and goes out through the slits. A great white has to swim to push water over its gills, and drowns if it is held still, though some sharks pump water.' });
  const slits = [];
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const t = 0.19 + i * 0.022; slits.push(G.box(0.1, 3.1 * env(t) * 0.8, 0.14).translate(X(t), CY + 0.3, s * 3.98 * env(t) * 0.98)); }
  b.add(gs, G.merge(slits), b.std('#2a2a2e', { rough: 0.6, name: 'gill_slit' }));

  const jaw = b.moving('lower_jaw', b.root, { at: [X(0.1), bot(0.09) + 0.9, 0], label: 'Jaws and teeth', info: 'The jaws are not fixed to the skull, they hang from it on loose cartilage, and can be shot forward when they bite. The teeth are triangular blades with saw edges, 5 to 7 cm long, in about 7 rows, and when one falls out it is replaced by the next row, so a shark can use 20,000 teeth in its life. The bite of a great white is about 1.8 tonnes of force.' });
  const teethGeo = (s0, row) => { const arr = []; for (let i = 0; i < 12; i++) { const a = -1.15 + (i / 11) * 2.3; arr.push(G.at(G.cone(0.22, 0.55, 4), { p: [X(0.075) + Math.cos(a) * 1.9 + 0.5 * (row - 1), s0, Math.sin(a) * 2.1], r: [0, 0, s0 > 0 ? Math.PI : 0] })); } return G.merge(arr); };
  b.add(jaw.part, G.merge([G.at(G.rbox(4.4, 0.7, 4.6, 0.3), { p: [X(0.075) - 0.2, bot(0.09) + 0.2, 0] })]), b.std('#e8e4d8', { rough: 0.5, coat: 0.3, name: 'jaw' }));
  b.add(jaw.part, teethGeo(bot(0.09) + 0.75, 1), b.std('#f2ecd8', { rough: 0.25, coat: 0.6, name: 'tooth' }));
  const up = b.part('upper_jaw_teeth', b.root, { label: 'Upper teeth', info: 'The upper teeth are broad and serrated to cut flesh, whereas the lower teeth are narrow, to hold. The shark shakes its head from side to side, and the serrated edge saws off a mouthful.' });
  b.add(up, teethGeo(bot(0.09) + 1.25, 1).translate(0, 0, 0), b.std('#f2ecd8', { rough: 0.25, coat: 0.6, name: 'tooth' }));

  const dors = b.part('dorsal_fin', b.root, { label: 'Dorsal fin', info: 'The big triangular fin on the back, stiff, not folding. It keeps the shark upright, like the keel of a boat, and prevents it from rolling. It has no bones in it, only fibres of cartilage and a skin.' });
  b.add(dors, G.at(fin(G, [[3.4, 0], [-0.6, 7.4], [-2.2, 7.6], [-3.4, 0]], 0.5), { p: [X(0.34), top(0.34) - 0.4, 0] }), gray);
  const pel = b.part('pelvic_and_anal_fins', b.root, { label: 'Pelvic and anal fins', info: 'Small fins behind the belly. The pelvic fins steady the shark, and in males they have claspers, rods that deliver the sperm. The single anal fin on the underside keeps it steady like a rudder.' });
  b.add(pel, G.merge([G.at(fin(G, [[2.2, 0], [-1.4, -2.2], [-2.4, 0]], 0.3), { p: [X(0.58), bot(0.58) + 0.3, 1.3], r: [0.5, 0, 0] }), G.at(fin(G, [[2.2, 0], [-1.4, -2.2], [-2.4, 0]], 0.3), { p: [X(0.58), bot(0.58) + 0.3, -1.3], r: [-0.5, 0, 0] }), G.at(fin(G, [[1.2, 0], [-0.8, -1.6], [-1.6, 0]], 0.3), { p: [X(0.7), bot(0.7) + 0.2, 0] })]), gray);
  const pecs = [];
  for (const s of [-1, 1]) {
    const px = X(0.255);
    const py = CY - 3.2;
    const mv = b.moving(s > 0 ? 'left_pectoral_fin' : 'right_pectoral_fin', b.root, { at: [px, py, s * 3.6], label: s > 0 ? 'Left pectoral fin' : 'Right pectoral fin', info: 'The big front fins, like wings. They are held out stiff, and lift the front of the body, like the wings of a plane, since a shark is heavier than water. The fins can be tilted to steer, to rise and to dive. They match the arms of a person, since both have the same type of bones in the fin.' });
    b.add(mv.part, G.at(fin(G, [[2.2, 0], [-1.0, -6.4], [-3.6, -6.0], [-2.8, 0]], 0.4), { p: [px, py, s * 3.6], r: [s * 1.1, 0, 0] }), gray);
    pecs.push(mv.pivot);
  }
  const cx = X(0.95);
  const tail = b.moving('caudal_fin', b.root, { at: [cx, CY, 0], label: 'Tail (caudal fin)', info: 'A crescent tail whose upper lobe is longer than the lower, called heterocercal, because the spine bends up into it. It beats from side to side and drives the shark forward at up to 40 km/h in a short burst. The shape pushes the water down and back, and so lifts the tail while the pectoral fins lift the head.' });
  b.add(tail.part, G.at(fin(G, [[2.0, 0.4], [-2.0, 8.6], [-4.4, 8.0], [-2.6, 0.2], [-3.4, -4.4], [-1.2, -4.8], [1.6, -0.8]], 0.5), { p: [cx - 0.4, CY, 0] }), gray);

  // Inside
  const cart = b.part('cartilage_skeleton', b.root, { label: 'Cartilage skeleton', info: 'A shark has no bones. The whole skeleton is of cartilage, the same flexible material as the tip of your nose. It is lighter than bone, and in places is strengthened with tiny crystals. The vertebrae run to the tip of the tail, and the jaw and skull are cartilage boxes. A shark skeleton does not usually fossilise, and what we find are mostly teeth.' });
  const vs = [];
  for (let i = 0; i < 30; i++) { const t = 0.11 + i * 0.0285; const e = env(t); vs.push(G.cyl(0.5 * Math.max(e, 0.3), 0.5 * Math.max(e, 0.3), 0.8, 8).rotateZ(Math.PI / 2).translate(X(t), CY + 1.0 * e, 0)); vs.push(G.cone(0.09, 1.2 * e + 0.3, 4).translate(X(t), CY + 1.0 * e + 0.5 + 0.6 * e, 0)); }
  vs.push(G.at(G.rbox(5.4, 2.0, 3.0, 0.8), { p: [X(0.075), CY + 0.5, 0] }));
  b.add(cart, G.merge(vs), b.std('#d8d0b8', { rough: 0.5, coat: 0.3, name: 'cartilage' }));
  const lv = b.part('liver', b.root, { label: 'Liver', info: 'A huge, oil-rich organ that can be a quarter of the weight of the shark. The oil, squalene, is lighter than water, so the liver acts as a float, in place of the swim bladder that a bony fish has. It also stores energy for long journeys without food.' });
  b.add(lv, G.merge([1, -1].map((s) => ell(G, 4.8, 1.3, 1.3).translate(X(0.4), CY - 1.4, s * 1.5))), b.std('#8a4a34', { rough: 0.4, coat: 0.45, name: 'liver' }));
  const ht = b.part('heart', b.root, { label: 'Heart', info: 'A two-chamber heart, S-shaped, at the base of the gills. Its single loop of blood goes to the gills first and then to the body, so the pressure is low, and the shark must keep swimming. Great whites are partly warm blooded, and keep the muscle and the brain 5 degrees warmer than the sea.' });
  b.add(ht, ell(G, 0.9, 0.8, 0.8), b.std('#c8202a', { rough: 0.4, coat: 0.5, name: 'heart' }), { p: [X(0.26), CY - 2.6, 0] });
  const gi = b.part('gills', b.root, { label: 'Gills', info: 'Five pairs of gill pouches behind the head, each with a comb of red filaments that take oxygen from the water that passes. The blood and the water flow in opposite directions, which lets nearly all the oxygen be taken out.' });
  b.add(gi, G.merge([1, -1].flatMap((s) => [0, 1, 2, 3, 4].map((k) => ell(G, 0.14, 1.6, 0.9).translate(X(0.19 + k * 0.022), CY - 0.2, s * 2.0)))), b.std('#d63a3a', { rough: 0.5, name: 'gill' }));
  const gut = b.part('spiral_gut', b.root, { label: 'Stomach and spiral valve', info: 'A stretchy J-shaped stomach for big meals of seal, fish and carrion, which can digest a whole fish and take days to digest it, and a short intestine, with a spiral valve inside it like a corkscrew staircase. The spiral gives a long surface for absorbing food in a short tube.' });
  b.add(gut, limb(G, [[X(0.3), CY - 2.0, 0], [X(0.42), CY - 3.4, 0.4], [X(0.52), CY - 2.4, -0.4], [X(0.62), CY - 3.0, 0.2]], 1.0, 0.7, { seg: 16, radial: 10 }), b.std('#e0a0a0', { rough: 0.4, coat: 0.5, name: 'gut' }));

  b.clip('swim', [
    { node: tail.pivot, rotate: Array.from({ length: 9 }, (_, i) => [i * 0.25, [0, Math.sin((i * Math.PI) / 2) * 0.45, 0]]) },
    ...pecs.map((n, k) => ({ node: n, rotate: Array.from({ length: 9 }, (_, i) => [i * 0.25, [0, 0, (k ? 1 : -1) * 0.12 * Math.sin((i * Math.PI) / 2)]]) })),
  ]);
  b.clip('bite', [{ node: jaw.pivot, rotate: [[0, [0, 0, 0]], [0.5, [0, 0, -0.5]], [1.0, [0, 0, -0.5]], [1.5, [0, 0, 0]]] }]);
  b.clip('fins', pecs.map((n, k) => ({ node: n, rotate: [[0, [0, 0, 0]], [0.7, [0, 0, (k ? 1 : -1) * 0.5]], [1.4, [0, 0, 0]], [2.1, [0, 0, (k ? -1 : 1) * 0.3]], [2.8, [0, 0, 0]]] })));
}

const shell = ['part_skin', 'part_lateral_line', 'part_gill_slits', 'part_ampullae', 'part_eyes', 'part_pelvic_and_anal_fins', 'part_upper_jaw_teeth', 'part_lower_jaw'];
export const actions = [
  { id: 'swim', label: 'Swim', description: 'The tail sweeps from side to side, and the pectoral fins tilt a little, which pushes the shark forward. A great white cruises at about 3 km/h, and can burst to 40.', parts: ['part_caudal_fin', 'part_left_pectoral_fin', 'part_right_pectoral_fin'], durationSec: 2, loop: true, reversible: true },
  { id: 'bite', label: 'Open the jaws', description: 'The lower jaw drops open to show the rows of serrated teeth, and snaps shut. In a real bite the jaws also shoot forward.', parts: ['part_lower_jaw', 'part_upper_jaw_teeth'], durationSec: 1.5, loop: false, reversible: true },
  { id: 'fins', label: 'Tilt the fins', description: 'The two pectoral fins tilt up and down together, which steers the shark up and down in the water.', parts: ['part_left_pectoral_fin', 'part_right_pectoral_fin'], durationSec: 2.8, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the shark open', description: 'Cuts away the skin of one side, the teeth and the fins to show the cartilage skeleton, the oily liver, the heart, the gills and the stomach.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
];
