// Digital pH meter with a probe in a beaker, metres.
export const meta = { grade: '9-12', description: 'A bench pH meter with a screen, a glass probe on an arm, and a beaker of solution. Lower the probe into the liquid and the screen shows its pH, which is more exact than indicator paper.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const body = b.part('meter_body', root, { label: 'Meter', info: 'The electronics. It measures the tiny voltage between the probe and its reference, and turns it into a pH value.' });
  b.add(body, G.rbox(0.16, 0.05, 0.12, 0.008), b.std('#d9dde2', { rough: 0.4, coat: 0.5, name: 'meter' }), { p: [-0.1, 0.025, -0.02] });
  for (const x of [-0.14, -0.1, -0.06]) b.add(body, G.rcyl(0.007, 0.004, 0.001, 12), b.std('#2f3540', { rough: 0.5, name: 'key' }), { p: [x, 0.052, 0.015] });
  const screen = b.part('display', root, { label: 'Display', info: 'Shows the pH. A reading of 7 is neutral, below 7 is acid and above 7 is base.' });
  b.add(screen, G.rbox(0.1, 0.03, 0.004, 0.001), b.std('#0f2a20', { rough: 0.3, name: 'screen' }), { p: [-0.1, 0.07, 0.036], r: [-0.3, 0, 0] });
  b.add(screen, G.text('7.00 PH', { size: 0.014, depth: 0.001, weight: 0.0022 }), b.std('#7affb0', { emissive: '#40ff90', rough: 0.4, name: 'digits' }), { p: [-0.1, 0.0655, 0.0385], r: [-0.3, 0, 0] });
  b.add(body, G.rbox(0.17, 0.03, 0.1, 0.006), b.std('#2f3540', { rough: 0.5, name: 'back' }), { p: [-0.1, 0.07, -0.05] });
  const post = b.part('probe_stand', root, { label: 'Probe stand', info: 'A rod with an arm that holds the probe above the beaker.', fixed: true });
  b.add(post, G.cyl(0.006, 0.006, 0.26, 10), 'steel', { p: [0.05, 0.13, -0.04] });
  b.add(post, G.rbox(0.14, 0.014, 0.1, 0.004), 'iron', { p: [0.1, 0.007, -0.04] });
  const pr = b.moving('probe', root, { at: [0.12, 0.25, 0], label: 'Probe', info: 'A glass electrode. The thin glass bulb at the tip makes a small voltage that depends on the acidity of the liquid. It must always be kept wet and rinsed between samples.' });
  b.add(pr.part, G.cyl(0.0075, 0.0075, 0.14, 12), b.std('#aab6c2', { rough: 0.3, coat: 0.4, name: 'probe_body' }), { p: [0.12, 0.2, 0] });
  b.add(pr.part, G.sphere(0.0075, 12, 8), b.mat('glass'), { p: [0.12, 0.128, 0] });
  b.add(pr.part, G.cyl(0.0035, 0.0035, 0.14, 8), 'steel', { p: [0.085, 0.265, -0.02], r: [0, 0, Math.PI / 2] });
  const bk = b.part('beaker', root, { label: 'Beaker', info: 'Holds the solution to be measured.' });
  const R = 0.034;
  b.add(bk, G.profile([[0, 0.016], [R - 0.003, 0.016], [R, 0.019], [R + 0.001, 0.1], [R + 0.0045, 0.106]], { seg: 32 }), b.mat('glass!'), { p: [0.12, 0, 0] });
  const liq = b.part('solution', root, { label: 'Solution', info: 'The liquid being tested, here a neutral solution.' });
  b.add(liq, G.profile([[0, 0.018], [R - 0.0035, 0.018], [R - 0.0025, 0.07], [0, 0.07]], { seg: 28 }), b.mat('liquid:#8fc6ee'), { p: [0.12, 0, 0] });
  b.clip('dip_probe', [{ node: pr.pivot, move: [[0, [0, 0, 0]], [1.2, [0, -0.1, 0]], [3.4, [0, -0.1, 0]], [4.6, [0, 0, 0]]] }]);
}

export const actions = [
  { id: 'dip_probe', label: 'Dip the probe', description: 'The probe is lowered into the solution, waits for the reading to settle and is lifted out again.', parts: ['part_probe', 'part_solution', 'part_display'], durationSec: 4.6, loop: false, reversible: true },
  { id: 'read_ph', label: 'Read the display', description: 'Points at the screen: 7 is neutral, lower numbers are acid and higher are base.', parts: ['part_display'], durationSec: 1.5, loop: false, reversible: true, effects: [{ id: 'label_pop', part: 'part_display' }, { id: 'glow_pulse', part: 'part_display' }] },
];
