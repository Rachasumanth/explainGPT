// A flat-blade screwdriver turning a wood screw into a block, one unit is a centimetre. The screwdriver stands upright with its tip in the screw slot;
// the tool and screw turn together and the screw moves down 1 cm per turn, like the thread of a ramp wound round a nail. The handle is a shell for a cutaway.
export const meta = {
  grade: '3-5',
  unit: 0.01,
  description: 'A screwdriver with a fat grip, a steel shaft and a flat blade, set in the slot of a wood screw in a block of wood. Turn it and the screw winds itself into the wood. Cut the handle open to see the shaft inside it.',
};

const TURN_Y = 6;

export async function build(b) {
  const { G } = b;
  const block = b.part('wood_block', b.root, { label: 'Wooden block', info: 'A block of pine that the screw goes into. The thread of the screw cuts a spiral groove in the wood as it turns, and the wood fibres grip the thread so tightly that it takes real force to pull it out.', fixed: true });
  b.add(block, G.rbox(14, 5, 9, 0.4), b.std('#a9794a', { rough: 0.8, name: 'pine' }), { p: [0, 2.5, 0] });
  b.add(block, G.merge([G.box(14.02, 0.12, 9.02).translate(0, 1.2, 0), G.box(14.02, 0.12, 9.02).translate(0, 3.6, 0)]), b.std('#7e5530', { rough: 0.9, name: 'grain' }));

  const turn = b.moving('turning', b.root, { at: [0, 5, 0], label: 'Screwdriver and screw', info: 'The screwdriver and the screw turn as one piece, because the blade sits in the slot of the screw.' });
  const screw = b.part('screw', turn.part, { label: 'Screw', info: 'A steel screw: a head with a slot, and a shaft with a spiral ridge called a thread. The thread is an inclined plane wrapped round a rod. One turn of the screw moves it forward by the gap between neighbouring ridges, the pitch, so the screw is a very slow ramp that gives a big force.' });
  b.add(screw, G.cyl(1.35, 1.35, 0.45, 24), 'steel', { p: [0, TURN_Y - 0.2, 0] });
  b.add(screw, G.box(2.2, 0.3, 0.35), b.std('#2a2d31', { rough: 0.6, name: 'slot' }), { p: [0, TURN_Y + 0.0, 0] });
  const th = [];
  b.add(screw, G.cyl(0.55, 0.45, 3.2, 14), 'steel', { p: [0, TURN_Y - 2, 0] });
  for (let i = 0; i < 7; i++) th.push(G.torus(0.78, 0.13, 6, 16).rotateX(Math.PI / 2).translate(0, TURN_Y - 0.8 - i * 0.42, 0));
  b.add(screw, G.merge(th), b.std('#aeb4bb', { metal: 1, rough: 0.35, name: 'thread' }));

  const sd = b.part('screwdriver', turn.part, { label: 'Blade and shaft', info: 'A steel shaft that ends in a flat blade. The blade is hardened so it will not bend or slip out of the slot. The shaft is long so the tip reaches into small holes.' });
  b.add(sd, G.cyl(0.55, 0.55, 12, 12), b.std('#c9ced4', { metal: 1, rough: 0.35, name: 'shaft_steel' }), { p: [0, TURN_Y + 6, 0] });
  b.add(sd, G.box(1.9, 0.9, 0.3).translate(0, 0, 0), b.std('#c9ced4', { metal: 1, rough: 0.35, name: 'shaft_steel' }), { p: [0, TURN_Y + 0.6, 0] });
  const hand = b.part('handle', turn.part, { label: 'Handle', info: 'A fat plastic grip. Because it is much wider than the shaft, your hand turns it with a long lever arm: a small push at the edge of the handle becomes a strong twist at the narrow blade. This is the idea of a wheel and axle.' });
  b.add(hand, G.profile([[0.7, TURN_Y + 11], [1.6, TURN_Y + 11.2], [2.3, TURN_Y + 12.4], [2.7, TURN_Y + 15], [2.5, TURN_Y + 18.5], [1.6, TURN_Y + 19.6], [0, TURN_Y + 19.8]], { seg: 24, smooth: 3 }), b.std('#e0a806', { rough: 0.5, coat: 0.2, double: true, name: 'handle_plastic' }));
  b.add(hand, G.merge(Array.from({ length: 8 }, (_, i) => G.cyl(0.3, 0.3, 4.6, 8).translate(Math.cos((i / 8) * Math.PI * 2) * 2.5, TURN_Y + 15, Math.sin((i / 8) * Math.PI * 2) * 2.5))), b.std('#2a2d31', { rough: 0.9, name: 'handle_rib' }));
  b.add(hand, G.cyl(0.7, 0.7, 4, 10), b.std('#c9ced4', { metal: 1, rough: 0.35, name: 'shaft_steel' }), { p: [0, TURN_Y + 14, 0] });

  const T = 4;
  const n = 4;
  const keys = Array.from({ length: 17 }, (_, i) => i / 16);
  b.clip('drive_in', [{ node: turn.pivot, rotate: keys.map((u) => [u * T, [0, -u * n * Math.PI * 2, 0]]), move: keys.map((u) => [u * T, [0, -u * n * 0.42, 0]]) }]);
  b.clip('wiggle', [{ node: turn.pivot, rotate: [[0, [0, 0, 0]], [0.4, [0, -0.9, 0]], [0.8, [0, 0, 0]]] }]);
}

const shell = ['part_handle'];
export const actions = [
  { id: 'drive_in', label: 'Drive the screw in', description: 'The handle turns clockwise four times and the screw winds down into the wood, moving a little further each turn because of its thread.', parts: ['part_turning', 'part_screwdriver', 'part_screw', 'part_handle'], durationSec: 4, loop: false, reversible: true, params: { clipLoop: false } },
  { id: 'wiggle', label: 'Quarter turn', description: 'One short twist of the handle, to show the small push at the edge of the wide handle that makes the blade turn the screw.', parts: ['part_handle', 'part_screwdriver'], durationSec: 0.8, loop: true, reversible: true },
  { id: 'cutaway', label: 'Cut the handle open', description: 'Cuts the plastic handle in half to show the steel shaft that goes right down into it.', parts: shell, params: { shell, axis: 'z' }, durationSec: 1.2, loop: false, reversible: true },
];
