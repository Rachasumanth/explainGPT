// A ceramic piggy bank, one unit is a centimetre: 20 cm long, 15 cm tall, facing +X. A slot on the back takes coins, a stopper under the belly
// lets them out. The body is a shell, so it can be cut to show the coins inside.
export const meta = {
  grade: 'K-2',
  unit: 0.01,
  description: 'A pink ceramic pig with a snout, two ears, four short legs, a curly tail, a coin slot on its back and a rubber stopper underneath. Drop a coin through the slot, shake the bank to hear the coins, or cut it open to see the savings inside.',
};

export async function build(b) {
  const { G } = b;
  const pink = b.std('#e8849e', { rough: 0.5, coat: 0.3, double: true, name: 'pig_glaze' });
  const pinkDark = b.std('#d96a88', { rough: 0.5, coat: 0.3, name: 'pig_glaze_dark' });
  const body = b.part('body', b.root, { label: 'Body', info: 'A hollow ceramic body, made in a mould and then glazed. The glaze is a thin glass layer melted onto the clay in a hot oven, called a kiln, which makes the surface shiny and waterproof.' });
  b.add(body, G.blob(1, { seed: 3, amp: 0.02, ws: 36, hs: 24, squash: [10, 6.7, 6.4] }), pink, { p: [0, 8.5, 0] });
  const slot = b.part('slot', b.root, { label: 'Coin slot', info: 'A thin slit in the back, just wide enough for a coin on its edge. Coins fall in easily but are hard to shake out again, which is the idea: it helps you save.' });
  b.add(slot, G.rbox(4.2, 0.3, 0.55, 0.12), b.std('#4a1f2c', { rough: 0.8, name: 'slot' }), { p: [-0.5, 15.12, 0] });
  const snout = b.part('snout', b.root, { label: 'Snout', info: 'A short round nose with two nostrils. Pigs have a strong sense of smell and use the snout to dig for food.' });
  b.add(snout, G.rcyl(2.2, 2.4, 0.6, 24).rotateZ(Math.PI / 2), pinkDark, { p: [10.6, 8.4, 0] });
  b.add(snout, G.merge([-0.8, 0.8].map((z) => G.sphere(0.35, 8, 6).translate(11.85, 8.4, z))), b.std('#7a2f46', { rough: 0.8, name: 'nostril' }));
  const eyes = b.part('eyes', b.root, { label: 'Eyes', info: 'Two small black eyes painted on before the glaze.' });
  b.add(eyes, G.merge([-3.1, 3.1].map((z) => G.sphere(0.5, 10, 8).translate(8.4, 11.2, z))), b.std('#1a1a1e', { rough: 0.3, coat: 0.6, name: 'eye' }));
  const ears = b.part('ears', b.root, { label: 'Ears', info: 'Two pointed ears that flop forward. They are moulded in one piece with the body.' });
  b.add(ears, G.merge([-1, 1].map((s) => G.cone(1.4, 2.4, 4).rotateZ(-0.9).rotateX(s * 0.35).translate(6.6, 13.9, s * 3.5))), pinkDark);
  const legs = b.part('legs', b.root, { label: 'Legs', info: 'Four short legs that hold the body off the table. The belly is wide so the bank does not tip over.' });
  b.add(legs, G.merge([[-5.5, -3.4], [-5.5, 3.4], [5, -3.2], [5, 3.2]].map(([x, z]) => G.rcyl(1.7, 3.2, 0.6, 16).translate(x, 1.6, z))), pinkDark);
  const tail = b.part('tail', b.root, { label: 'Curly tail', info: 'A little curl at the back, like a real pig has.' });
  b.add(tail, G.sweep(Array.from({ length: 24 }, (_, i) => { const t = i / 23; const a = t * Math.PI * 2.3; return [-9.4 - Math.sin(a) * 1.0 - t * 0.8, 9.7 + Math.cos(a) * 1.0 + t * 0.6, 0.0]; }), 0.38, { seg: 40, radial: 8 }), pinkDark);
  const stop = b.part('stopper', b.root, { label: 'Stopper', info: 'A rubber plug in the belly. You pull it out to get the coins back, since the slot is too thin for them to come out. Some banks have no stopper and have to be broken, which is where the saying comes from.' });
  b.add(stop, G.cyl(1.5, 1.5, 0.6, 20), b.std('#2a2d31', { rough: 0.9, name: 'rubber_plug' }), { p: [0, 3.0, 0] });
  const coins = b.part('coins', b.root, { label: 'Savings', info: 'Coins already inside. Each is a flat disc of metal. They pile up in the belly, and the more you save, the higher the pile.' });
  const gold = b.std('#d9a62e', { metal: 0.8, rough: 0.35, name: 'coin' });
  const silver = b.std('#c4c8cf', { metal: 0.8, rough: 0.35, name: 'coin_silver' });
  const pile = [[-2.5, 0.9, 1.2, 0.1], [-0.8, 0.9, -1, 0.5], [1.4, 0.95, 0.8, 0.3], [3, 1.0, -1.5, 0.2], [-1.5, 1.7, 0.1, 0.4], [0.6, 1.9, -0.4, 0.7], [2.2, 1.8, 1.2, 0.2], [-3.4, 1.6, -1.2, 0.5], [-0.3, 2.7, 0.5, 0.1]];
  pile.forEach(([x, y, z, tilt], i) => b.add(coins, G.cyl(1.4, 1.4, 0.25, 22), i % 3 === 0 ? silver : gold, { p: [x, 3.6 + y, z], r: [tilt * 0.4, i, tilt * 0.3] }));

  const coin = b.moving('dropped_coin', b.root, { at: [-0.5, 21, 0], label: 'Coin', info: 'A coin on its way into the slot. It goes in on its edge and then falls into the belly.' });
  b.add(coin.part, G.cyl(1.6, 1.6, 0.28, 24).rotateX(Math.PI / 2), gold, { p: [-0.5, 21, 0] });

  coin.pivot.setScale([0.001, 0.001, 0.001]);
  b.clip('drop_coin', [{ node: coin.pivot, move: [[0, [0, 0, 0]], [0.7, [0, -5.4, 0]], [1.0, [0, -9.5, 0]], [1.5, [0, -13, 0]]], scale: [[0, [0.001, 0.001, 0.001]], [0.15, [1, 1, 1]], [1.0, [1, 1, 1]], [1.1, [0.001, 0.001, 0.001]]] }]);
}

const shell = ['part_body', 'part_legs', 'part_snout', 'part_ears', 'part_tail', 'part_eyes'];
export const actions = [
  { id: 'drop_coin', label: 'Drop a coin in', description: 'A coin appears above the slot, goes in on its edge and falls into the pig, where it lands on the pile.', parts: ['part_dropped_coin', 'part_slot'], durationSec: 1.5, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'cutaway', label: 'Cut open', description: 'Cuts the pig in half from nose to tail so you can see the hollow body and the coins piled inside, with the stopper below them.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
