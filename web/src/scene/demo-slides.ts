import { SlideSchema, type Slide } from '../lib/schema';

// One slide per layout, parsed through the real schema so the demo cannot drift from what the backend sends.
const raw: Record<string, object> = {
  bullets: {
    layout: 'bullets', title: 'Photosynthesis', subtitle: 'How plants make food',
    bullets: ['Plants take in sunlight, water and carbon dioxide', 'Chlorophyll in the leaves captures the light', 'Sugar is made, oxygen is released', 'The sugar feeds the plant and, later, whatever eats it'],
    highlightIndex: 1,
  },
  formula: {
    layout: 'formula', title: 'Photosynthesis in one line', subtitle: 'Balanced equation',
    formula: '6CO_2 + 6H_2O -> C_6H_12O_6 + 6O_2', bullets: ['Light energy drives the reaction', 'Glucose stores the energy'],
  },
  formula2: { layout: 'formula', title: "Newton's second law", formula: 'F = m a', bullets: ['Force in newtons', 'Mass in kilograms', 'Acceleration in m/s^2'] },
  diagram: {
    layout: 'diagram', title: 'The water cycle',
    diagramNodes: [{ id: 'sun', label: 'Sun heats ocean' }, { id: 'evap', label: 'Evaporation' }, { id: 'cloud', label: 'Condensation' }, { id: 'rain', label: 'Precipitation' }, { id: 'river', label: 'Collection' }],
    diagramEdges: [{ from: 'sun', to: 'evap' }, { from: 'evap', to: 'cloud', label: 'rises' }, { from: 'cloud', to: 'rain' }, { from: 'rain', to: 'river' }, { from: 'river', to: 'evap' }],
  },
  compare: {
    layout: 'compare', title: 'Plant cell vs animal cell',
    leftColumn: { heading: 'Plant cell', items: ['Cell wall', 'Chloroplasts', 'One large vacuole'] },
    rightColumn: { heading: 'Animal cell', items: ['No cell wall', 'No chloroplasts', 'Small vacuoles'] },
  },
  table: {
    layout: 'table', title: 'Inner planets', subtitle: 'Quick facts',
    tableHeaders: ['Planet', 'Moons', 'Day length', 'Surface'],
    tableRows: [['Mercury', '0', '59 days', 'Cratered rock'], ['Venus', '0', '243 days', 'Volcanic plains'], ['Earth', '1', '24 hours', 'Water and land'], ['Mars', '2', '24.6 hours', 'Red dust']],
    highlightIndex: 2,
  },
  chart: {
    layout: 'chart', chartType: 'bar', title: 'Average rainfall by month (mm)',
    chartData: [{ label: 'Jan', value: 40 }, { label: 'Feb', value: 55 }, { label: 'Mar', value: 80 }, { label: 'Apr', value: 120 }, { label: 'May', value: 95 }, { label: 'Jun', value: 30 }],
  },
  line: {
    layout: 'chart', chartType: 'line', title: 'Temperature while heating water',
    chartData: [{ label: '0 min', value: 20 }, { label: '2', value: 38 }, { label: '4', value: 61 }, { label: '6', value: 85 }, { label: '8', value: 100 }, { label: '10', value: 100 }],
  },
  image: { layout: 'image', title: 'A volcano', imageKeyword: 'volcano eruption', bullets: ['Magma rises through the crater'] },
};

export const DEMO_SLIDES: Record<string, Slide> = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, SlideSchema.parse(v)]));
