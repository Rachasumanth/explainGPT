// Small stroke font for text as geometry (EC2-7). Glyphs live on a grid 4 wide and 6 tall, one digit per
// coordinate ("26" is x=2, y=6), strokes are separated by spaces and listed as polylines.
const RAW = {
  A: '00 26 40,12 32', B: '00 06 36 45 44 33 03 33 42 41 30 00', C: '45 36 16 05 01 10 30 41', D: '00 06 26 45 41 20 00',
  E: '46 06 00 40,03 33', F: '46 06 00,03 33', G: '45 36 16 05 01 10 30 41 42 22', H: '00 06,40 46,03 43',
  I: '16 36,26 20,10 30', J: '46 41 30 10 01 02', K: '00 06,46 03 40', L: '06 00 40', M: '00 06 23 46 40', N: '00 06 40 46',
  O: '10 30 41 45 36 16 05 01 10', P: '00 06 36 45 44 33 03', Q: '10 30 41 45 36 16 05 01 10,23 40',
  R: '00 06 36 45 44 33 03,23 40', S: '01 10 30 41 42 33 13 04 05 16 36 45', T: '06 46,26 20', U: '06 01 10 30 41 46',
  V: '06 20 46', W: '06 10 23 30 46', X: '00 46,06 40', Y: '06 23 46,23 20', Z: '06 46 00 40',
  0: '10 30 41 45 36 16 05 01 10,12 34', 1: '12 26 20,10 30', 2: '05 16 36 45 44 00 40',
  3: '05 16 36 45 44 33 23,33 42 41 30 10 01', 4: '30 36 02 42', 5: '46 06 03 33 42 41 30 10 01',
  6: '45 36 16 05 01 10 30 41 42 33 03', 7: '06 46 20', 8: '13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33',
  9: '01 10 30 41 45 36 16 05 04 13 43',
  '.': '00 10 11 01 00', ',': '20 11', '-': '13 33', '+': '13 33,21 25', '=': '12 32,14 34', ':': '21 22,24 25',
  '/': '00 46', '%': '06 16 15 05 06,30 40 41 31 30,00 46', '(': '35 14 12 31', ')': '15 34 32 11', '!': '26 22,20 21',
  '?': '05 16 36 45 44 23 22,20 21', "'": '26 25', '°': '36 46 45 35 36', '^': '04 26 44', '<': '42 03 44', '>': '02 43 04',
  '*': '14 32,12 34,23 25', '#': '16 10,36 30,02 42,04 44', '&': '40 03 05 16 36 45 33 00 20 41',
  Δ: '00 26 40 00', Ω: '00 10 02 05 16 36 45 42 30 40', µ: '06 01 10 30,40 10', π: '06 46,16 10,36 30',
};

export const ADVANCE = 6;
export const CAP_HEIGHT = 6;

const GLYPHS = Object.fromEntries(Object.entries(RAW).map(([ch, s]) => [ch, s.split(',').map((stroke) => stroke.split(' ').map((p) => [Number(p[0]), Number(p[1])]))]));

export function glyph(ch) {
  return GLYPHS[ch] ?? GLYPHS[ch.toUpperCase()] ?? null;
}

/** Line segments of a string in glyph units, starting at x=0, plus the total advance. */
export function layout(text) {
  const segs = [];
  let x = 0;
  for (const ch of String(text)) {
    const g = glyph(ch);
    if (g) {
      for (const stroke of g) for (let i = 1; i < stroke.length; i++) segs.push([[x + stroke[i - 1][0], stroke[i - 1][1]], [x + stroke[i][0], stroke[i][1]]]);
    }
    x += ch === ' ' ? 3 : ADVANCE;
  }
  return { segs, width: Math.max(0, x - (ADVANCE - 4)) };
}
