import { rng } from '../../kit.mjs';

// Bohr model of a carbon atom, one unit is a ten-billionth of a metre (one angstrom), on a small stand.
export const meta = {
  grade: '6-8',
  unit: 1e-10,
  description: 'A carbon atom as a nucleus of six protons and six neutrons with six electrons in two shells. Spin the electrons, knock one loose, and label the charges.',
};

const SCALE = 1;

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const rand = rng('atom');
  const Y = 2.2;
  const stand = b.part('stand', root, { label: 'Stand', info: 'A base that holds the model up. A real atom has no stand and no hard edges.', fixed: true });
  b.add(stand, G.rcyl(1.6, 0.18, 0.04, 36), 'iron', { p: [0, 0.09, 0] });
  b.add(stand, G.cyl(0.07, 0.07, Y - 0.2, 10), 'steel', { p: [0, (Y - 0.2) / 2 + 0.18, 0] });

  const spots = [];
  for (let i = 0; i < 12; i++) { const a = Math.acos(1 - (2 * (i + 0.5)) / 12); const t = i * 2.4; spots.push([Math.sin(a) * Math.cos(t) * 0.17, Math.cos(a) * 0.17, Math.sin(a) * Math.sin(t) * 0.17]); }
  const protons = b.part('protons', root, { label: 'Protons', info: 'Six particles with a positive charge. The number of protons is the atomic number, and it decides which element the atom is.' });
  const neutrons = b.part('neutrons', root, { label: 'Neutrons', info: 'Six particles with no charge. They hold the nucleus together and add to its mass.' });
  spots.forEach(([x, y, z], i) => b.add(i % 2 ? neutrons : protons, G.sphere(0.115, 20, 14), i % 2 ? b.std('#9aa0a8', { rough: 0.4, coat: 0.5, name: 'neutron' }) : b.std('#d6453d', { rough: 0.35, coat: 0.6, name: 'proton' }), { p: [x, Y + y, z] }));

  const shell = (name, label, info, r, tilt) => {
    const part = b.part(name, root, { label, info });
    b.add(part, G.torus(r, 0.012, 6, 90), b.std('#8fb4d8', { rough: 0.4, metal: 0.6, name: 'shell' }), { p: [0, Y, 0], r: [Math.PI / 2 + tilt[0], tilt[1], 0] });
    return part;
  };
  shell('shell_1', 'First shell', 'The shell nearest the nucleus. It holds up to two electrons.', 0.62, [0, 0]);
  shell('shell_2', 'Second shell', 'The next shell out. It holds up to eight electrons, and carbon has four in it.', 1.05, [0, 0]);

  const eKit = (name, label, info, r, n, tilt) => {
    const spin = b.group(`pivot_${name}`, root, { p: [0, Y, 0], r: [tilt, 0, 0] });
    const part = b.part(name, spin, { label, info });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      b.add(part, G.sphere(0.075, 18, 12), b.std('#3b73d1', { emissive: '#1f4fb0', rough: 0.3, coat: 0.5, name: 'electron' }), { p: [Math.cos(a) * r, 0, Math.sin(a) * r] });
    }
    return spin;
  };
  const e1 = eKit('inner_electrons', 'Inner electrons', 'Two electrons with a negative charge, close to the nucleus and held tightly.', 0.62, 2, 0.0);
  const e2 = eKit('outer_electrons', 'Outer electrons', 'Four electrons in the outer shell. They decide how carbon joins with other atoms, and they are the ones that can be shared or lost.', 1.05, 4, 0.0);
  b.place(e2, { p: [0, Y, 0], r: [0.35, 0, 0] });
  b.place(b.doc.getRoot().listNodes().find((n) => n.getName() === 'pivot_inner_electrons'), { p: [0, Y, 0], r: [-0.3, 0, 0] });
  const loose = b.moving('loose_electron', root, { at: [1.05, Y, 0], label: 'Free electron', info: 'An electron that has left the atom. The atom is left with a positive charge and is called an ion.' });
  b.add(loose.part, G.sphere(0.075, 18, 12), b.std('#7fc0ff', { emissive: '#3b8fff', alpha: 0.8, name: 'free_e' }), { p: [1.05, Y, 0] });
  b.place(loose.pivot, { p: [1.05, Y, 0], s: 0.001 });

  const turns = (n, T) => Array.from({ length: n * 4 + 1 }, (_, k) => [(k / (n * 4)) * T, [0, (k / (n * 4)) * n * Math.PI * 2, 0]]);
  b.clip('orbit', [{ node: e1, rotate: turns(6, 6) }, { node: e2, rotate: turns(3, 6) }]);
  b.clip('ionize', [{ node: loose.pivot, scale: [[0, [0.001, 0.001, 0.001]], [0.3, [1, 1, 1]], [2.4, [1, 1, 1]]], move: [[0, [0, 0, 0]], [0.3, [0, 0, 0]], [2.4, [2.6, 0.8, 0.6]]] }]);
}

export const actions = [
  { id: 'orbit', label: 'Orbit', description: 'The electrons circle the nucleus, the inner pair quickly and the outer four more slowly.', parts: ['part_inner_electrons', 'part_outer_electrons'], durationSec: 2, loop: true, reversible: true },
  { id: 'ionize', label: 'Lose an electron', description: 'An electron is knocked out of the outer shell and leaves, so the atom becomes a positive ion.', parts: ['part_loose_electron', 'part_outer_electrons'], durationSec: 2.4, loop: false, reversible: true },
  { id: 'show_charges', label: 'Show charges', description: 'Label the protons, neutrons and electrons to compare their charges.', parts: ['part_protons', 'part_neutrons', 'part_inner_electrons'], durationSec: 1, loop: true, reversible: true, effects: [{ id: 'label_pop', part: 'part_protons' }, { id: 'label_pop', part: 'part_neutrons' }, { id: 'label_pop', part: 'part_inner_electrons' }] },
];
