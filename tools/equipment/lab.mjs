import { rodGeo } from './chem.mjs';
import { glassWall, liquidIn, scaleMarks } from './recipes.mjs';

// Glassware shared by several chemistry objects, metres.

/** Conical (Erlenmeyer) flask profile, outside, bottom up. `k` scales it. */
export const flaskProfile = (k = 1) => [[0, 0], [0.046, 0], [0.0505, 0.004, 1], [0.0505, 0.008], [0.0165, 0.1], [0.0135, 0.109, 1], [0.0135, 0.128], [0.0165, 0.134], [0.0165, 0.138]].map(([r, y, c]) => [r * k, y * k, ...(c ? [c] : [])]);

export const BURETTE = { x: 0, top: 0.6, zero: 0.57, fifty: 0.24, stopcock: 0.215, tipY: 0.17, r: 0.0085, rodX: -0.08, rodZ: -0.03 };

/**
 * Stand, clamp, burette with its scale and liquid, stopcock and tip, standing on a base plate of height 0.016.
 * The liquid sits in a pivot anchored at its bottom, so scaling Y lowers the level from the top.
 */
export function buretteRig(b, { liquid = '#8fc7ea', level = 0.88 } = {}) {
  const { G } = b;
  const root = b.root;
  const B = BURETTE;
  const stand = b.part('stand', root, { label: 'Stand', info: 'A heavy base and a steel rod that hold the burette upright over the flask.', fixed: true });
  b.add(stand, G.rbox(0.24, 0.016, 0.15, 0.004), 'iron', { p: [0, 0.008, 0] });
  b.add(stand, G.cyl(0.006, 0.006, 0.6, 12), 'steel', { p: [B.rodX, 0.316, B.rodZ] });
  b.add(stand, G.rcyl(0.009, 0.01, 0.002, 14), 'steel', { p: [B.rodX, 0.618, B.rodZ] });

  const clamp = b.part('clamp', root, { label: 'Clamp', info: 'Holds the burette on the rod. The burette must hang straight so the scale reads correctly.', fixed: true });
  b.add(clamp, G.rbox(0.02, 0.026, 0.02, 0.004), 'iron', { p: [B.rodX, 0.5, B.rodZ] });
  b.add(clamp, rodGeo([B.rodX, 0.5, B.rodZ], [B.x - B.r - 0.003, 0.5, 0], 0.0035, 8), 'steel');
  b.add(clamp, G.at(G.torus(B.r + 0.0025, 0.0028, 8, 24), { r: [Math.PI / 2, 0, 0] }), 'steel', { p: [B.x, 0.5, 0] });

  const burette = b.part('burette', root, { label: 'Burette', info: 'A long glass tube with a scale, a tap at the bottom and a fine tip. It delivers liquid in measured amounts.' });
  const prof = [[0.004, B.stopcock + 0.012], [B.r - 0.002, B.stopcock + 0.03], [B.r, B.stopcock + 0.05], [B.r, B.top - 0.004], [B.r + 0.0012, B.top]];
  glassWall(b, burette, { profile: prof, seg: 28 });
  b.add(burette, G.profile([[0.0035, B.tipY], [0.003, B.stopcock - 0.014], [0.004, B.stopcock - 0.005]], { seg: 14 }), b.mat('glass!'));

  const scale = b.part('scale', root, { label: 'Scale', info: 'Marks every millilitre, zero at the top and fifty at the bottom. Reading the drop in level gives the volume that was delivered.' });
  scaleMarks(b, scale, { r: B.r + 0.0006, y0: B.fifty, y1: B.zero, n: 50, every: 5, long: 0.008, short: 0.0045, depth: 0.0005, numbers: ['50', '45', '40', '35', '30', '25', '20', '15', '10', '5', '0'], size: 0.0055 });

  const lPivot = b.group('pivot_titrant', root, { p: [B.x, B.stopcock + 0.03, 0] });
  const titrant = b.part('titrant', lPivot, { label: 'Titrant', info: 'The solution of known concentration. Its level drops as it is released, and the drop in level is the volume used.' });
  const h = (B.zero - (B.stopcock + 0.03)) * level;
  b.add(titrant, G.profile([[0, 0.001], [B.r - 0.0014, 0.001], [B.r - 0.0014, h], [0, h]], { seg: 24 }), b.mat(`liquid:${liquid}`));

  const sc = b.moving('stopcock', root, { at: [B.x, B.stopcock, 0], label: 'Stopcock', info: 'The tap. Handle across the tube is closed, handle along the tube is open. A quarter turn is all it takes.' });
  b.add(sc.part, G.at(G.cyl(0.0075, 0.0075, 0.03, 16), { r: [Math.PI / 2, 0, 0] }), 'white', { p: [B.x, B.stopcock, 0] });
  b.add(sc.part, G.rbox(0.032, 0.007, 0.006, 0.002), b.std('#d6453d', { rough: 0.5, name: 'handle' }), { p: [B.x + 0.018, B.stopcock, 0.016] });
  b.add(sc.part, G.rcyl(0.0045, 0.006, 0.0015, 12), 'white', { p: [B.x, B.stopcock, 0.016], r: [Math.PI / 2, 0, 0] });
  return { stand, clamp, burette, scale, titrant, lPivot, stopcock: sc, liquidH: h, level };
}

/** Flask on a flat base with a liquid in it. Returns the parts and the pivot at the bottom of the liquid. */
export function flaskAt(b, { at = [0, 0.016, 0], k = 1, liquid = '#e8f0f5', fill = 0.4, label = 'Conical flask', info = 'The sloping sides let you swirl the liquid without spilling it.' } = {}) {
  const root = b.root;
  const prof = flaskProfile(k);
  const flask = b.part('flask', root, { label, info });
  glassWall(b, flask, { profile: prof, at });
  const pv = b.group('pivot_flask_liquid', root, { p: [at[0], at[1] + 0.002, at[2]] });
  const lq = b.part('flask_liquid', pv, { label: 'Solution in the flask', info: 'The solution being measured. A few drops of indicator tell you when the reaction is complete.' });
  liquidIn(b, lq, { profile: prof, h: 0.1 * k, color: liquid, level: fill, at: [0, -0.002, 0] });
  return { flask, liquid: lq, pivot: pv, at };
}

/** Scale and move keys for a drop that forms at the tip, falls `fall` metres and starts again, from `start` to `end` seconds. */
export function dripKeys(start, end, { every = 0.4, fall = 0.1 } = {}) {
  const off = [0.001, 0.001, 0.001];
  const scale = [[0, off]];
  const move = [[0, [0, 0, 0]]];
  for (let t = start; t + every <= end; t += every) {
    scale.push([t, off], [t + 0.01, [1, 1, 1]], [t + every * 0.9, [1, 1, 1]], [t + every * 0.9 + 0.01, off]);
    move.push([t, [0, 0, 0]], [t + every * 0.9, [0, -fall, 0]], [t + every, [0, 0, 0]]);
  }
  scale.push([end, off]);
  move.push([end, [0, 0, 0]]);
  return { scale, move };
}

/** Point at fraction t (0..1) of the way along a polyline. */
export function along(pts, t) {
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1], p[2] - pts[i][2]));
  let d = t * lens.reduce((a, c) => a + c, 0);
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) { const f = Math.min(1, d / lens[i]); return pts[i].map((v, k) => v + (pts[i + 1][k] - v) * f); }
    d -= lens[i];
  }
  return pts.at(-1);
}

/**
 * Track for a particle that runs along `pts` once per `dur` seconds, starting `phase` (0..1) of the way round.
 * The pivot rests at pts[0]. The particle shrinks away near both ends so the wrap-around jump is not seen.
 */
export function travelTrack(pv, pts, { phase = 0, dur = 3, steps = 36, fade = 0.06 } = {}) {
  const move = [];
  const scale = [];
  for (let k = 0; k <= steps; k++) {
    const u = (k / steps + phase) % 1;
    const t = (k / steps) * dur;
    move.push([t, along(pts, u).map((v, c) => v - pts[0][c])]);
    scale.push([t, u < fade || u > 1 - fade ? [0.001, 0.001, 0.001] : [1, 1, 1]]);
  }
  return { node: pv, move, scale };
}

/** Round-bottom flask profile, outside, bottom up: a sphere of radius R on a neck. */
export function roundBottomProfile(R = 0.07, neckR = 0.0165, neckLen = 0.12) {
  const pts = [];
  for (let a = -90; a <= 60; a += 15) pts.push([Math.max(0, R * Math.cos((a * Math.PI) / 180)), R + R * Math.sin((a * Math.PI) / 180)]);
  const top = R + R * Math.sin(Math.PI / 3);
  pts.push([neckR * 1.12, top + R * 0.35], [neckR, top + R * 0.55], [neckR, top + R * 0.55 + neckLen], [neckR * 1.15, top + R * 0.55 + neckLen + 0.008]);
  return pts;
}
