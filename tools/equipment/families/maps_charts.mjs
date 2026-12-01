import { G, ax } from '../kit.mjs';

const base = { category: 'maps_charts', subjects: ['geography'], grade: '3-5' };

// Very coarse continent outlines as [lon, lat]. Good enough to be recognisable on a classroom panel.
const CONTINENTS = {
  north_america: [[-168, 66], [-140, 70], [-95, 72], [-62, 60], [-55, 48], [-80, 25], [-97, 18], [-110, 30], [-125, 48], [-135, 58]],
  greenland: [[-70, 78], [-30, 83], [-20, 70], [-45, 60], [-60, 68]],
  south_america: [[-80, 10], [-60, 10], [-35, -6], [-40, -22], [-55, -38], [-70, -55], [-75, -40], [-72, -18], [-81, -5]],
  europe: [[-10, 36], [-9, 43], [0, 50], [10, 57], [28, 70], [40, 60], [30, 45], [28, 36], [10, 38]],
  africa: [[-17, 15], [-10, 35], [10, 37], [32, 31], [44, 11], [51, 11], [40, -15], [32, -30], [18, -34], [12, -15], [8, 4], [-8, 5]],
  asia: [[42, 60], [60, 72], [100, 76], [140, 72], [180, 66], [165, 58], [140, 45], [122, 30], [120, 22], [105, 10], [98, 8], [80, 8], [70, 22], [57, 25], [44, 30], [35, 38], [30, 48]],
  australia: [[114, -22], [130, -12], [142, -11], [153, -27], [146, -39], [135, -33], [115, -34]],
  antarctica: [[-180, -72], [180, -72], [180, -85], [-180, -85]],
};
const LAND_COLORS = { north_america: '#e0a14a', greenland: '#f0f0ec', south_america: '#6fb35a', europe: '#a58ad0', africa: '#d98a3d', asia: '#d96a6a', australia: '#c9b44a', antarctica: '#f6f6f2' };

const worldMap = {
  ...base, id: 'world_map_panel', name: 'World map panel', count: 21, tags: ['map', 'world', 'continents', 'geography', 'atlas', 'earth', 'oceans'], effects: ['label_pop', 'grow_scale'], grade: '3-5',
  axes: { focus: ax([['none', '', null], ['na', 'North America highlighted', 'north_america'], ['sa', 'South America highlighted', 'south_america'], ['eu', 'Europe highlighted', 'europe'], ['af', 'Africa highlighted', 'africa'], ['as', 'Asia highlighted', 'asia'], ['au', 'Australia highlighted', 'australia']]), sea: ax([['blue', 'blue sea', '#3a7bc8'], ['navy', 'dark sea', '#264d86'], ['teal', 'teal sea', '#2a9d9a']]) },
  build(b, p) {
    const k = 0.001;
    b.add(b.part('board'), G.box(0.4, 0.22, 0.012), 'woodDark', { p: [0, 0.13, 0] });
    b.add(b.part('sea'), G.box(0.372, 0.192, 0.004), `plastic:${p.sea}`, { p: [0, 0.13, 0.0075] });
    for (const [name, pts] of Object.entries(CONTINENTS)) {
      const hi = p.focus === name;
      const geo = G.extrude(pts.map(([lon, lat]) => [lon * k, lat * k * 1.0]), hi ? 0.008 : 0.004);
      b.add(b.part(name), geo, hi ? 'glow:#ffe14d' : `plastic:${LAND_COLORS[name]}`, { p: [0, 0.13, 0.012 + (hi ? 0.002 : 0)] });
    }
    b.add(b.part('stand'), G.box(0.3, 0.01, 0.1), 'woodDark', { p: [0, 0.005, -0.02] });
  },
};

const PATTERNS = {
  rising: (n) => Array.from({ length: n }, (_, i) => 0.25 + (0.7 * i) / (n - 1)),
  falling: (n) => Array.from({ length: n }, (_, i) => 0.95 - (0.7 * i) / (n - 1)),
  peak: (n) => Array.from({ length: n }, (_, i) => 0.3 + 0.65 * Math.sin((Math.PI * (i + 0.5)) / n)),
  valley: (n) => Array.from({ length: n }, (_, i) => 0.95 - 0.65 * Math.sin((Math.PI * (i + 0.5)) / n)),
};
const barChart = {
  ...base, subjects: ['math'], id: 'bar_chart_board', name: 'Bar chart board', count: 24, tags: ['bar chart', 'graph', 'data', 'statistics', 'axis', 'compare', 'chart'], effects: ['grow_scale'],
  axes: { n: ax([['n3', '3 bars', 3], ['n4', '4 bars', 4], ['n5', '5 bars', 5], ['n6', '6 bars', 6]]), pattern: ax([['rising', 'rising trend', 'rising'], ['falling', 'falling trend', 'falling'], ['peak', 'peak in the middle', 'peak'], ['valley', 'dip in the middle', 'valley']]), palette: ax([['rainbow', 'multicolour bars', 0], ['mono', 'single colour bars', 1]]) },
  build(b, p) {
    const hs = PATTERNS[p.pattern](p.n); const W = 0.36; const H = 0.24;
    b.add(b.part('board'), G.box(W + 0.04, H + 0.04, 0.01), 'white', { p: [0, H / 2 + 0.03, 0] });
    b.add(b.part('axis'), G.merge([G.at(G.box(W, 0.004, 0.004), { p: [0, 0.02, 0.006] }), G.at(G.box(0.004, H, 0.004), { p: [-W / 2, 0.02 + H / 2, 0.006] })]), 'black');
    const grid = []; for (let i = 1; i <= 4; i++) grid.push(G.at(G.box(W, 0.0012, 0.001), { p: [0, 0.02 + (H * i) / 4.4, 0.0055] })); b.add(b.part('gridlines'), G.merge(grid), 'plastic:#cfd3da');
    const cols = ['#d6453d', '#f0902b', '#f2cf2e', '#46a85a', '#3b73d1', '#7a4fb5'];
    const w = (W - 0.04) / p.n;
    hs.forEach((h, i) => b.add(b.part('bar'), G.box(w * 0.7, H * h * 0.9, 0.012), `plastic:${p.palette ? '#3b73d1' : cols[i % cols.length]}`, { p: [-W / 2 + 0.03 + w * (i + 0.5), 0.02 + (H * h * 0.9) / 2, 0.011] }));
    b.add(b.part('stand'), G.box(0.2, 0.01, 0.08), 'iron', { p: [0, 0.005, -0.03] });
  },
};

const GROUPS = { alkali: '#e5604a', alkaline: '#f0a13a', transition: '#e8c84a', post: '#7fbf6a', metalloid: '#3fb59a', nonmetal: '#4a9be0', halogen: '#8a6fd0', noble: '#d56bb8', lanth: '#c98a5a', actin: '#a86a6a' };
const groupOf = (row, col) => {
  if (col === 1) return row === 1 ? 'nonmetal' : 'alkali';
  if (col === 2) return 'alkaline';
  if (col >= 3 && col <= 12) return 'transition';
  if (col === 18) return 'noble';
  if (col === 17) return 'halogen';
  if (col === 13) return row === 2 ? 'metalloid' : 'post';
  if (col === 14) return row === 2 ? 'nonmetal' : row <= 4 ? 'metalloid' : 'post';
  if (col === 15) return row <= 3 ? 'nonmetal' : row <= 5 ? 'metalloid' : 'post';
  if (col === 16) return row <= 4 ? 'nonmetal' : row === 5 ? 'metalloid' : 'post';
  return 'post';
};
const periodic = {
  ...base, subjects: ['chemistry'], grade: '9-12', id: 'periodic_table_board', name: 'Periodic table board', count: 18, tags: ['periodic table', 'elements', 'groups', 'metals', 'noble gas', 'halogen', 'chemistry', 'atomic number'], effects: ['label_pop', 'glow_pulse'],
  axes: { group: ax([['all', 'all groups', null], ['alkali', 'alkali metals highlighted', 'alkali'], ['alkaline', 'alkaline earth metals highlighted', 'alkaline'], ['transition', 'transition metals highlighted', 'transition'], ['post', 'post-transition metals highlighted', 'post'], ['metalloid', 'metalloids highlighted', 'metalloid'], ['nonmetal', 'nonmetals highlighted', 'nonmetal'], ['halogen', 'halogens highlighted', 'halogen'], ['noble', 'noble gases highlighted', 'noble']]), board: ax([['dark', 'dark board', '#1f2430'], ['light', 'light board', '#e9ebef']]) },
  build(b, p) {
    const t = 0.0165; const x0 = -8.5 * t; const y0 = 0.15;
    b.add(b.part('board'), G.box(18 * t + 0.03, 10 * t + 0.03, 0.01), `plastic:${p.board}`, { p: [0, y0 - 3.2 * t, 0] });
    const buckets = {};
    const add = (g, x, y, lanth) => { const key = lanth ?? g; const dim = p.group && key !== p.group; (buckets[dim ? 'dim' : key] ??= []).push(G.at(G.box(t * 0.88, t * 0.88, 0.008), { p: [x, y, 0.008] })); };
    for (let row = 1; row <= 7; row++) for (let col = 1; col <= 18; col++) {
      if (row === 1 && col > 1 && col < 18) continue;
      if ((row === 2 || row === 3) && col > 2 && col < 13) continue;
      add(groupOf(row, col), x0 + (col - 0.5) * t, y0 - (row - 1) * t);
    }
    for (let i = 0; i < 14; i++) { add('lanth', x0 + (3.5 + i) * t, y0 - 8.4 * t, 'lanth'); add('actin', x0 + (3.5 + i) * t, y0 - 9.4 * t, 'actin'); }
    for (const [key, list] of Object.entries(buckets)) b.add(b.part(key === 'dim' ? 'other_elements' : 'group_' + key), G.merge(list), key === 'dim' ? 'plastic:#6b7280' : `plastic:${GROUPS[key]}`);
  },
};

const hundred = {
  ...base, subjects: ['math'], grade: 'K-2', id: 'hundred_chart', name: 'Hundred chart', count: 12, tags: ['hundred chart', 'number chart', 'skip counting', 'multiples', 'primes', 'patterns', 'counting'], effects: ['label_pop', 'glow_pulse'],
  axes: { pattern: ax([['twos', 'multiples of 2', (n) => n % 2 === 0], ['threes', 'multiples of 3', (n) => n % 3 === 0], ['fives', 'multiples of 5', (n) => n % 5 === 0], ['tens', 'multiples of 10', (n) => n % 10 === 0], ['primes', 'prime numbers', (n) => n > 1 && Array.from({ length: Math.floor(Math.sqrt(n)) - 1 }, (_, i) => i + 2).every((d) => n % d)], ['squares', 'square numbers', (n) => Number.isInteger(Math.sqrt(n))]]), tone: ax([['warm', 'warm highlight', '#f0902b'], ['cool', 'cool highlight', '#2a9d9a']]) },
  build(b, p) {
    const t = 0.026;
    b.add(b.part('board'), G.box(10 * t + 0.03, 10 * t + 0.03, 0.01), 'woodDark', { p: [0, 0.1 + 0.15, 0] });
    const on = []; const off = [];
    for (let n = 1; n <= 100; n++) { const r = Math.floor((n - 1) / 10); const c = (n - 1) % 10; (p.pattern(n) ? on : off).push(G.at(G.box(t * 0.9, t * 0.9, 0.008), { p: [(c - 4.5) * t, 0.25 - (r - 4.5) * t - 0.1 + 0.1, 0.008] })); }
    b.add(b.part('highlighted'), G.merge(on), `glow:${p.tone}`); b.add(b.part('other_cells'), G.merge(off), 'plastic:#f4f1e6');
    b.add(b.part('stand'), G.box(0.2, 0.01, 0.08), 'woodDark', { p: [0, 0.005, -0.03] });
  },
};

export const mapsCharts = [worldMap, barChart, periodic, hundred];
