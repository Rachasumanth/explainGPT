import type { Emotion, Gesture, Zone } from '../lib/schema';

// Hand-written lessons for when no AI provider answers. Short on purpose: four or five beats each.

export interface TemplateSlide {
  layout?: 'bullets' | 'formula' | 'diagram' | 'compare' | 'table' | 'chart';
  title: string;
  subtitle?: string;
  bullets?: string[];
  formula?: string;
  nodes?: string[];
  edges?: Array<[string, string, string?]>;
  left?: { heading: string; items: string[] };
  right?: { heading: string; items: string[] };
  headers?: string[];
  rows?: string[][];
  chart?: Array<[string, number]>;
  highlight?: number;
}

export interface TemplateBeat {
  title: string;
  say: string;
  slide: TemplateSlide;
  emotion: Emotion;
  gesture: Gesture;
  zone: Zone;
  /** Catalog v2 object id, shown with showById. A beat without one is board only. */
  obj?: string;
  /** An action id from that object's manifest, run while the narration plays. */
  act?: string;
  /** A part of the object to highlight, with or without the `part_` prefix. */
  point?: string;
}

export interface TemplateTopic {
  id: string;
  title: string;
  summary: string;
  keywords: string[];
  beats: TemplateBeat[];
}

export const TEMPLATE_TOPICS: TemplateTopic[] = [
  {
    id: 'water-cycle',
    title: 'The water cycle',
    summary: 'How water moves between the ocean, the air and the land.',
    keywords: ['water cycle', 'evaporation', 'condensation', 'precipitation', 'rain', 'clouds', 'hydrologic'],
    beats: [
      {
        title: 'Water never leaves',
        say: 'The water you drink today is the same water that dinosaurs drank. Earth does not make new water or lose it, it just keeps moving it around. That loop is called the water cycle.',
        slide: { title: 'The water cycle', subtitle: 'The same water, used again and again', bullets: ['Water moves between ocean, air and land', 'The Sun provides the energy', 'It never stops'] },
        emotion: 'warm_welcome', gesture: 'open_welcome', zone: 'home', obj: 'water_cycle',
      },
      {
        title: 'Evaporation',
        say: 'The Sun warms the ocean, rivers and puddles. Warm water turns into an invisible gas called water vapor and rises into the air. This is evaporation, and plants add to it by releasing water through their leaves.',
        slide: { layout: 'diagram', title: 'Evaporation', nodes: ['Sun', 'Ocean', 'Water vapor'], edges: [['Sun', 'Ocean', 'heats'], ['Ocean', 'Water vapor', 'evaporates']] },
        emotion: 'enthusiastic', gesture: 'point_equipment', zone: 'table_center', obj: 'water_cycle', act: 'evaporate', point: 'part_evaporation',
      },
      {
        title: 'Condensation',
        say: 'High up, the air is cold. The vapor cools down and turns back into tiny droplets of liquid water. Billions of droplets together make a cloud.',
        slide: { layout: 'diagram', title: 'Condensation', nodes: ['Water vapor', 'Cold air', 'Cloud'], edges: [['Water vapor', 'Cold air', 'rises into'], ['Cold air', 'Cloud', 'condenses']], highlight: 2 },
        emotion: 'curious', gesture: 'point_equipment', zone: 'table_center', obj: 'water_cycle', point: 'part_cloud_0',
      },
      {
        title: 'Precipitation',
        say: 'When the droplets in a cloud grow heavy, they fall. Depending on the temperature, that is rain, snow, sleet or hail. This is precipitation.',
        slide: { layout: 'table', title: 'What falls?', headers: ['Air temperature', 'Result'], rows: [['Above freezing', 'Rain'], ['Below freezing', 'Snow'], ['Mixed layers', 'Sleet or hail']] },
        emotion: 'happy', gesture: 'demonstrate', zone: 'table_center', obj: 'water_cycle', act: 'precipitate',
      },
      {
        title: 'Collection and the loop',
        say: 'Rain runs into rivers, soaks into the ground, and flows back to the ocean. Then the Sun heats it again and the whole cycle restarts. So the next time it rains, remember that this water has been traveling for a very long time.',
        slide: { layout: 'diagram', title: 'The full loop', nodes: ['Ocean', 'Vapor', 'Cloud', 'Rain', 'River'], edges: [['Ocean', 'Vapor'], ['Vapor', 'Cloud'], ['Cloud', 'Rain'], ['Rain', 'River'], ['River', 'Ocean']] },
        emotion: 'reassuring', gesture: 'count_steps', zone: 'board_center',
      },
    ],
  },
  {
    id: 'photosynthesis',
    title: 'Photosynthesis',
    summary: 'How plants turn light, water and air into food.',
    keywords: ['photosynthesis', 'chlorophyll', 'plants make food', 'leaf', 'leaves', 'stomata', 'plant food'],
    beats: [
      {
        title: 'Plants make their own food',
        say: 'Animals have to eat to get energy, but plants make their own food. They do it with light, water and a gas from the air. The process is called photosynthesis.',
        slide: { title: 'Photosynthesis', subtitle: 'Food from light', bullets: ['Plants are producers', 'They need light, water and carbon dioxide', 'They make sugar and oxygen'] },
        emotion: 'warm_welcome', gesture: 'open_welcome', zone: 'home', obj: 'plant',
      },
      {
        title: 'The ingredients',
        say: 'Roots pull water up from the soil. Tiny holes in the leaves called stomata let carbon dioxide in from the air. Chlorophyll, the green pigment inside the leaf, catches the sunlight.',
        slide: { layout: 'table', title: 'Ingredients', headers: ['Ingredient', 'Where it comes from'], rows: [['Water', 'Roots, from the soil'], ['Carbon dioxide', 'Air, through stomata'], ['Light', 'The Sun, caught by chlorophyll']] },
        emotion: 'focused', gesture: 'point_equipment', zone: 'table_center', obj: 'plant', act: 'photosynthesis',
      },
      {
        title: 'The recipe',
        say: 'Inside the chloroplasts, light energy is used to combine six molecules of carbon dioxide with six molecules of water. The result is one molecule of glucose, a sugar, and six molecules of oxygen.',
        slide: { layout: 'formula', title: 'Photosynthesis equation', formula: '6 CO2 + 6 H2O + light  ->  C6H12O6 + 6 O2' },
        emotion: 'serious', gesture: 'point_board', zone: 'board_center',
      },
      {
        title: 'Why it matters',
        say: 'The sugar feeds the plant, and anything that eats the plant. The oxygen goes out into the air, and we breathe it. Almost all the food and oxygen we depend on starts with this process.',
        slide: { layout: 'compare', title: 'What goes in and what comes out', left: { heading: 'In', items: ['Carbon dioxide', 'Water', 'Light energy'] }, right: { heading: 'Out', items: ['Glucose (sugar)', 'Oxygen'] } },
        emotion: 'amazed', gesture: 'compare_hands', zone: 'board_right',
      },
    ],
  },
  {
    id: 'gravity',
    title: 'Gravity',
    summary: 'The pull between objects that have mass.',
    keywords: ['gravity', 'gravitation', 'gravitational', 'falling', 'fall', 'weight', 'free fall', 'g force'],
    beats: [
      {
        title: 'What gravity is',
        say: 'Drop a pen and it falls. That is gravity, a pull between any two objects that have mass. The more mass an object has, the stronger its pull.',
        slide: { title: 'Gravity', subtitle: 'A pull between masses', bullets: ['Every object with mass pulls on every other', 'Bigger mass, bigger pull', 'Closer objects pull harder'] },
        emotion: 'curious', gesture: 'explain', zone: 'home', obj: 'pendulum',
      },
      {
        title: 'Why Earth wins',
        say: 'You pull on Earth and Earth pulls on you, but Earth is so massive that it is you who falls toward it. Near the surface, gravity speeds every falling object up by about 9.8 meters per second, every second.',
        slide: { layout: 'formula', title: 'Acceleration due to gravity', formula: 'g = 9.8 m/s²', bullets: ['Same for a feather and a hammer without air'] },
        emotion: 'focused', gesture: 'point_board', zone: 'board_center',
      },
      {
        title: 'Weight is not mass',
        say: 'Mass is how much matter you are made of. Weight is the force of gravity on that mass. Take the same person to the Moon and the mass stays the same, but the weight drops to about one sixth.',
        slide: { layout: 'table', title: 'Weight of a 60 kg person', headers: ['Place', 'g (m/s²)', 'Weight (N)'], rows: [['Earth', '9.8', '588'], ['Moon', '1.6', '96'], ['Mars', '3.7', '222']] },
        emotion: 'amazed', gesture: 'point_board', zone: 'board_right',
      },
      {
        title: 'The law of gravitation',
        say: 'Newton found that the pull gets weaker with the square of the distance. Double the distance and the force drops to a quarter. The same law keeps the Moon circling Earth.',
        slide: { layout: 'formula', title: 'Newton\'s law of gravitation', formula: 'F = G × m1 × m2 / r²', bullets: ['Double the distance: a quarter of the force'] },
        emotion: 'serious', gesture: 'explain', zone: 'board_center',
      },
      {
        title: 'Try it',
        say: 'A pendulum swings because gravity keeps pulling the bob back down. Watch how it speeds up at the bottom and slows at the top.',
        slide: { title: 'A pendulum', bullets: ['Gravity pulls the bob down', 'Fastest at the bottom', 'Slowest at the top'] },
        emotion: 'happy', gesture: 'demonstrate', zone: 'table_center', obj: 'pendulum', act: 'swing',
      },
    ],
  },
  {
    id: 'circuits',
    title: 'Electric circuits',
    summary: 'How current flows around a closed loop.',
    keywords: ['circuit', 'circuits', 'electric', 'electricity', 'current', 'voltage', 'battery', 'resistor', 'bulb', 'ohm'],
    beats: [
      {
        title: 'A loop for charge',
        say: 'An electric circuit is a closed loop that lets charge flow. A battery pushes the charge, wires carry it, and a bulb uses its energy to glow. If the loop has a gap, nothing flows.',
        slide: { layout: 'diagram', title: 'A simple circuit', nodes: ['Battery', 'Switch', 'Bulb'], edges: [['Battery', 'Switch', 'wire'], ['Switch', 'Bulb', 'wire'], ['Bulb', 'Battery', 'wire']] },
        emotion: 'curious', gesture: 'point_equipment', zone: 'table_center', obj: 'circuit_simple', act: 'current_flow',
      },
      {
        title: 'Voltage, current, resistance',
        say: 'Voltage is the push from the battery. Current is how much charge flows each second. Resistance is how hard the parts make it for the charge to move.',
        slide: { layout: 'table', title: 'Three quantities', headers: ['Quantity', 'Unit', 'Meaning'], rows: [['Voltage V', 'volt', 'The push'], ['Current I', 'ampere', 'The flow'], ['Resistance R', 'ohm', 'The opposition']] },
        emotion: 'focused', gesture: 'count_steps', zone: 'board_center',
      },
      {
        title: 'Ohm\'s law',
        say: 'These three are tied together. Voltage equals current times resistance. With a nine volt battery and a three ohm bulb, the current is three amperes.',
        slide: { layout: 'formula', title: 'Ohm\'s law', formula: 'V = I × R', bullets: ['9 V across 3 Ω gives I = 3 A'] },
        emotion: 'serious', gesture: 'point_board', zone: 'board_center',
      },
      {
        title: 'Series and parallel',
        say: 'In a series circuit there is one path, so if one bulb breaks, all go out. In a parallel circuit each bulb has its own path, so the others keep shining. Houses are wired in parallel.',
        slide: { layout: 'compare', title: 'Two ways to connect', left: { heading: 'Series', items: ['One path', 'Same current everywhere', 'One break stops all'] }, right: { heading: 'Parallel', items: ['Several paths', 'Same voltage on each', 'One break stops one'] } },
        emotion: 'enthusiastic', gesture: 'compare_hands', zone: 'table_right', obj: 'parallel_circuit',
      },
    ],
  },
  {
    id: 'cell',
    title: 'The cell',
    summary: 'The basic unit of every living thing.',
    keywords: ['cell', 'cells', 'organelle', 'nucleus', 'mitochondria', 'cell membrane', 'cytoplasm', 'biology'],
    beats: [
      {
        title: 'The unit of life',
        say: 'Every living thing is made of cells. Some organisms are a single cell, and you are made of trillions. Cells are too small to see without a microscope.',
        slide: { title: 'The cell', subtitle: 'The unit of life', bullets: ['All living things are made of cells', 'Cells come from other cells', 'Cells carry out the work of life'] },
        emotion: 'warm_welcome', gesture: 'open_welcome', zone: 'home', obj: 'animal_cell',
      },
      {
        title: 'Parts of a cell',
        say: 'Inside, a cell has small parts called organelles, each with a job. The nucleus holds the instructions. The mitochondria release energy. The membrane is the skin that decides what gets in and out.',
        slide: { layout: 'table', title: 'Organelles', headers: ['Part', 'Job'], rows: [['Nucleus', 'Holds DNA, the instructions'], ['Mitochondria', 'Release energy from food'], ['Membrane', 'Controls what enters and leaves'], ['Cytoplasm', 'Jelly where the parts sit']] },
        emotion: 'focused', gesture: 'point_equipment', zone: 'table_center', obj: 'animal_cell', act: 'respiration',
      },
      {
        title: 'Plant and animal cells',
        say: 'Plant cells have a few extras. A stiff cell wall gives them shape, chloroplasts catch light for photosynthesis, and a large vacuole stores water. Animal cells have none of these.',
        slide: { layout: 'compare', title: 'Plant vs animal', left: { heading: 'Plant cell', items: ['Cell wall', 'Chloroplasts', 'Large vacuole'] }, right: { heading: 'Animal cell', items: ['No cell wall', 'No chloroplasts', 'Small vacuoles'] } },
        emotion: 'curious', gesture: 'compare_hands', zone: 'board_center',
      },
      {
        title: 'A factory',
        say: 'A helpful picture is a factory. The nucleus is the office, mitochondria are the power plant, and the membrane is the front gate. Each part works so the whole cell can stay alive.',
        slide: { layout: 'diagram', title: 'The factory picture', nodes: ['Nucleus', 'Mitochondria', 'Membrane', 'Cell'], edges: [['Nucleus', 'Cell', 'office'], ['Mitochondria', 'Cell', 'power'], ['Membrane', 'Cell', 'gate']] },
        emotion: 'happy', gesture: 'explain', zone: 'board_right',
      },
    ],
  },
  {
    id: 'atom',
    title: 'The atom',
    summary: 'What everything is made of.',
    keywords: ['atom', 'atoms', 'atomic', 'proton', 'electron', 'neutron', 'nucleus of atom', 'element', 'molecule'],
    beats: [
      {
        title: 'Tiny building blocks',
        say: 'Everything around you, from air to apples, is built from atoms. An atom is so small that a million of them fit across the width of a human hair. There are about a hundred different kinds, called elements.',
        slide: { title: 'The atom', subtitle: 'What everything is made of', bullets: ['Matter is made of atoms', 'About 118 known elements', 'A hair is about a million atoms wide'] },
        emotion: 'amazed', gesture: 'open_welcome', zone: 'home', obj: 'periodic_table',
      },
      {
        title: 'Three particles',
        say: 'An atom has three kinds of particles. Protons have a positive charge and neutrons have none, and both sit in the center, the nucleus. Electrons have a negative charge and move around the nucleus.',
        slide: { layout: 'table', title: 'Inside the atom', headers: ['Particle', 'Charge', 'Where'], rows: [['Proton', '+1', 'Nucleus'], ['Neutron', '0', 'Nucleus'], ['Electron', '-1', 'Around the nucleus']] },
        emotion: 'focused', gesture: 'point_board', zone: 'board_center',
      },
      {
        title: 'Mostly empty space',
        say: 'The nucleus is tiny compared with the whole atom. If the atom were a stadium, the nucleus would be a marble in the middle. Almost all of the mass is in that marble.',
        slide: { layout: 'compare', title: 'Scale', left: { heading: 'Nucleus', items: ['Protons and neutrons', 'Almost all the mass', 'A marble in a stadium'] }, right: { heading: 'Electron cloud', items: ['Almost no mass', 'Takes up the space', 'The stadium'] } },
        emotion: 'amazed', gesture: 'frame_two_hands', zone: 'board_center',
      },
      {
        title: 'The atomic number',
        say: 'The number of protons decides which element an atom is. Hydrogen has one proton, carbon has six, and oxygen has eight. A neutral atom has the same number of electrons as protons.',
        slide: { layout: 'chart', title: 'Protons in common elements', chart: [['H', 1], ['He', 2], ['C', 6], ['N', 7], ['O', 8]] },
        emotion: 'happy', gesture: 'count_steps', zone: 'board_right',
      },
    ],
  },
  {
    id: 'acids-bases',
    title: 'Acids and bases',
    summary: 'The pH scale and how acids and bases behave.',
    keywords: ['acid', 'acids', 'base', 'bases', 'alkali', 'ph', 'litmus', 'indicator', 'neutralization', 'neutralisation'],
    beats: [
      {
        title: 'Sour and slippery',
        say: 'Lemon juice and vinegar taste sour because they are acids. Soap and baking soda feel slippery because they are bases. Chemists use the pH scale to say how acidic or basic something is.',
        slide: { layout: 'compare', title: 'Two kinds of solution', left: { heading: 'Acids', items: ['Taste sour', 'Lemon, vinegar', 'pH below 7'] }, right: { heading: 'Bases', items: ['Feel slippery', 'Soap, baking soda', 'pH above 7'] } },
        emotion: 'curious', gesture: 'compare_hands', zone: 'home', obj: 'ph_indicator',
      },
      {
        title: 'The pH scale',
        say: 'The scale runs from zero to fourteen. Seven is neutral, like pure water. Each step is ten times stronger than the one before, so pH 3 is a hundred times more acidic than pH 5.',
        slide: { layout: 'chart', title: 'pH of everyday things', chart: [['Stomach acid', 2], ['Lemon', 2], ['Coffee', 5], ['Water', 7], ['Baking soda', 9], ['Bleach', 13]] },
        emotion: 'focused', gesture: 'point_board', zone: 'board_center',
      },
      {
        title: 'Indicators',
        say: 'An indicator is a dye that changes color with pH. Litmus paper turns red in acid and blue in base. Red cabbage juice goes from red to green to yellow as the pH goes up.',
        slide: { layout: 'table', title: 'Litmus paper', headers: ['Solution', 'Red litmus', 'Blue litmus'], rows: [['Acid', 'Stays red', 'Turns red'], ['Neutral', 'No change', 'No change'], ['Base', 'Turns blue', 'Stays blue']] },
        emotion: 'enthusiastic', gesture: 'demonstrate', zone: 'table_center', obj: 'ph_indicator', act: 'show_scale',
      },
      {
        title: 'Neutralization',
        say: 'When an acid meets a base, they cancel each other out and make a salt and water. That is why an antacid tablet, which is a mild base, settles an upset stomach. Always take care, because strong acids and bases can burn.',
        slide: { layout: 'formula', title: 'Neutralization', formula: 'acid + base  ->  salt + water', bullets: ['HCl + NaOH -> NaCl + H2O'] },
        emotion: 'reassuring', gesture: 'reassure', zone: 'board_center',
      },
    ],
  },
  {
    id: 'light',
    title: 'Light',
    summary: 'How light travels, bounces and bends.',
    keywords: ['light', 'optics', 'reflection', 'refraction', 'lens', 'prism', 'rainbow', 'mirror', 'spectrum'],
    beats: [
      {
        title: 'Light travels in lines',
        say: 'Light moves in straight lines, and it is the fastest thing there is, about three hundred thousand kilometers every second. That is why you see a shadow when something blocks the way. Light from the Sun reaches us in about eight minutes.',
        slide: { title: 'Light', subtitle: 'The fastest thing in the universe', bullets: ['Travels in straight lines', '300,000 km every second', 'Sunlight takes about 8 minutes to reach us'] },
        emotion: 'amazed', gesture: 'open_welcome', zone: 'home', obj: 'optical_bench',
      },
      {
        title: 'Reflection',
        say: 'When light hits a smooth surface like a mirror it bounces off. The angle it comes in at equals the angle it leaves at. That is the law of reflection.',
        slide: { layout: 'formula', title: 'Law of reflection', formula: 'angle in = angle out' },
        emotion: 'focused', gesture: 'point_equipment', zone: 'table_center', obj: 'plane_mirror', act: 'reflect',
      },
      {
        title: 'Refraction',
        say: 'Light changes speed when it moves from air into glass or water, and that bends its path. A lens uses this to focus light, and a prism uses it to split white light into a rainbow of colors.',
        slide: { layout: 'compare', title: 'Reflection and refraction', left: { heading: 'Reflection', items: ['Light bounces back', 'Mirrors'] }, right: { heading: 'Refraction', items: ['Light bends', 'Lenses and prisms', 'Rainbows'] } },
        emotion: 'enthusiastic', gesture: 'demonstrate', zone: 'table_center', obj: 'prism', act: 'disperse',
      },
      {
        title: 'The colors of white light',
        say: 'White light is a mix of colors. A prism bends each color by a different amount, so they spread out in the order red, orange, yellow, green, blue, indigo and violet.',
        slide: { layout: 'bullets', title: 'The spectrum', bullets: ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Indigo', 'Violet'], highlight: 0 },
        emotion: 'happy', gesture: 'count_steps', zone: 'board_center',
      },
    ],
  },
  {
    id: 'sound',
    title: 'Sound',
    summary: 'Vibrations that travel as waves.',
    keywords: ['sound', 'sounds', 'vibration', 'echo', 'echoes', 'hear', 'pitch', 'frequency', 'amplitude', 'wave', 'waves', 'noise'],
    beats: [
      {
        title: 'Sound is vibration',
        say: 'Every sound starts with something vibrating. A guitar string, a drum skin, or your vocal cords moves back and forth, and pushes the air next to it. That push travels outward as a wave.',
        slide: { title: 'Sound', subtitle: 'Vibrations in a medium', bullets: ['A vibrating object starts it', 'The vibration pushes on the air', 'The push travels as a wave'] },
        emotion: 'curious', gesture: 'open_welcome', zone: 'home', obj: 'spring_oscillator',
      },
      {
        title: 'It needs something to travel through',
        say: 'Sound needs a medium, such as air, water or metal. In space there is almost no air, so there is no sound. Sound moves faster in water than in air, and faster still in steel.',
        slide: { layout: 'table', title: 'Speed of sound', headers: ['Medium', 'Speed (m/s)'], rows: [['Air', '343'], ['Water', '1,480'], ['Steel', '5,960'], ['Vacuum', 'No sound']] },
        emotion: 'amazed', gesture: 'point_board', zone: 'board_center',
      },
      {
        title: 'Pitch and loudness',
        say: 'The frequency, how fast the vibration repeats, sets the pitch. Fast vibrations sound high and slow ones sound low. The amplitude, how big the vibration is, sets the loudness.',
        slide: { layout: 'compare', title: 'What you hear', left: { heading: 'Frequency', items: ['Vibrations per second', 'Measured in hertz', 'High frequency, high pitch'] }, right: { heading: 'Amplitude', items: ['Size of the vibration', 'Bigger is louder', 'Measured in decibels'] } },
        emotion: 'focused', gesture: 'compare_hands', zone: 'board_center',
      },
      {
        title: 'Waves on a surface',
        say: 'Watch the ripples spread out from a point. Sound spreads in all directions in a similar way, getting weaker as it goes. When it hits a wall and bounces back, you hear an echo.',
        slide: { title: 'Ripples and echoes', bullets: ['Waves spread from the source', 'They weaken with distance', 'A bounce back is an echo'] },
        emotion: 'happy', gesture: 'demonstrate', zone: 'table_center', obj: 'ripple_tank', act: 'ripples',
      },
    ],
  },
  {
    id: 'solar-system',
    title: 'The solar system',
    summary: 'The Sun and everything that orbits it.',
    keywords: ['solar system', 'planet', 'planets', 'sun', 'orbit', 'mars', 'jupiter', 'saturn', 'earth', 'mercury', 'venus'],
    beats: [
      {
        title: 'One star, eight planets',
        say: 'Our solar system is the Sun and everything held by its gravity. That includes eight planets, their moons, and countless smaller rocks and ice balls. The Sun holds almost all of the mass.',
        slide: { title: 'The solar system', subtitle: 'The Sun and what orbits it', bullets: ['One star: the Sun', 'Eight planets', 'Moons, asteroids and comets'] },
        emotion: 'amazed', gesture: 'open_welcome', zone: 'home', obj: 'solar_system', act: 'orbit',
      },
      {
        title: 'The inner planets',
        say: 'Mercury, Venus, Earth and Mars are small and rocky, and they are close to the Sun. Earth is the only one we know has life. Mars is cold and dry, and Venus is hot enough to melt lead.',
        slide: { layout: 'table', title: 'Rocky planets', headers: ['Planet', 'Distance from Sun (AU)', 'Moons'], rows: [['Mercury', '0.4', '0'], ['Venus', '0.7', '0'], ['Earth', '1.0', '1'], ['Mars', '1.5', '2']] },
        emotion: 'focused', gesture: 'point_equipment', zone: 'table_center', obj: 'solar_system', point: 'part_planet',
      },
      {
        title: 'The giants',
        say: 'Past the asteroid belt are Jupiter and Saturn, which are gas giants, and Uranus and Neptune, which are ice giants. Jupiter is so big that all the other planets would fit inside it.',
        slide: { layout: 'chart', title: 'Diameter in Earth widths', chart: [['Earth', 1], ['Neptune', 3.9], ['Uranus', 4], ['Saturn', 9.4], ['Jupiter', 11.2]] },
        emotion: 'amazed', gesture: 'frame_two_hands', zone: 'board_center',
      },
      {
        title: 'Why they orbit',
        say: 'Each planet is moving sideways while the Sun pulls it inward. The two together make a curved path, an orbit. Planets closer to the Sun move faster and finish a lap sooner, so Mercury has a year of only 88 days.',
        slide: { layout: 'diagram', title: 'Orbits', nodes: ['Sun', 'Gravity pull', 'Sideways motion', 'Orbit'], edges: [['Sun', 'Gravity pull'], ['Gravity pull', 'Orbit'], ['Sideways motion', 'Orbit']] },
        emotion: 'happy', gesture: 'explain', zone: 'board_right',
      },
    ],
  },
  {
    id: 'fractions',
    title: 'Fractions',
    summary: 'Parts of a whole.',
    keywords: ['fraction', 'fractions', 'numerator', 'denominator', 'half', 'quarter', 'equivalent fractions', 'mixed number'],
    beats: [
      {
        title: 'Parts of a whole',
        say: 'A fraction tells you how many equal parts you have out of the whole. If a pizza is cut into four equal slices and you eat one, you ate one quarter. We write that as one over four.',
        slide: { title: 'Fractions', subtitle: 'Equal parts of a whole', bullets: ['The whole is split into equal parts', 'The bottom number counts all the parts', 'The top number counts the parts you have'] },
        emotion: 'warm_welcome', gesture: 'open_welcome', zone: 'home', obj: 'fraction_circles',
      },
      {
        title: 'Numerator and denominator',
        say: 'The top number is the numerator, and it says how many parts you have. The bottom number is the denominator, and it says how many equal parts make the whole. In three eighths, you have three parts out of eight.',
        slide: { layout: 'formula', title: 'Reading a fraction', formula: '3 / 8', bullets: ['3 = numerator, parts you have', '8 = denominator, parts in the whole'] },
        emotion: 'focused', gesture: 'point_board', zone: 'board_center',
      },
      {
        title: 'Equivalent fractions',
        say: 'Different fractions can name the same amount. One half is the same as two quarters and the same as four eighths. Multiply the top and bottom by the same number and the value does not change.',
        slide: { layout: 'table', title: 'Equal to one half', headers: ['Fraction', 'How'], rows: [['1/2', 'Start'], ['2/4', 'Multiply by 2'], ['4/8', 'Multiply by 4'], ['5/10', 'Multiply by 5']] },
        emotion: 'enthusiastic', gesture: 'count_steps', zone: 'board_center', obj: 'fraction_circles',
      },
      {
        title: 'Comparing and adding',
        say: 'To compare fractions with the same denominator, just compare the numerators. To add them, add the numerators and keep the denominator. Two eighths plus three eighths is five eighths.',
        slide: { layout: 'formula', title: 'Adding like fractions', formula: '2/8 + 3/8 = 5/8', bullets: ['Same denominator: add the tops only'] },
        emotion: 'happy', gesture: 'explain', zone: 'board_right',
      },
    ],
  },
  {
    id: 'newtons-laws',
    title: 'Newton\'s laws of motion',
    summary: 'Three rules that explain how forces change motion.',
    keywords: ['newton', 'newtons', 'laws of motion', 'inertia', 'force', 'forces', 'acceleration', 'momentum', 'f=ma', 'motion'],
    beats: [
      {
        title: 'Three rules for motion',
        say: 'Isaac Newton described how forces change motion with three simple laws. They explain why a ball rolls, why a rocket lifts off, and why you should wear a seat belt. Let us take them one at a time.',
        slide: { title: 'Newton\'s three laws', bullets: ['1. Inertia', '2. Force and acceleration', '3. Action and reaction'] },
        emotion: 'warm_welcome', gesture: 'open_welcome', zone: 'home', obj: 'newtons_cradle',
      },
      {
        title: 'First law: inertia',
        say: 'An object at rest stays at rest, and an object in motion keeps moving in a straight line at the same speed, unless a force acts on it. That resistance to change is called inertia. When a bus stops suddenly, you lurch forward because your body wants to keep moving.',
        slide: { layout: 'compare', title: 'Inertia', left: { heading: 'At rest', items: ['Stays at rest', 'Until a force acts'] }, right: { heading: 'In motion', items: ['Keeps moving', 'Same speed, same direction', 'Until a force acts'] } },
        emotion: 'serious', gesture: 'compare_hands', zone: 'board_center',
      },
      {
        title: 'Second law: F = ma',
        say: 'The harder you push, the faster something speeds up, and the heavier it is, the slower it speeds up. Force equals mass times acceleration. Pushing a one kilogram cart with a force of two newtons gives it an acceleration of two meters per second squared.',
        slide: { layout: 'formula', title: 'Second law', formula: 'F = m × a', bullets: ['Force in newtons, mass in kg, acceleration in m/s²'] },
        emotion: 'focused', gesture: 'point_board', zone: 'board_center',
      },
      {
        title: 'Third law: action and reaction',
        say: 'Whenever one object pushes on another, the second pushes back with an equal force in the opposite direction. A rocket pushes gas down, and the gas pushes the rocket up. In the cradle, the swinging ball hits the next one and passes its push along.',
        slide: { layout: 'diagram', title: 'Action and reaction', nodes: ['Object A', 'Object B'], edges: [['Object A', 'Object B', 'pushes'], ['Object B', 'Object A', 'pushes back equally']] },
        emotion: 'enthusiastic', gesture: 'demonstrate', zone: 'table_center', obj: 'newtons_cradle', act: 'click_clack',
      },
    ],
  },
];
