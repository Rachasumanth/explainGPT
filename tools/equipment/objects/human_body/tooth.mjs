import { noise3 } from '../../kit.mjs';
import { mix } from '../../anatomy.mjs';

// A lower molar in a section of jaw, one unit is a millimetre (the tooth is about 25 mm from crown to root tip). The
// layers are nested shells, enamel over dentin over the pulp, and the cutaway opens them all.
export const meta = {
  grade: '6-8',
  unit: 0.001,
  description: 'A molar in the jaw, with enamel, dentin, pulp, nerve, root, gum and bone. Cut it open, watch a cavity eat through the enamel, fill it, and follow the pain signal along the nerve.',
};

const CEJ = 17;

export async function build(b) {
  const { G } = b;
  const nz = noise3(61);
  const root = b.root;

  // Crown outline as a lathe, then squared a little and given four cusps and a groove between them.
  const crownProfile = (shrink, top) => [[0, top], [Math.max(0.5, 3.4 - shrink), top - 0.5], [4.9 - shrink, CEJ + 7.4 - shrink], [5.3 - shrink, CEJ + 4.2], [5.0 - shrink, CEJ + 2], [4.4 - shrink, CEJ]];
  const cusps = [[2.3, 2.2], [-2.3, 2.2], [2.3, -2.2], [-2.3, -2.2]];
  const crown = (shrink, top, k) => G.displace(G.profile(crownProfile(shrink, top), { seg: 40, smooth: 4 }), (x, y, z) => {
    let d = 0;
    for (const [cx, cz] of cusps) d += 1.4 * k * Math.exp(-(((x - cx) ** 2 + (z - cz) ** 2) / 2.6));
    d -= 0.7 * k * (Math.exp(-((x / 0.4) ** 2)) + Math.exp(-((z / 0.4) ** 2))) * (y > CEJ + 6.5 ? 1 : 0);
    return d + nz(x, y, z) * 0.04;
  });
  const TOP = CEJ + 8.8;

  const enamel = b.part('enamel', root, { label: 'Enamel', info: 'The hard white coat on the crown. It is the hardest material in the body, harder than steel files, but acid from bacteria can dissolve it.' });
  const eg = crown(0, TOP, 1);
  G.paint(eg, (x, y) => mix([0.93, 0.92, 0.86], [0.98, 0.98, 0.95], Math.min(1, Math.max(0, (y - CEJ) / 8))));
  b.add(enamel, G.at(eg, { s: [1.1, 1, 0.95] }), b.std('#ffffff', { rough: 0.2, coat: 0.7, alpha: 0.96, double: true, name: 'enamel' }));

  const dentin = b.part('dentin', root, { label: 'Dentin', info: 'The yellowish layer under the enamel, the bulk of the tooth. It is softer and is full of microscopic tubes that lead towards the nerve, which is why a worn tooth is sensitive to cold.' });
  b.add(dentin, G.at(crown(1.6, TOP - 1.7, 0.6), { s: [1.1, 1, 0.95] }), b.std('#e8cf93', { rough: 0.5, coat: 0.2, double: true, name: 'dentin' }));
  // Roots: two curved cones, fixed together under the crown.
  const rootGeo = (s, shrink, ext) => G.sweep([[s * 1.7, CEJ + 0.4, 0], [s * 2.5, 12, 0.2], [s * 3.1, 7.5, 0.1], [s * 2.6 + s * ext, 3.4, 0]], (t) => 2.5 - shrink - 1.7 * t * (1 + ext * 0.3), { seg: 16, radial: 14 });
  const cem = b.part('cementum', root, { label: 'Cementum and root', info: 'A thin bony layer that covers the root. Fibres run from it into the jaw bone and hold the tooth in its socket like springs.' });
  b.add(cem, G.profile([[4.4, CEJ + 0.1], [4.2, 14], [3.6, 11]], { seg: 24, smooth: 2 }), b.std('#d9b778', { rough: 0.6, double: true, name: 'cementum' }), { s: [1.1, 1, 0.95] });
  for (const s of [-1, 1]) b.add(cem, rootGeo(s, 0, 0), b.std('#d9b778', { rough: 0.6, name: 'cementum' }));
  for (const s of [-1, 1]) b.add(dentin, rootGeo(s, 0.5, 0), b.std('#e8cf93', { rough: 0.5, coat: 0.2, name: 'root_dentin' }));

  // Pulp: a chamber in the crown and a canal down each root.
  const pulp = b.part('pulp', root, { label: 'Pulp', info: 'Soft tissue in the middle of the tooth, with nerves and blood vessels. It keeps the dentin alive and tells you when something is wrong.' });
  b.add(pulp, G.blob(1, { seed: 4, amp: 0.05, ws: 22, hs: 16, squash: [3.0, 2.4, 2.6] }), b.std('#e87a8a', { rough: 0.45, coat: 0.3, name: 'pulp' }), { p: [0, CEJ + 2.9, 0] });
  for (const [cx, cz] of cusps) b.add(pulp, G.cone(0.55, 2.4, 8), b.std('#e87a8a', { rough: 0.45, coat: 0.3, name: 'pulp' }), { p: [cx * 0.6, CEJ + 5.4, cz * 0.55] });
  for (const s of [-1, 1]) b.add(pulp, G.sweep([[s * 1.5, CEJ + 1.4, 0], [s * 2.3, 12, 0.2], [s * 2.9, 7.5, 0.1], [s * 2.6, 3.2, 0]], 0.55, { seg: 14, radial: 10 }), b.std('#e87a8a', { rough: 0.45, coat: 0.3, name: 'pulp' }));

  const nerve = b.part('nerve', root, { label: 'Nerve', info: 'A nerve enters each root through a tiny hole at the tip. It carries pain and temperature signals to the brain, so a toothache means the pulp is irritated or infected.' });
  for (const s of [-1, 1]) b.add(nerve, G.sweep([[s * 2.6, 0.8, 0], [s * 2.55, 3.2, 0], [s * 2.9, 7.5, 0.1], [s * 2.3, 12, 0.2], [s * 1.4, CEJ + 1.6, 0]], 0.24, { seg: 20, radial: 8 }), b.std('#f2d44a', { rough: 0.4, name: 'nerve' }));
  const vessels = b.part('blood_vessels', root, { label: 'Blood vessels', info: 'An artery brings blood to feed the pulp and a vein takes it away. When these are cut off, the tooth slowly dies.' });
  for (const s of [-1, 1]) {
    b.add(vessels, G.sweep([[s * 2.9 + 0.35, 0.8, 0.3], [s * 3.0 + 0.3, 3.2, 0.4], [s * 3.1, 7.5, 0.4], [s * 2.4, 12, 0.5], [s * 1.5, CEJ + 1.8, 0.4]], 0.18, { seg: 20, radial: 8 }), b.std('#c2282c', { rough: 0.4, name: 'artery' }));
    b.add(vessels, G.sweep([[s * 2.2 - 0.3, 0.8, -0.3], [s * 2.2 - 0.35, 3.2, -0.4], [s * 2.7, 7.5, -0.4], [s * 2.2, 12, -0.5], [s * 1.3, CEJ + 1.8, -0.4]], 0.15, { seg: 20, radial: 8 }), b.std('#3d56b8', { rough: 0.4, name: 'vein' }));
  }

  // Gum and bone
  const gum = b.part('gum', root, { label: 'Gum', info: 'Pink tissue that seals round the neck of the tooth. Gums that bleed when you brush are a sign of plaque building up at the edge.' });
  b.add(gum, G.profile([[4.2, 11.5], [4.45, CEJ + 1.4], [5.0, CEJ + 1.9], [5.7, CEJ + 1.3], [7.2, 15.2], [8.8, 13], [9.0, 11.5]], { seg: 40, smooth: 3, phiStart: Math.PI / 3, phiLen: (Math.PI * 4) / 3 }), b.std('#e07888', { rough: 0.4, coat: 0.5, double: true, name: 'gum' }), { s: [1.12, 1, 0.97] });
  const jaw = b.part('jawbone', root, { label: 'Jaw bone', info: 'The bone that holds the tooth. The roots sit in sockets in it. If the gums are diseased, the bone slowly shrinks and teeth loosen.' });
  const jg = G.profile([[0, 0], [8.8, 0], [9.4, 0.5], [9.4, 12.6], [8.9, 13.4], [0, 13.4]], { seg: 40, smooth: 2, phiStart: Math.PI / 3, phiLen: (Math.PI * 4) / 3 });
  G.paint(jg, (x, y, z) => mix([0.92, 0.82, 0.62], [0.8, 0.66, 0.46], Math.max(0, nz(x * 0.8, y * 0.8, z * 0.8))));
  b.add(jaw, G.at(jg, { s: [1.12, 1, 1] }), b.std('#ffffff', { rough: 0.8, double: true, name: 'jaw' }));
  b.add(jaw, G.at(G.profile([[0, 0.4], [8.2, 0.4], [8.5, 12.4], [0, 12.9]], { seg: 24, phiStart: Math.PI / 3, phiLen: (Math.PI * 4) / 3 }), { s: [1.12, 1, 1] }), b.std('#f2d9b0', { rough: 0.85, double: true, name: 'spongy_bone' }));

  // Decay and filling start collapsed at the top fissure and grow when the action runs.
  const cav = b.moving('cavity', root, { at: [1.0, TOP - 1.0, 0.2], label: 'Cavity', info: 'A hole made when bacteria turn sugar into acid. It starts in the enamel, which does not hurt, then reaches the dentin and finally the pulp.' });
  b.add(cav.part, G.blob(1.9, { seed: 8, amp: 0.1, ws: 16, hs: 12, squash: [1, 1.15, 0.9] }), b.std('#3a2414', { rough: 0.9, name: 'decay' }), { p: [1.0, TOP - 1.4, 0.2] });
  b.place(cav.pivot, { p: [1.0, TOP - 1.0, 0.2], s: 0.001 });
  const fill = b.moving('filling', root, { at: [1.0, TOP - 1.0, 0.2], label: 'Filling', info: 'A dentist drills out the decay and packs the hole with a hard material so bacteria cannot get in again.' });
  b.add(fill.part, G.at(G.blob(1.7, { seed: 9, amp: 0.06, ws: 16, hs: 12, squash: [1, 1.05, 0.9] }), { p: [1.0, TOP - 1.4, 0.2] }), 'silver', { p: [0, 0, 0] });
  b.place(fill.pivot, { p: [1.0, TOP - 1.0, 0.2], s: 0.001 });

  const one = [1, 1, 1];
  const none = [0.001, 0.001, 0.001];
  b.clip('decay', [{ node: cav.pivot, scale: [[0, none], [2.2, one]] }]);
  b.clip('filling', [
    { node: cav.pivot, scale: [[0, one], [1.4, one]] },
    { node: fill.pivot, scale: [[0, none], [0.6, none], [1.6, one]] },
  ]);
}

const nervePath = [[2.6, 0.8, 0], [2.55, 3.2, 0], [2.9, 7.5, 0.1], [2.3, 12, 0.2], [1.4, 18.6, 0], [0.4, 20.5, 0], [0.8, 22, 0.2]].map(([x, y, z]) => [x * 0.001, y * 0.001, z * 0.001]);
const shell = ['part_enamel', 'part_dentin', 'part_cementum', 'part_gum', 'part_jawbone'];

export const actions = [
  { id: 'cutaway', label: 'Cutaway', description: 'Opens the enamel, dentin, root, gum and bone to show the pulp, the nerve and the blood vessels inside.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.4, loop: false, reversible: true },
  { id: 'decay', label: 'Decay', description: 'A cavity grows on the biting surface, through the hard enamel and into the dentin underneath.', parts: ['part_cavity', 'part_enamel', 'part_dentin'], durationSec: 2.2, loop: false, reversible: true },
  { id: 'filling', label: 'Fill the cavity', description: 'The dentist packs the cavity with a metal filling, which seals it and restores the biting surface.', parts: ['part_cavity', 'part_filling'], durationSec: 1.6, loop: false, reversible: true },
  { id: 'pain_signal', label: 'Pain signal', description: 'Dots run up the nerve from the jaw into the pulp, the route a signal takes when a tooth is sensitive.', parts: ['part_nerve', 'part_pulp'], durationSec: 2, loop: true, reversible: true, effects: [{ id: 'electron_flow', part: 'part_nerve', params: { path: nervePath, speed: 0.012 } }] },
];
