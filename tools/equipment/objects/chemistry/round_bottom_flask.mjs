import { roundBottomProfile } from '../../lab.mjs';
import { glassWall, liquidIn } from '../../recipes.mjs';

// Round-bottom flask in a cork ring, metres.
export const meta = { grade: '9-12', description: 'A round-bottom flask on a cork ring with a rubber stopper. The round shape spreads heat and pressure evenly, so it can be heated hard or put under vacuum. Swirl the liquid or lift out the stopper.' };

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const R = 0.07;
  const prof = roundBottomProfile(R);
  const top = prof.at(-1)[1];
  const ring = b.part('cork_ring', root, { label: 'Cork ring', info: 'A ring of cork or plastic that holds the round bottom steady, because a round flask would roll away on a bench.', fixed: true });
  b.add(ring, G.at(G.torus(0.045, 0.014, 10, 32), { r: [Math.PI / 2, 0, 0] }), 'cork', { p: [0, 0.014, 0] });
  const flask = b.part('flask', root, { label: 'Flask', info: 'Thin borosilicate glass, the same thickness everywhere, so it heats evenly and does not crack. A sphere is also the strongest shape for a vacuum.' });
  glassWall(b, flask, { profile: prof, at: [0, 0.026, 0], seg: 40 });
  const liquid = b.part('liquid', root, { label: 'Liquid', info: 'A pale blue solution filling about a third of the flask. A flask should never be more than half full when it is heated.' });
  liquidIn(b, liquid, { profile: prof, h: top, color: '#7ab6e0', level: 0.3, at: [0, 0.026, 0], seg: 40 });
  const stop = b.moving('stopper', root, { at: [0, 0.026 + top, 0], label: 'Stopper', info: 'A rubber bung that closes the neck. Always take it out before heating a closed flask, or the pressure can burst the glass.' });
  b.add(stop.part, G.cyl(0.0165, 0.0135, 0.026, 18), 'rubber', { p: [0, 0.026 + top - 0.012, 0] });
  b.clip('remove_stopper', [{ node: stop.pivot, move: [[0, [0, 0, 0]], [0.6, [0.03, 0.07, 0]], [1.4, [0.03, 0.07, 0]]] }]);
}

export const actions = [
  { id: 'swirl', label: 'Swirl', description: 'The liquid sloshes round the curved bottom of the flask.', parts: ['part_liquid', 'part_flask'], durationSec: 1.6, loop: true, reversible: true, effects: [{ id: 'liquid_wave', part: 'part_liquid' }] },
  { id: 'remove_stopper', label: 'Remove the stopper', description: 'The rubber stopper lifts out of the neck. Always do this before heating.', parts: ['part_stopper'], durationSec: 1.4, loop: false, reversible: true },
];
