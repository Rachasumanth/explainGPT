// A mirrorless digital camera with a standard zoom lens, at true size, one unit is a millimetre: the body is 135 mm wide, 95 mm tall and 70 mm deep,
// the lens barrel 67 mm across and 70 mm long. The sensor is full frame, 36 mm by 24 mm. Light comes in through the glass elements and the
// iris, the shutter lets it fall on the sensor for a set time, and the sensor turns the light on its pixels into numbers.
export const meta = {
  grade: '9-12',
  unit: 0.001,
  description: 'A digital camera: a lens with glass elements, a sliding focus group and an iris, a shutter curtain, the image sensor with its colour filter, a processor board, battery, memory card and rear screen. Focus, change the aperture, take a picture, or cut it in half along the lens axis.',
};

const LY = 52;
const BZ0 = -35;
const BZ1 = 35;

const bayer = () => {
  const cell = 8;
  const col = { r: '#e03a3a', g: '#3ac04a', b: '#3a6ae0' };
  const px = Array.from({ length: 144 }, (_, i) => { const x = i % 12; const y = Math.floor(i / 12); const c = y % 2 === 0 ? (x % 2 === 0 ? col.g : col.r) : (x % 2 === 0 ? col.b : col.g); return `<rect x="${x * cell + 2}" y="${y * cell + 2}" width="${cell}" height="${cell}" fill="${c}" opacity="0.85"/>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><rect width="100" height="100" fill="#1c1c1e"/>${px}</svg>`;
};

export async function build(b) {
  const { G } = b;
  const root = b.root;
  const shellMat = b.std('#2a2a2e', { rough: 0.5, coat: 0.3, double: true, name: 'body_plastic' });
  const bd = b.part('camera_body', root, { label: 'Camera body', info: 'A strong shell of magnesium alloy with a rubber grip. Light must reach the sensor only through the lens, so the inside is matt black and sealed against dust. The deep grip on the right holds the battery and makes the camera comfortable to hold.' });
  b.add(bd, G.rbox(135, 95, 70, 4), shellMat, { p: [0, 47.5, 0] });
  b.add(bd, G.rbox(54, 95, 74, 6), b.std('#1c1c1e', { rough: 0.9, double: true, name: 'grip' }), { p: [-46, 47.5, 0] });
  b.add(bd, G.rbox(44, 14, 40, 2), shellMat, { p: [10, 102, -4] });
  b.add(bd, G.rbox(26, 6, 22, 1), b.std('#1c1c1e', { rough: 0.6, name: 'hotshoe' }), { p: [38, 98, 8] });

  const lb = b.part('lens_barrel', root, { label: 'Lens barrel', info: 'The tube that holds the glass. It is 67 mm wide and has a ring that turns to zoom and another that turns to focus. The lens locks on to the body by a bayonet mount, so it can be changed for another, and the inside of the barrel is blackened so that light does not bounce around inside it.' });
  b.add(lb, G.profile([[33.5, -35], [33.5, 35]], { seg: 36 }).rotateX(Math.PI / 2), b.std('#2a2a2e', { rough: 0.5, double: true, alpha: 0.6, name: 'barrel' }), { p: [0, LY, 71] });
  b.add(lb, G.merge([0, 1, 2, 3].map((k) => G.cyl(34.4, 34.4, 3, 36, true).rotateX(Math.PI / 2).translate(0, 0, 45 + k * 4.5))), b.std('#1c1c1e', { rough: 0.9, name: 'grip_ring' }), { p: [0, LY, 0] });
  b.add(lb, G.torus(33, 1.8, 6, 36), b.std('#c9ccd0', { metal: 1, rough: 0.3, name: 'mount' }), { p: [0, LY, 36] });
  b.add(lb, G.torus(30, 2.4, 8, 36), 'steel', { p: [0, LY, 106] });

  const lens = (r, th, c, a = 0.5) => b.std(c, { alpha: a, rough: 0.05, coat: 1, double: true, name: 'glass_elem' });
  const fe = b.part('front_elements', root, { label: 'Front lens elements', info: 'Glass elements at the front. The big front one gathers a wide cone of light. Each element is shaped so that its curve bends the colours and rays a little differently, and together they undo each other\'s errors, with coatings that stop light bouncing between the surfaces.' });
  for (const [z, r, s] of [[98, 29, 1], [90, 26, -1]]) b.add(fe, G.profile([[0, 0], [r, 0], [r, 2.4], [r * 0.6, 4.2 * s + 2.4], [0, 5 * s + 2.4]], { seg: 28, smooth: 2 }).rotateX(Math.PI / 2), lens(r, 4, '#cfe8ff'), { p: [0, LY, z] });
  const fg = b.moving('focus_group', root, { at: [0, LY, 74], label: 'Focus group', info: 'A set of elements that slides forwards and back on rails driven by a tiny motor. As it moves it changes where the picture is formed, so that near and far objects can be made sharp on the sensor. Autofocus works by measuring blur and moving it until it is sharp.' });
  for (const [z, r] of [[76, 24], [70, 22]]) b.add(fg.part, G.profile([[0, 0], [r, 0], [r, 2.2], [r * 0.5, 4], [0, 4.6]], { seg: 28, smooth: 2 }).rotateX(Math.PI / 2), lens(r, 3.6, '#bfe0ff'), { p: [0, LY, z] });
  b.add(fg.part, G.torus(26, 1.4, 6, 36), 'steel', { p: [0, LY, 73] });
  const ir = b.moving('iris', root, { at: [0, LY, 62], label: 'Iris (aperture)', info: 'A ring of thin overlapping metal blades that opens and closes the hole light goes through, like the pupil of an eye. A bigger hole lets in more light and makes a picture with a blurred background, and a small hole gives a sharper picture overall. The f-number is the focal length divided by the width of the hole.' });
  b.add(ir.part, G.profile([[18, 0], [32, 0], [32, 0.8], [18, 0.8]], { seg: 36 }).rotateX(Math.PI / 2), b.std('#1c1c1e', { rough: 0.4, metal: 0.5, double: true, name: 'iris' }), { p: [0, LY, 62] });
  b.add(ir.part, G.merge(Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return G.box(8, 0.3, 3).translate(Math.cos(a) * 21, Math.sin(a) * 21, 0).rotateZ(0); })), b.std('#2a2a2e', { rough: 0.4, metal: 0.5, name: 'blades' }), { p: [0, LY, 62.6] });
  const re = b.part('rear_element', root, { label: 'Rear element', info: 'The last element, close to the sensor. It brings the light together and shapes it to land square on the sensor, so the corners are as bright as the centre.' });
  b.add(re, G.profile([[0, 0], [16, 0], [16, 2], [8, 3.2], [0, 3.6]], { seg: 24, smooth: 2 }).rotateX(Math.PI / 2), lens(16, 3, '#d8eaff'), { p: [0, LY, 42] });

  const sh = b.moving('shutter', root, { at: [0, LY, 4], label: 'Shutter', info: 'A pair of thin curtains in front of the sensor that stay closed until a picture is taken, then open for a set time, from a thousandth of a second to many seconds, and close. Fast shutters freeze movement; slow shutters let in more light for dark scenes and make moving things blur.' });
  b.add(sh.part, G.box(46, 36, 0.8), b.std('#0e0e10', { rough: 0.5, metal: 0.4, name: 'curtain' }), { p: [0, LY, 4] });
  const sn = b.part('image_sensor', root, { label: 'Image sensor', info: 'A chip 36 mm by 24 mm with 24 million tiny light-sensitive pixels. Each pixel catches particles of light and changes them into an electric charge, which is more the brighter the light. A colour filter in red, green and blue, in the Bayer pattern shown, sits over each, so the camera can work out the colour afterwards.' });
  b.add(sn, G.box(48, 36, 3), b.std('#1f6a3a', { rough: 0.4, name: 'sensor_pcb' }), { p: [0, LY, -2] });
  b.add(sn, G.box(40, 28, 1.2), b.std('#bfe0ff', { alpha: 0.4, rough: 0.05, double: true, name: 'cover_glass' }), { p: [0, LY, 1.4] });
  await b.decal(sn, bayer(), G.decalPlane(36, 24), { p: [0, LY, 0.5] }, { res: 192 });
  const bt = b.part('battery', root, { label: 'Battery', info: 'A lithium-ion battery in the grip, 7.2 volts. It gives power for about 400 pictures. The camera is turned on and the shutter and the screen use up the most of it.' });
  b.add(bt, G.rbox(36, 56, 18, 2), b.std('#2f5aa8', { rough: 0.4, coat: 0.4, name: 'battery' }), { p: [-56, 36, -4] });
  b.add(bt, G.box(14, 3, 10), b.std('#e2b53c', { metal: 1, rough: 0.3, name: 'contacts' }), { p: [-56, 6, -4] });
  const pb = b.part('processor_board', root, { label: 'Processor board', info: 'The brain of the camera: a processor that takes the numbers from the sensor and turns them into a picture, with noise removal, colour and compression into a JPEG, then writes it to the card. It also does autofocus, face detection and the menus.' });
  b.add(pb, G.box(100, 60, 2), b.std('#1f6a3a', { rough: 0.4, name: 'pcb' }), { p: [10, 56, -26] });
  b.add(pb, G.merge([[-20, 10, 18, 18], [15, -8, 12, 12], [32, 14, 9, 14], [-5, -20, 20, 8]].map(([x, y, w, h]) => G.rbox(w, h, 3, 0.5).translate(x, y, 2))), b.std('#1c1c1e', { rough: 0.4, name: 'chip' }), { p: [10, 56, -26] });
  const sd = b.part('memory_card', root, { label: 'Memory card', info: 'An SD card with flash memory chips. It slides into a slot in the side of the camera. A 64 gigabyte card holds about 2,000 raw pictures. Flash memory keeps the pictures without power.' });
  b.add(sd, G.rbox(24, 32, 2.1, 0.3), b.std('#2a2a2e', { rough: 0.5, name: 'sd' }), { p: [38, 45, -12] });
  b.add(sd, G.box(16, 6, 0.4), 'gold', { p: [38, 60, -13.1] });
  const sc = b.part('rear_screen', root, { label: 'Rear screen', info: 'A flat 3 inch screen on the back that shows the picture before and after it is taken, with the menus. It is a liquid crystal display lit from behind. A smaller screen in the viewfinder shows the same picture, so the camera can be held to the eye.' });
  b.add(sc, G.rbox(76, 52, 4, 0.5), b.std('#0e0e12', { rough: 0.2, coat: 1, name: 'screen_bezel' }), { p: [16, 46, -36.5] });
  b.add(sc, G.box(70, 46, 0.5), b.std('#3a8ac8', { emissive: '#2a6ab0', rough: 0.2, name: 'screen_lit' }), { p: [16, 46, -38.8], r: [0, Math.PI, 0] });
  const vf = b.part('viewfinder', root, { label: 'Electronic viewfinder', info: 'A very small screen with an eyepiece on the hump on top. It shows what the sensor sees and it lets a photographer look through the camera in bright light when the rear screen is washed out.' });
  b.add(vf, G.rbox(34, 10, 8, 1), b.std('#1c1c1e', { rough: 0.5, name: 'eyepiece' }), { p: [10, 104, -28] });
  b.add(vf, G.cyl(6, 6, 1, 12).rotateX(Math.PI / 2), b.std('#bfe0ff', { alpha: 0.5, rough: 0.05, name: 'eyecup' }), { p: [10, 104, -32.2] });

  const sb = b.moving('shutter_button', root, { at: [-52, 96, 12], label: 'Shutter button', info: 'Pressed halfway it makes the camera focus and measure the light, and pressed all the way it takes the picture. A well-made button gives a clear click at each step.' });
  b.add(sb.part, G.cyl(7, 7, 4, 16), b.std('#d6453d', { rough: 0.4, name: 'shutter_button' }), { p: [-52, 98, 12] });
  const dl = b.part('mode_dial', root, { label: 'Mode dial', info: 'A knob on top for choosing a mode: fully automatic, or letting the photographer set the aperture, shutter time or both. It clicks into each position.' });
  b.add(dl, G.cyl(12, 12, 6, 24), b.std('#c9ccd0', { metal: 1, rough: 0.4, name: 'dial' }), { p: [-12, 107, -2] });
  b.add(dl, G.box(2, 1.4, 10), b.std('#d6453d', { rough: 0.5, name: 'dial_mark' }), { p: [-12, 110.3, -2] });

  b.clip('focus', [{ node: fg.pivot, move: [[0, [0, 0, 0]], [1.5, [0, 0, 8]], [3, [0, 0, -4]], [4.5, [0, 0, 0]]] }]);
  b.clip('aperture', [{ node: ir.pivot, scale: [[0, [1, 1, 1]], [1.5, [0.42, 0.42, 1]], [3, [1, 1, 1]]] }]);
  b.clip('take_picture', [{ node: sb.pivot, move: [[0, [0, 0, 0]], [0.2, [0, -2.4, 0]], [0.6, [0, 0, 0]]] }, { node: sh.pivot, move: [[0, [0, 0, 0]], [0.2, [0, 0, 0]], [0.3, [0, 38, 0]], [0.5, [0, 38, 0]], [0.6, [0, 0, 0]]] }]);
}

const shell = ['part_camera_body', 'part_lens_barrel'];
export const actions = [
  { id: 'focus', label: 'Focus', description: 'The focus group slides forward and back inside the lens, as the camera focuses on something near and then far.', parts: ['part_focus_group', 'part_front_elements', 'part_rear_element'], durationSec: 4.5, loop: true, reversible: true },
  { id: 'aperture', label: 'Close the aperture', description: 'The iris closes to a smaller opening and opens again. A small opening lets in less light.', parts: ['part_iris'], durationSec: 3, loop: true, reversible: true },
  { id: 'take_picture', label: 'Take a picture', description: 'The shutter button is pressed, the shutter curtain opens for a moment so the light reaches the sensor, and closes again.', parts: ['part_shutter_button', 'part_shutter', 'part_image_sensor'], durationSec: 0.6, loop: false, reversible: true, effects: [{ id: 'light_ray', part: 'part_front_elements' }] },
  { id: 'cutaway', label: 'Cut the camera in half', description: 'Slices the body and the lens barrel along the lens axis, so that you see the glass elements, the iris, the sensor, the battery and the boards.', parts: shell, params: { shell, axis: 'x' }, durationSec: 1.4, loop: false, reversible: true },
];
